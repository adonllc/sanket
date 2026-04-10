from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, WebSocket, WebSocketDisconnect
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import math
import asyncio
import json
import httpx
from bson import ObjectId

ROOT_DIR = Path(__file__).parent

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_ALGORITHM = "HS256"

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

# Password hashing
def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

# JWT Token Management
def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
        "type": "access"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

# Auth Helper
async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        # Check session_token for Google OAuth
        session_token = request.cookies.get("session_token")
        if session_token:
            session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
            if session:
                expires_at = session.get("expires_at")
                if isinstance(expires_at, str):
                    expires_at = datetime.fromisoformat(expires_at)
                if expires_at.tzinfo is None:
                    expires_at = expires_at.replace(tzinfo=timezone.utc)
                if expires_at > datetime.now(timezone.utc):
                    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0, "password_hash": 0})
                    if user:
                        return user
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"user_id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Optional auth - returns None if not authenticated
async def get_optional_user(request: Request) -> Optional[dict]:
    try:
        return await get_current_user(request)
    except HTTPException:
        return None

# Create FastAPI app
app = FastAPI(title="Sanket - Skill-Based Forecasting Platform")

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# ============== PYDANTIC MODELS ==============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    user_id: str
    email: str
    name: str
    role: str
    wallet_balance: float
    kyc_status: str
    accuracy_stats: dict
    created_at: str

class MarketCreate(BaseModel):
    title: str
    description: str
    category: str
    outcomes: List[str]  # ["Yes", "No"] for binary or multiple options
    resolution_date: str
    resolution_source: str

class MarketResponse(BaseModel):
    market_id: str
    title: str
    description: str
    category: str
    outcomes: List[str]
    probabilities: List[float]
    quantities: List[float]
    status: str
    resolution_date: str
    resolution_source: str
    total_volume: float
    created_at: str
    resolved_outcome: Optional[int] = None

class TradeRequest(BaseModel):
    market_id: str
    outcome_index: int
    shares: float  # positive for buy, negative for sell
    max_cost: Optional[float] = None  # slippage protection

class TradeResponse(BaseModel):
    trade_id: str
    market_id: str
    user_id: str
    outcome_index: int
    shares: float
    cost: float
    new_probabilities: List[float]
    timestamp: str

class WalletTransaction(BaseModel):
    transaction_id: str
    user_id: str
    amount: float
    transaction_type: str  # "deposit", "withdrawal", "trade", "reward", "resolution"
    description: str
    timestamp: str

class PositionResponse(BaseModel):
    market_id: str
    market_title: str
    outcome_index: int
    outcome_name: str
    shares: float
    avg_price: float
    current_value: float
    pnl: float

class LeaderboardEntry(BaseModel):
    rank: int
    user_id: str
    name: str
    accuracy: float
    total_points: float
    total_trades: int

class KYCSubmission(BaseModel):
    full_name: str
    date_of_birth: str
    pan_number: str
    address: str
    state: str

# ============== SUBSCRIPTION & MONETIZATION MODELS ==============

# Subscription Tiers Configuration
SUBSCRIPTION_TIERS = {
    "free": {
        "name": "Free",
        "price_inr": 0,
        "monthly_fp": 1000,
        "features": ["Basic market access", "Standard analytics", "Community support"],
        "api_calls_per_day": 100,
        "max_active_positions": 10,
        "ads_enabled": True
    },
    "pro": {
        "name": "Pro",
        "price_inr": 499,
        "monthly_fp": 10000,
        "features": ["All markets access", "Advanced analytics", "Priority support", "No ads", "Export data", "Early market access"],
        "api_calls_per_day": 5000,
        "max_active_positions": 50,
        "ads_enabled": False
    },
    "enterprise": {
        "name": "Enterprise",
        "price_inr": 2999,
        "monthly_fp": 50000,
        "features": ["All Pro features", "API access", "Custom analytics", "Dedicated support", "White-label options", "B2B data feeds"],
        "api_calls_per_day": 50000,
        "max_active_positions": 500,
        "ads_enabled": False
    }
}

class SubscriptionCreate(BaseModel):
    tier: str  # "free", "pro", "enterprise"
    payment_method: Optional[str] = None

class VoucherCreate(BaseModel):
    partner_name: str
    voucher_type: str  # "gift_card", "discount", "cashback"
    fp_cost: int
    value_inr: int
    description: str
    terms: str
    stock: int
    category: str  # "shopping", "food", "travel", "entertainment"

class VoucherRedeem(BaseModel):
    voucher_id: str

class SponsoredMarketCreate(BaseModel):
    title: str
    description: str
    category: str
    outcomes: List[str]
    resolution_date: str
    resolution_source: str
    sponsor_name: str
    sponsor_logo_url: Optional[str] = None
    sponsorship_amount_inr: int
    highlight_color: Optional[str] = "#2563EB"
    featured_until: str

# ============== LMSR TRADING ENGINE ==============

class LMSREngine:
    """Logarithmic Market Scoring Rule implementation"""
    
    def __init__(self, b: float = 100.0):
        """
        Initialize LMSR with liquidity parameter b.
        Higher b = more liquidity, lower price impact per trade.
        """
        self.b = b
    
    def cost_function(self, quantities: List[float]) -> float:
        """
        C(q) = b * ln(sum(exp(q_i / b)))
        """
        exp_sum = sum(math.exp(q / self.b) for q in quantities)
        return self.b * math.log(exp_sum)
    
    def calculate_probabilities(self, quantities: List[float]) -> List[float]:
        """
        P_i = exp(q_i / b) / sum(exp(q_j / b))
        """
        exp_values = [math.exp(q / self.b) for q in quantities]
        exp_sum = sum(exp_values)
        return [ev / exp_sum for ev in exp_values]
    
    def calculate_trade_cost(self, current_quantities: List[float], outcome_index: int, shares: float) -> float:
        """
        Calculate the cost of buying/selling shares.
        Cost = C(q_new) - C(q_old)
        """
        new_quantities = current_quantities.copy()
        new_quantities[outcome_index] += shares
        
        old_cost = self.cost_function(current_quantities)
        new_cost = self.cost_function(new_quantities)
        
        return new_cost - old_cost
    
    def get_price(self, quantities: List[float], outcome_index: int) -> float:
        """
        Get current price (probability) for an outcome.
        """
        probs = self.calculate_probabilities(quantities)
        return probs[outcome_index]

lmsr = LMSREngine(b=100.0)

# ============== WEBSOCKET MANAGER ==============

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}
        self.user_connections: Dict[str, WebSocket] = {}
    
    async def connect(self, websocket: WebSocket, channel: str = "global"):
        await websocket.accept()
        if channel not in self.active_connections:
            self.active_connections[channel] = []
        self.active_connections[channel].append(websocket)
    
    async def connect_user(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        self.user_connections[user_id] = websocket
    
    def disconnect(self, websocket: WebSocket, channel: str = "global"):
        if channel in self.active_connections:
            if websocket in self.active_connections[channel]:
                self.active_connections[channel].remove(websocket)
    
    def disconnect_user(self, user_id: str):
        if user_id in self.user_connections:
            del self.user_connections[user_id]
    
    async def broadcast(self, message: dict, channel: str = "global"):
        if channel in self.active_connections:
            for connection in self.active_connections[channel]:
                try:
                    await connection.send_json(message)
                except Exception:
                    pass
    
    async def send_to_user(self, user_id: str, message: dict):
        if user_id in self.user_connections:
            try:
                await self.user_connections[user_id].send_json(message)
            except Exception:
                pass

manager = ConnectionManager()

# ============== AUTH ENDPOINTS ==============

@api_router.post("/auth/register")
async def register(user_data: UserCreate, response: Response):
    email = user_data.email.lower()
    
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    hashed = hash_password(user_data.password)
    
    user_doc = {
        "user_id": user_id,
        "email": email,
        "password_hash": hashed,
        "name": user_data.name,
        "role": "user",
        "wallet_balance": 10000.0,  # Starting points
        "kyc_status": "pending",
        "accuracy_stats": {
            "total_predictions": 0,
            "correct_predictions": 0,
            "accuracy": 0.0,
            "total_pnl": 0.0
        },
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    # Create initial wallet transaction
    await db.wallet_transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "amount": 10000.0,
        "transaction_type": "deposit",
        "description": "Welcome bonus points",
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    user_doc.pop("password_hash", None)
    user_doc.pop("_id", None)
    return user_doc

@api_router.post("/auth/login")
async def login(user_data: UserLogin, request: Request, response: Response):
    email = user_data.email.lower()
    
    # Brute force check
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("count", 0) >= 5:
        last_attempt = attempt.get("last_attempt")
        if isinstance(last_attempt, str):
            last_attempt = datetime.fromisoformat(last_attempt)
        if last_attempt.tzinfo is None:
            last_attempt = last_attempt.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) - last_attempt < timedelta(minutes=15):
            raise HTTPException(status_code=429, detail="Too many failed attempts. Try again in 15 minutes.")
    
    user = await db.users.find_one({"email": email})
    if not user:
        await increment_login_attempts(identifier)
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not verify_password(user_data.password, user["password_hash"]):
        await increment_login_attempts(identifier)
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Clear failed attempts on success
    await db.login_attempts.delete_one({"identifier": identifier})
    
    user_id = user["user_id"]
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    user.pop("password_hash", None)
    user.pop("_id", None)
    return user

async def increment_login_attempts(identifier: str):
    await db.login_attempts.update_one(
        {"identifier": identifier},
        {
            "$inc": {"count": 1},
            "$set": {"last_attempt": datetime.now(timezone.utc).isoformat()}
        },
        upsert=True
    )

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    response.delete_cookie("session_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(status_code=401, detail="No refresh token")
    
    try:
        payload = jwt.decode(refresh_token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        
        user = await db.users.find_one({"user_id": payload["sub"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        access_token = create_access_token(user["user_id"], user["email"])
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        
        return {"message": "Token refreshed"}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============== GOOGLE OAUTH ENDPOINTS ==============

@api_router.post("/auth/google/session")
async def google_session(request: Request, response: Response):
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID required")
    
    # Fetch user data from Emergent Auth
    async with httpx.AsyncClient() as client:
        auth_response = await client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        auth_data = auth_response.json()
    
    email = auth_data["email"].lower()
    
    # Check if user exists
    user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if not user:
        # Create new user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user = {
            "user_id": user_id,
            "email": email,
            "name": auth_data.get("name", email.split("@")[0]),
            "picture": auth_data.get("picture"),
            "role": "user",
            "wallet_balance": 10000.0,
            "kyc_status": "pending",
            "accuracy_stats": {
                "total_predictions": 0,
                "correct_predictions": 0,
                "accuracy": 0.0,
                "total_pnl": 0.0
            },
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user)
        
        # Welcome bonus
        await db.wallet_transactions.insert_one({
            "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
            "user_id": user_id,
            "amount": 10000.0,
            "transaction_type": "deposit",
            "description": "Welcome bonus points",
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
    else:
        user_id = user["user_id"]
        # Update profile picture if changed
        if auth_data.get("picture") and user.get("picture") != auth_data.get("picture"):
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {"picture": auth_data.get("picture")}}
            )
    
    # Create session
    session_token = auth_data.get("session_token", f"session_{uuid.uuid4().hex}")
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    
    await db.user_sessions.update_one(
        {"user_id": user_id},
        {
            "$set": {
                "session_token": session_token,
                "expires_at": expires_at.isoformat(),
                "created_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=604800,
        path="/"
    )
    
    user.pop("_id", None)
    user.pop("password_hash", None)
    return user

# ============== MARKET ENDPOINTS ==============

@api_router.post("/markets", response_model=MarketResponse)
async def create_market(market_data: MarketCreate, request: Request):
    user = await get_current_user(request)
    
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    market_id = f"market_{uuid.uuid4().hex[:12]}"
    num_outcomes = len(market_data.outcomes)
    
    # Initialize with equal probabilities
    initial_quantities = [0.0] * num_outcomes
    initial_probabilities = [1.0 / num_outcomes] * num_outcomes
    
    market_doc = {
        "market_id": market_id,
        "title": market_data.title,
        "description": market_data.description,
        "category": market_data.category,
        "outcomes": market_data.outcomes,
        "quantities": initial_quantities,
        "probabilities": initial_probabilities,
        "status": "active",
        "resolution_date": market_data.resolution_date,
        "resolution_source": market_data.resolution_source,
        "total_volume": 0.0,
        "created_by": user["user_id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "resolved_outcome": None
    }
    
    await db.markets.insert_one(market_doc)
    
    market_doc.pop("_id", None)
    market_doc.pop("created_by", None)
    return market_doc

@api_router.get("/markets")
async def get_markets(
    category: Optional[str] = None,
    status: Optional[str] = "active",
    limit: int = 50,
    skip: int = 0
):
    query = {}
    if category:
        query["category"] = category
    if status:
        query["status"] = status
    
    markets = await db.markets.find(query, {"_id": 0, "created_by": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    total = await db.markets.count_documents(query)
    
    return {"markets": markets, "total": total}

@api_router.get("/markets/{market_id}")
async def get_market(market_id: str):
    market = await db.markets.find_one({"market_id": market_id}, {"_id": 0, "created_by": 0})
    if not market:
        raise HTTPException(status_code=404, detail="Market not found")
    
    # Get recent trades for this market
    recent_trades = await db.trades.find(
        {"market_id": market_id},
        {"_id": 0, "user_id": 0}
    ).sort("timestamp", -1).limit(20).to_list(20)
    
    # Get price history
    price_history = await db.price_history.find(
        {"market_id": market_id},
        {"_id": 0}
    ).sort("timestamp", 1).limit(100).to_list(100)
    
    market["recent_trades"] = recent_trades
    market["price_history"] = price_history
    
    return market

@api_router.get("/markets/categories/list")
async def get_categories():
    categories = await db.markets.distinct("category")
    return {"categories": categories}

# ============== TRADING ENDPOINTS ==============

@api_router.post("/trade")
async def execute_trade(trade_data: TradeRequest, request: Request):
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    # Get market with lock (atomic operation)
    market = await db.markets.find_one({"market_id": trade_data.market_id})
    if not market:
        raise HTTPException(status_code=404, detail="Market not found")
    
    if market["status"] != "active":
        raise HTTPException(status_code=400, detail="Market is not active for trading")
    
    if trade_data.outcome_index < 0 or trade_data.outcome_index >= len(market["outcomes"]):
        raise HTTPException(status_code=400, detail="Invalid outcome index")
    
    current_quantities = market["quantities"]
    
    # Calculate trade cost using LMSR
    cost = lmsr.calculate_trade_cost(current_quantities, trade_data.outcome_index, trade_data.shares)
    
    # Slippage protection
    if trade_data.max_cost is not None and cost > trade_data.max_cost:
        raise HTTPException(status_code=400, detail=f"Cost {cost:.2f} exceeds max cost {trade_data.max_cost:.2f}")
    
    # Get fresh user balance
    fresh_user = await db.users.find_one({"user_id": user_id})
    if cost > 0 and fresh_user["wallet_balance"] < cost:
        raise HTTPException(status_code=400, detail="Insufficient balance")
    
    # Check if user has enough shares to sell
    if trade_data.shares < 0:
        position = await db.positions.find_one({
            "user_id": user_id,
            "market_id": trade_data.market_id,
            "outcome_index": trade_data.outcome_index
        })
        current_shares = position["shares"] if position else 0
        if current_shares + trade_data.shares < 0:
            raise HTTPException(status_code=400, detail="Insufficient shares to sell")
    
    # Update market quantities
    new_quantities = current_quantities.copy()
    new_quantities[trade_data.outcome_index] += trade_data.shares
    new_probabilities = lmsr.calculate_probabilities(new_quantities)
    
    # Atomic update
    result = await db.markets.update_one(
        {"market_id": trade_data.market_id, "quantities": current_quantities},
        {
            "$set": {
                "quantities": new_quantities,
                "probabilities": new_probabilities
            },
            "$inc": {"total_volume": abs(cost)}
        }
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=409, detail="Trade conflict. Please retry.")
    
    # Update user balance
    await db.users.update_one(
        {"user_id": user_id},
        {"$inc": {"wallet_balance": -cost}}
    )
    
    # Update or create position
    await db.positions.update_one(
        {
            "user_id": user_id,
            "market_id": trade_data.market_id,
            "outcome_index": trade_data.outcome_index
        },
        {
            "$inc": {"shares": trade_data.shares, "total_cost": cost},
            "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}
        },
        upsert=True
    )
    
    # Record trade
    trade_id = f"trade_{uuid.uuid4().hex[:12]}"
    trade_doc = {
        "trade_id": trade_id,
        "market_id": trade_data.market_id,
        "user_id": user_id,
        "outcome_index": trade_data.outcome_index,
        "outcome_name": market["outcomes"][trade_data.outcome_index],
        "shares": trade_data.shares,
        "cost": cost,
        "price": new_probabilities[trade_data.outcome_index],
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.trades.insert_one(trade_doc)
    
    # Record wallet transaction
    await db.wallet_transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "amount": -cost,
        "transaction_type": "trade",
        "description": f"{'Bought' if trade_data.shares > 0 else 'Sold'} {abs(trade_data.shares):.2f} {market['outcomes'][trade_data.outcome_index]} shares in {market['title'][:30]}",
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    # Record price history
    await db.price_history.insert_one({
        "market_id": trade_data.market_id,
        "probabilities": new_probabilities,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    # Broadcast update via WebSocket
    await manager.broadcast({
        "type": "price_update",
        "market_id": trade_data.market_id,
        "probabilities": new_probabilities,
        "total_volume": market["total_volume"] + abs(cost)
    }, channel="global")
    
    await manager.broadcast({
        "type": "trade",
        "market_id": trade_data.market_id,
        "outcome": market["outcomes"][trade_data.outcome_index],
        "shares": trade_data.shares,
        "price": new_probabilities[trade_data.outcome_index]
    }, channel=f"market_{trade_data.market_id}")
    
    trade_doc.pop("_id", None)
    trade_doc["new_probabilities"] = new_probabilities
    return trade_doc

@api_router.get("/trade/quote")
async def get_trade_quote(market_id: str, outcome_index: int, shares: float):
    market = await db.markets.find_one({"market_id": market_id}, {"_id": 0})
    if not market:
        raise HTTPException(status_code=404, detail="Market not found")
    
    cost = lmsr.calculate_trade_cost(market["quantities"], outcome_index, shares)
    new_quantities = market["quantities"].copy()
    new_quantities[outcome_index] += shares
    new_probabilities = lmsr.calculate_probabilities(new_quantities)
    
    return {
        "cost": cost,
        "current_price": market["probabilities"][outcome_index],
        "new_price": new_probabilities[outcome_index],
        "price_impact": new_probabilities[outcome_index] - market["probabilities"][outcome_index]
    }

# ============== PORTFOLIO ENDPOINTS ==============

@api_router.get("/portfolio")
async def get_portfolio(request: Request):
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    positions = await db.positions.find({"user_id": user_id, "shares": {"$ne": 0}}, {"_id": 0}).to_list(100)
    
    # Batch fetch all markets to avoid N+1 queries
    market_ids = list(set(pos["market_id"] for pos in positions))
    markets_list = await db.markets.find({"market_id": {"$in": market_ids}}, {"_id": 0}).to_list(len(market_ids))
    markets_dict = {m["market_id"]: m for m in markets_list}
    
    enriched_positions = []
    for pos in positions:
        market = markets_dict.get(pos["market_id"])
        if market:
            current_price = market["probabilities"][pos["outcome_index"]]
            current_value = pos["shares"] * current_price
            avg_price = pos["total_cost"] / pos["shares"] if pos["shares"] != 0 else 0
            pnl = current_value - pos["total_cost"]
            
            enriched_positions.append({
                "market_id": pos["market_id"],
                "market_title": market["title"],
                "market_status": market["status"],
                "outcome_index": pos["outcome_index"],
                "outcome_name": market["outcomes"][pos["outcome_index"]],
                "shares": pos["shares"],
                "avg_price": avg_price,
                "current_price": current_price,
                "current_value": current_value,
                "total_cost": pos["total_cost"],
                "pnl": pnl,
                "pnl_percent": (pnl / pos["total_cost"] * 100) if pos["total_cost"] != 0 else 0
            })
    
    return {"positions": enriched_positions}

@api_router.get("/portfolio/history")
async def get_trade_history(request: Request, limit: int = 50):
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    trades = await db.trades.find(
        {"user_id": user_id},
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    return {"trades": trades}

# ============== WALLET ENDPOINTS ==============

@api_router.get("/wallet")
async def get_wallet(request: Request):
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    # Get fresh balance
    fresh_user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    
    # Get transactions
    transactions = await db.wallet_transactions.find(
        {"user_id": user_id},
        {"_id": 0}
    ).sort("timestamp", -1).limit(50).to_list(50)
    
    return {
        "balance": fresh_user["wallet_balance"],
        "transactions": transactions
    }

@api_router.post("/wallet/deposit")
async def deposit_points(request: Request, amount: float = 1000):
    """Simulated deposit for demo purposes"""
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    if amount <= 0 or amount > 10000:
        raise HTTPException(status_code=400, detail="Invalid amount. Must be between 1 and 10000")
    
    await db.users.update_one(
        {"user_id": user_id},
        {"$inc": {"wallet_balance": amount}}
    )
    
    await db.wallet_transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "amount": amount,
        "transaction_type": "deposit",
        "description": "Points deposit",
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    fresh_user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"balance": fresh_user["wallet_balance"], "message": f"Deposited {amount} points"}

# ============== LEADERBOARD ENDPOINTS ==============

@api_router.get("/leaderboard")
async def get_leaderboard(sort_by: str = "accuracy", limit: int = 50):
    if sort_by == "accuracy":
        sort_field = "accuracy_stats.accuracy"
    elif sort_by == "pnl":
        sort_field = "accuracy_stats.total_pnl"
    else:
        sort_field = "accuracy_stats.total_predictions"
    
    users = await db.users.find(
        {"accuracy_stats.total_predictions": {"$gt": 0}},
        {"_id": 0, "password_hash": 0, "email": 0}
    ).sort(sort_field, -1).limit(limit).to_list(limit)
    
    leaderboard = []
    for i, user in enumerate(users):
        leaderboard.append({
            "rank": i + 1,
            "user_id": user["user_id"],
            "name": user["name"],
            "accuracy": user["accuracy_stats"]["accuracy"],
            "total_pnl": user["accuracy_stats"]["total_pnl"],
            "total_predictions": user["accuracy_stats"]["total_predictions"],
            "correct_predictions": user["accuracy_stats"]["correct_predictions"]
        })
    
    return {"leaderboard": leaderboard}

# ============== KYC ENDPOINTS (MOCK) ==============

@api_router.post("/kyc/submit")
async def submit_kyc(kyc_data: KYCSubmission, request: Request):
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    # Restricted states in India
    restricted_states = ["Andhra Pradesh", "Telangana", "Tamil Nadu", "Karnataka", "Kerala", "Odisha", "Assam"]
    
    if kyc_data.state in restricted_states:
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"kyc_status": "rejected", "kyc_rejection_reason": "Service not available in your state"}}
        )
        return {"status": "rejected", "reason": "Service not available in your state due to regulatory restrictions"}
    
    # Mock verification - in production, would call actual KYC provider
    kyc_doc = {
        "user_id": user_id,
        "full_name": kyc_data.full_name,
        "date_of_birth": kyc_data.date_of_birth,
        "pan_number": kyc_data.pan_number[:5] + "****" + kyc_data.pan_number[-1],  # Mask PAN
        "address": kyc_data.address,
        "state": kyc_data.state,
        "submitted_at": datetime.now(timezone.utc).isoformat(),
        "status": "verified"  # Mock auto-approval
    }
    
    await db.kyc_submissions.update_one(
        {"user_id": user_id},
        {"$set": kyc_doc},
        upsert=True
    )
    
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"kyc_status": "verified"}}
    )
    
    return {"status": "verified", "message": "KYC verification completed successfully"}

@api_router.get("/kyc/status")
async def get_kyc_status(request: Request):
    user = await get_current_user(request)
    return {"kyc_status": user.get("kyc_status", "pending")}

# ============== ADMIN ENDPOINTS ==============

@api_router.post("/admin/markets/{market_id}/resolve")
async def resolve_market(market_id: str, winning_outcome: int, request: Request):
    user = await get_current_user(request)
    
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    market = await db.markets.find_one({"market_id": market_id})
    if not market:
        raise HTTPException(status_code=404, detail="Market not found")
    
    if market["status"] != "active":
        raise HTTPException(status_code=400, detail="Market is already resolved or cancelled")
    
    if winning_outcome < 0 or winning_outcome >= len(market["outcomes"]):
        raise HTTPException(status_code=400, detail="Invalid outcome index")
    
    # Update market status
    await db.markets.update_one(
        {"market_id": market_id},
        {
            "$set": {
                "status": "resolved",
                "resolved_outcome": winning_outcome,
                "resolved_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    # Process all positions
    positions = await db.positions.find({"market_id": market_id, "shares": {"$ne": 0}}).to_list(1000)
    
    # Batch fetch all affected users to avoid N+1 queries
    user_ids = list(set(pos["user_id"] for pos in positions))
    users_list = await db.users.find({"user_id": {"$in": user_ids}}).to_list(len(user_ids))
    users_dict = {u["user_id"]: u for u in users_list}
    
    # Prepare batch operations
    wallet_transactions = []
    
    for pos in positions:
        user_id = pos["user_id"]
        user_doc = users_dict.get(user_id)
        if not user_doc:
            continue
        
        if pos["outcome_index"] == winning_outcome:
            # Winner - gets 1 point per share
            payout = pos["shares"]
            pnl = payout - pos["total_cost"]
            
            await db.users.update_one(
                {"user_id": user_id},
                {
                    "$inc": {
                        "wallet_balance": payout,
                        "accuracy_stats.correct_predictions": 1,
                        "accuracy_stats.total_predictions": 1,
                        "accuracy_stats.total_pnl": pnl
                    }
                }
            )
            
            # Calculate new accuracy
            new_correct = user_doc["accuracy_stats"]["correct_predictions"] + 1
            new_total = user_doc["accuracy_stats"]["total_predictions"] + 1
            accuracy = (new_correct / new_total) * 100
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {"accuracy_stats.accuracy": accuracy}}
            )
            
            wallet_transactions.append({
                "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
                "user_id": user_id,
                "amount": payout,
                "transaction_type": "resolution",
                "description": f"Won prediction: {market['title'][:30]}",
                "timestamp": datetime.now(timezone.utc).isoformat()
            })
        else:
            # Loser - shares are worthless
            pnl = -pos["total_cost"]
            
            await db.users.update_one(
                {"user_id": user_id},
                {
                    "$inc": {
                        "accuracy_stats.total_predictions": 1,
                        "accuracy_stats.total_pnl": pnl
                    }
                }
            )
            
            new_total = user_doc["accuracy_stats"]["total_predictions"] + 1
            if new_total > 0:
                accuracy = (user_doc["accuracy_stats"]["correct_predictions"] / new_total) * 100
                await db.users.update_one(
                    {"user_id": user_id},
                    {"$set": {"accuracy_stats.accuracy": accuracy}}
                )
    
    # Batch insert wallet transactions
    if wallet_transactions:
        await db.wallet_transactions.insert_many(wallet_transactions)
    
    # Broadcast resolution
    await manager.broadcast({
        "type": "market_resolved",
        "market_id": market_id,
        "winning_outcome": winning_outcome,
        "outcome_name": market["outcomes"][winning_outcome]
    }, channel="global")
    
    return {"message": f"Market resolved. Outcome: {market['outcomes'][winning_outcome]}"}

@api_router.get("/admin/stats")
async def get_admin_stats(request: Request):
    user = await get_current_user(request)
    
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    total_users = await db.users.count_documents({})
    total_markets = await db.markets.count_documents({})
    active_markets = await db.markets.count_documents({"status": "active"})
    total_trades = await db.trades.count_documents({})
    
    # Calculate total volume
    pipeline = [
        {"$group": {"_id": None, "total_volume": {"$sum": "$total_volume"}}}
    ]
    volume_result = await db.markets.aggregate(pipeline).to_list(1)
    total_volume = volume_result[0]["total_volume"] if volume_result else 0
    
    return {
        "total_users": total_users,
        "total_markets": total_markets,
        "active_markets": active_markets,
        "total_trades": total_trades,
        "total_volume": total_volume
    }

# ============== SUBSCRIPTION ENDPOINTS ==============

@api_router.get("/subscriptions/tiers")
async def get_subscription_tiers():
    """Get all available subscription tiers"""
    return {"tiers": SUBSCRIPTION_TIERS}

@api_router.get("/subscriptions/my")
async def get_my_subscription(request: Request):
    """Get current user's subscription"""
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    subscription = await db.subscriptions.find_one(
        {"user_id": user_id, "status": "active"},
        {"_id": 0}
    )
    
    if not subscription:
        # Return free tier for users without subscription
        return {
            "tier": "free",
            "tier_details": SUBSCRIPTION_TIERS["free"],
            "status": "active",
            "next_fp_allocation": None
        }
    
    subscription["tier_details"] = SUBSCRIPTION_TIERS.get(subscription["tier"], SUBSCRIPTION_TIERS["free"])
    return subscription

@api_router.post("/subscriptions/subscribe")
async def subscribe(sub_data: SubscriptionCreate, request: Request):
    """Subscribe to a tier (simulated payment for demo)"""
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    if sub_data.tier not in SUBSCRIPTION_TIERS:
        raise HTTPException(status_code=400, detail="Invalid subscription tier")
    
    tier = SUBSCRIPTION_TIERS[sub_data.tier]
    
    # Cancel existing subscription
    await db.subscriptions.update_many(
        {"user_id": user_id, "status": "active"},
        {"$set": {"status": "cancelled", "cancelled_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    subscription_id = f"sub_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    next_billing = now + timedelta(days=30)
    
    subscription_doc = {
        "subscription_id": subscription_id,
        "user_id": user_id,
        "tier": sub_data.tier,
        "price_inr": tier["price_inr"],
        "status": "active",
        "started_at": now.isoformat(),
        "next_billing_date": next_billing.isoformat(),
        "payment_method": sub_data.payment_method or "demo"
    }
    
    await db.subscriptions.insert_one(subscription_doc)
    
    # Allocate monthly FP
    fp_amount = tier["monthly_fp"]
    await db.users.update_one(
        {"user_id": user_id},
        {
            "$inc": {"wallet_balance": fp_amount},
            "$set": {"subscription_tier": sub_data.tier}
        }
    )
    
    # Record transaction
    await db.wallet_transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "amount": fp_amount,
        "transaction_type": "subscription_fp",
        "description": f"Monthly FP allocation - {tier['name']} tier",
        "timestamp": now.isoformat()
    })
    
    # Record revenue
    if tier["price_inr"] > 0:
        await db.revenue.insert_one({
            "revenue_id": f"rev_{uuid.uuid4().hex[:12]}",
            "type": "subscription",
            "tier": sub_data.tier,
            "amount_inr": tier["price_inr"],
            "user_id": user_id,
            "timestamp": now.isoformat()
        })
    
    subscription_doc.pop("_id", None)
    subscription_doc["fp_allocated"] = fp_amount
    return subscription_doc

@api_router.post("/subscriptions/cancel")
async def cancel_subscription(request: Request):
    """Cancel current subscription"""
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    result = await db.subscriptions.update_one(
        {"user_id": user_id, "status": "active"},
        {"$set": {"status": "cancelled", "cancelled_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="No active subscription found")
    
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"subscription_tier": "free"}}
    )
    
    return {"message": "Subscription cancelled. You'll retain access until the billing period ends."}

# ============== PARTNER VOUCHER ENDPOINTS ==============

@api_router.get("/vouchers")
async def get_vouchers(category: Optional[str] = None, request: Request = None):
    """Get available vouchers for redemption"""
    query = {"stock": {"$gt": 0}, "active": True}
    if category:
        query["category"] = category
    
    vouchers = await db.vouchers.find(query, {"_id": 0}).to_list(100)
    categories = await db.vouchers.distinct("category", {"active": True})
    
    return {"vouchers": vouchers, "categories": categories}

@api_router.post("/vouchers/redeem")
async def redeem_voucher(redeem_data: VoucherRedeem, request: Request):
    """Redeem FP for a partner voucher"""
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    # Get voucher
    voucher = await db.vouchers.find_one({"voucher_id": redeem_data.voucher_id, "active": True})
    if not voucher:
        raise HTTPException(status_code=404, detail="Voucher not found or no longer available")
    
    if voucher["stock"] <= 0:
        raise HTTPException(status_code=400, detail="Voucher out of stock")
    
    # Check user balance
    fresh_user = await db.users.find_one({"user_id": user_id})
    if fresh_user["wallet_balance"] < voucher["fp_cost"]:
        raise HTTPException(status_code=400, detail="Insufficient FP balance")
    
    # Deduct FP and update stock
    await db.users.update_one(
        {"user_id": user_id},
        {"$inc": {"wallet_balance": -voucher["fp_cost"]}}
    )
    
    await db.vouchers.update_one(
        {"voucher_id": redeem_data.voucher_id},
        {"$inc": {"stock": -1, "redeemed_count": 1}}
    )
    
    # Generate voucher code
    voucher_code = f"{voucher['partner_name'][:3].upper()}-{uuid.uuid4().hex[:8].upper()}"
    
    # Record redemption
    redemption_id = f"redemption_{uuid.uuid4().hex[:12]}"
    redemption_doc = {
        "redemption_id": redemption_id,
        "user_id": user_id,
        "voucher_id": redeem_data.voucher_id,
        "voucher_code": voucher_code,
        "partner_name": voucher["partner_name"],
        "value_inr": voucher["value_inr"],
        "fp_spent": voucher["fp_cost"],
        "status": "issued",
        "redeemed_at": datetime.now(timezone.utc).isoformat()
    }
    await db.voucher_redemptions.insert_one(redemption_doc)
    
    # Record wallet transaction
    await db.wallet_transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "amount": -voucher["fp_cost"],
        "transaction_type": "voucher_redemption",
        "description": f"Redeemed {voucher['partner_name']} voucher (₹{voucher['value_inr']})",
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    # Record revenue (margin from wholesale)
    margin = int(voucher["value_inr"] * 0.15)  # 15% margin assumed
    await db.revenue.insert_one({
        "revenue_id": f"rev_{uuid.uuid4().hex[:12]}",
        "type": "voucher_margin",
        "partner": voucher["partner_name"],
        "amount_inr": margin,
        "user_id": user_id,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    redemption_doc.pop("_id", None)
    return redemption_doc

@api_router.get("/vouchers/my-redemptions")
async def get_my_redemptions(request: Request):
    """Get user's voucher redemption history"""
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    redemptions = await db.voucher_redemptions.find(
        {"user_id": user_id},
        {"_id": 0}
    ).sort("redeemed_at", -1).to_list(50)
    
    return {"redemptions": redemptions}

@api_router.post("/admin/vouchers/create")
async def create_voucher(voucher_data: VoucherCreate, request: Request):
    """Admin: Create a new partner voucher"""
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    voucher_id = f"voucher_{uuid.uuid4().hex[:12]}"
    voucher_doc = {
        "voucher_id": voucher_id,
        "partner_name": voucher_data.partner_name,
        "voucher_type": voucher_data.voucher_type,
        "fp_cost": voucher_data.fp_cost,
        "value_inr": voucher_data.value_inr,
        "description": voucher_data.description,
        "terms": voucher_data.terms,
        "stock": voucher_data.stock,
        "category": voucher_data.category,
        "redeemed_count": 0,
        "active": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.vouchers.insert_one(voucher_doc)
    voucher_doc.pop("_id", None)
    return voucher_doc

# ============== SPONSORED MARKETS ENDPOINTS ==============

@api_router.get("/markets/sponsored")
async def get_sponsored_markets():
    """Get currently sponsored/featured markets"""
    now = datetime.now(timezone.utc).isoformat()
    
    sponsored = await db.markets.find(
        {
            "is_sponsored": True,
            "featured_until": {"$gt": now},
            "status": "active"
        },
        {"_id": 0, "created_by": 0}
    ).sort("sponsorship_amount_inr", -1).to_list(10)
    
    return {"sponsored_markets": sponsored}

@api_router.post("/admin/markets/sponsored/create")
async def create_sponsored_market(market_data: SponsoredMarketCreate, request: Request):
    """Admin: Create a sponsored market"""
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    market_id = f"market_{uuid.uuid4().hex[:12]}"
    num_outcomes = len(market_data.outcomes)
    
    market_doc = {
        "market_id": market_id,
        "title": market_data.title,
        "description": market_data.description,
        "category": market_data.category,
        "outcomes": market_data.outcomes,
        "quantities": [0.0] * num_outcomes,
        "probabilities": [1.0 / num_outcomes] * num_outcomes,
        "status": "active",
        "resolution_date": market_data.resolution_date,
        "resolution_source": market_data.resolution_source,
        "total_volume": 0.0,
        "created_by": user["user_id"],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "resolved_outcome": None,
        # Sponsored fields
        "is_sponsored": True,
        "sponsor_name": market_data.sponsor_name,
        "sponsor_logo_url": market_data.sponsor_logo_url,
        "sponsorship_amount_inr": market_data.sponsorship_amount_inr,
        "highlight_color": market_data.highlight_color,
        "featured_until": market_data.featured_until
    }
    
    await db.markets.insert_one(market_doc)
    
    # Record revenue
    await db.revenue.insert_one({
        "revenue_id": f"rev_{uuid.uuid4().hex[:12]}",
        "type": "sponsored_market",
        "sponsor": market_data.sponsor_name,
        "market_id": market_id,
        "amount_inr": market_data.sponsorship_amount_inr,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    market_doc.pop("_id", None)
    return market_doc

# ============== REVENUE & ADMIN DASHBOARD ENDPOINTS ==============

@api_router.get("/admin/revenue/dashboard")
async def get_revenue_dashboard(request: Request):
    """Admin: Get comprehensive revenue dashboard"""
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    now = datetime.now(timezone.utc)
    thirty_days_ago = (now - timedelta(days=30)).isoformat()
    
    # Revenue by type
    pipeline = [
        {"$match": {"timestamp": {"$gte": thirty_days_ago}}},
        {"$group": {
            "_id": "$type",
            "total": {"$sum": "$amount_inr"},
            "count": {"$sum": 1}
        }}
    ]
    revenue_by_type = await db.revenue.aggregate(pipeline).to_list(10)
    
    # Total revenue
    total_revenue = sum(r["total"] for r in revenue_by_type)
    
    # Subscription stats
    active_subs = await db.subscriptions.count_documents({"status": "active"})
    sub_breakdown = await db.subscriptions.aggregate([
        {"$match": {"status": "active"}},
        {"$group": {"_id": "$tier", "count": {"$sum": 1}}}
    ]).to_list(5)
    
    # Calculate MRR
    mrr = 0
    for sub in sub_breakdown:
        tier = SUBSCRIPTION_TIERS.get(sub["_id"], {})
        mrr += tier.get("price_inr", 0) * sub["count"]
    
    # Voucher stats
    total_redemptions = await db.voucher_redemptions.count_documents({})
    voucher_revenue = next((r["total"] for r in revenue_by_type if r["_id"] == "voucher_margin"), 0)
    
    # Sponsored market stats
    sponsored_revenue = next((r["total"] for r in revenue_by_type if r["_id"] == "sponsored_market"), 0)
    active_sponsored = await db.markets.count_documents({
        "is_sponsored": True,
        "featured_until": {"$gt": now.isoformat()},
        "status": "active"
    })
    
    # User growth
    total_users = await db.users.count_documents({})
    pro_users = await db.subscriptions.count_documents({"status": "active", "tier": "pro"})
    enterprise_users = await db.subscriptions.count_documents({"status": "active", "tier": "enterprise"})
    
    # Revenue mix percentages
    revenue_mix = {}
    if total_revenue > 0:
        for r in revenue_by_type:
            revenue_mix[r["_id"]] = round((r["total"] / total_revenue) * 100, 1)
    
    return {
        "period": "last_30_days",
        "total_revenue_inr": total_revenue,
        "mrr_inr": mrr,
        "revenue_by_type": {r["_id"]: {"total": r["total"], "count": r["count"]} for r in revenue_by_type},
        "revenue_mix_percent": revenue_mix,
        "subscriptions": {
            "active_total": active_subs,
            "by_tier": {s["_id"]: s["count"] for s in sub_breakdown},
            "mrr_inr": mrr
        },
        "vouchers": {
            "total_redemptions": total_redemptions,
            "margin_revenue_inr": voucher_revenue
        },
        "sponsored_markets": {
            "active_count": active_sponsored,
            "revenue_inr": sponsored_revenue
        },
        "users": {
            "total": total_users,
            "free": total_users - pro_users - enterprise_users,
            "pro": pro_users,
            "enterprise": enterprise_users,
            "conversion_rate": round((pro_users + enterprise_users) / total_users * 100, 2) if total_users > 0 else 0
        },
        "health_indicators": {
            "target_mrr_1cr": 10000000,
            "current_progress_percent": round((mrr / 10000000) * 100, 4),
            "mau_for_b2b_unlock": 50000,
            "current_users": total_users
        }
    }

@api_router.get("/admin/revenue/b2b-data-preview")
async def get_b2b_data_preview(request: Request):
    """Admin: Preview B2B data intelligence offering"""
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Aggregate probability data (anonymized)
    markets = await db.markets.find(
        {"status": "active"},
        {"_id": 0, "market_id": 1, "title": 1, "category": 1, "probabilities": 1, "outcomes": 1, "total_volume": 1}
    ).to_list(50)
    
    # Category sentiment aggregation
    category_sentiment = {}
    for market in markets:
        cat = market["category"]
        if cat not in category_sentiment:
            category_sentiment[cat] = {"markets": 0, "avg_volume": 0, "total_volume": 0}
        category_sentiment[cat]["markets"] += 1
        category_sentiment[cat]["total_volume"] += market.get("total_volume", 0)
    
    for cat in category_sentiment:
        if category_sentiment[cat]["markets"] > 0:
            category_sentiment[cat]["avg_volume"] = category_sentiment[cat]["total_volume"] / category_sentiment[cat]["markets"]
    
    total_users = await db.users.count_documents({})
    total_trades = await db.trades.count_documents({})
    
    return {
        "data_product": "Sanket Crowd Intelligence Feed",
        "description": "Real-time aggregated probability data from skill-based forecasters",
        "sample_data": {
            "active_markets": len(markets),
            "category_breakdown": category_sentiment,
            "sample_markets": markets[:5]
        },
        "metrics": {
            "total_forecasters": total_users,
            "total_predictions": total_trades,
            "data_freshness": "real-time"
        },
        "pricing_tiers": {
            "starter": {"price_inr_monthly": 25000, "api_calls": 10000, "categories": 2},
            "growth": {"price_inr_monthly": 75000, "api_calls": 100000, "categories": "all"},
            "enterprise": {"price_inr_monthly": 200000, "api_calls": "unlimited", "categories": "all", "custom_feeds": True}
        },
        "unlock_requirement": f"Requires 50K+ MAU. Current: {total_users} users"
    }

@api_router.get("/analytics/market/{market_id}")
async def get_market_analytics(market_id: str):
    market = await db.markets.find_one({"market_id": market_id}, {"_id": 0})
    if not market:
        raise HTTPException(status_code=404, detail="Market not found")
    
    # Get price history
    price_history = await db.price_history.find(
        {"market_id": market_id},
        {"_id": 0}
    ).sort("timestamp", 1).to_list(500)
    
    # Get trade distribution
    pipeline = [
        {"$match": {"market_id": market_id}},
        {"$group": {
            "_id": "$outcome_index",
            "total_shares": {"$sum": "$shares"},
            "total_trades": {"$sum": 1}
        }}
    ]
    trade_distribution = await db.trades.aggregate(pipeline).to_list(10)
    
    # Get unique traders count
    unique_traders = len(await db.trades.distinct("user_id", {"market_id": market_id}))
    
    return {
        "market_id": market_id,
        "price_history": price_history,
        "trade_distribution": trade_distribution,
        "unique_traders": unique_traders,
        "total_volume": market["total_volume"],
        "current_probabilities": market["probabilities"]
    }

@api_router.get("/analytics/user")
async def get_user_analytics(request: Request):
    user = await get_current_user(request)
    user_id = user["user_id"]
    
    # Get trade history
    trades = await db.trades.find({"user_id": user_id}, {"_id": 0}).sort("timestamp", 1).to_list(500)
    
    # Calculate daily PnL
    daily_pnl = {}
    for trade in trades:
        date = trade["timestamp"][:10]
        if date not in daily_pnl:
            daily_pnl[date] = 0
        daily_pnl[date] -= trade["cost"]
    
    # Get resolved positions
    resolved_positions = await db.positions.find({
        "user_id": user_id
    }).to_list(100)
    
    markets_won = 0
    markets_lost = 0
    
    for pos in resolved_positions:
        market = await db.markets.find_one({"market_id": pos["market_id"]})
        if market and market["status"] == "resolved":
            if market["resolved_outcome"] == pos["outcome_index"]:
                markets_won += 1
            else:
                markets_lost += 1
    
    return {
        "accuracy_stats": user["accuracy_stats"],
        "daily_pnl": daily_pnl,
        "markets_won": markets_won,
        "markets_lost": markets_lost,
        "total_trades": len(trades)
    }

# ============== WEBSOCKET ENDPOINTS ==============

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket, "global")
    try:
        while True:
            data = await websocket.receive_text()
            # Handle subscription messages
            try:
                msg = json.loads(data)
                if msg.get("type") == "subscribe" and msg.get("market_id"):
                    await manager.connect(websocket, f"market_{msg['market_id']}")
            except Exception:
                pass
    except WebSocketDisconnect:
        manager.disconnect(websocket, "global")

@app.websocket("/ws/user/{user_id}")
async def user_websocket(websocket: WebSocket, user_id: str):
    await manager.connect_user(websocket, user_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect_user(user_id)

# ============== HEALTH CHECK ==============

@api_router.get("/")
async def root():
    return {"message": "Sanket API - Skill-Based Forecasting Platform"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# Include router
app.include_router(api_router)

# CORS
cors_origins_env = os.environ.get("CORS_ORIGINS", "*")
cors_origins = ["*"] if cors_origins_env == "*" else [origin.strip() for origin in cors_origins_env.split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Startup events
@app.on_event("startup")
async def startup():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.markets.create_index("market_id", unique=True)
    await db.markets.create_index("category")
    await db.markets.create_index("status")
    await db.markets.create_index("is_sponsored")
    await db.trades.create_index("market_id")
    await db.trades.create_index("user_id")
    await db.positions.create_index([("user_id", 1), ("market_id", 1), ("outcome_index", 1)], unique=True)
    await db.wallet_transactions.create_index("user_id")
    await db.price_history.create_index([("market_id", 1), ("timestamp", 1)])
    await db.login_attempts.create_index("identifier")
    await db.user_sessions.create_index("session_token")
    await db.user_sessions.create_index("user_id")
    await db.subscriptions.create_index("user_id")
    await db.subscriptions.create_index("status")
    await db.vouchers.create_index("voucher_id", unique=True)
    await db.vouchers.create_index("category")
    await db.voucher_redemptions.create_index("user_id")
    await db.revenue.create_index("type")
    await db.revenue.create_index("timestamp")
    
    # Seed admin user
    await seed_admin()
    
    # Seed sample markets
    await seed_markets()
    
    # Seed partner vouchers
    await seed_vouchers()
    
    logger.info("Database indexes created and data seeded")

async def seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@sanket.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin@123")
    
    existing = await db.users.find_one({"email": admin_email})
    
    if existing is None:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        hashed = hash_password(admin_password)
        
        await db.users.insert_one({
            "user_id": user_id,
            "email": admin_email,
            "password_hash": hashed,
            "name": "Admin",
            "role": "admin",
            "wallet_balance": 100000.0,
            "kyc_status": "verified",
            "accuracy_stats": {
                "total_predictions": 0,
                "correct_predictions": 0,
                "accuracy": 0.0,
                "total_pnl": 0.0
            },
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info(f"Admin user created: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}}
        )
        logger.info("Admin password updated")
    
    # Write test credentials
    Path("/app/memory").mkdir(exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"""# Test Credentials

## Admin Account
- Email: {admin_email}
- Password: {admin_password}
- Role: admin

## Test User (Register via UI)
- Email: test@example.com
- Password: Test@123
- Role: user

## Auth Endpoints
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me
- POST /api/auth/refresh
- POST /api/auth/google/session
""")

async def seed_markets():
    # Check if markets already exist
    count = await db.markets.count_documents({})
    if count > 0:
        return
    
    sample_markets = [
        {
            "market_id": f"market_{uuid.uuid4().hex[:12]}",
            "title": "Will India's GDP growth exceed 7% in Q1 2026?",
            "description": "This market resolves YES if India's official GDP growth rate for Q1 2026 exceeds 7%, according to data released by the Ministry of Statistics.",
            "category": "Economy",
            "outcomes": ["Yes", "No"],
            "quantities": [0.0, 0.0],
            "probabilities": [0.5, 0.5],
            "status": "active",
            "resolution_date": "2026-04-30",
            "resolution_source": "Ministry of Statistics and Programme Implementation",
            "total_volume": 0.0,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "resolved_outcome": None
        },
        {
            "market_id": f"market_{uuid.uuid4().hex[:12]}",
            "title": "Will the Reserve Bank of India cut interest rates in February 2026?",
            "description": "This market resolves YES if the RBI announces a repo rate cut during their February 2026 monetary policy meeting.",
            "category": "Economy",
            "outcomes": ["Yes", "No"],
            "quantities": [0.0, 0.0],
            "probabilities": [0.5, 0.5],
            "status": "active",
            "resolution_date": "2026-02-28",
            "resolution_source": "Reserve Bank of India Official Announcement",
            "total_volume": 0.0,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "resolved_outcome": None
        },
        {
            "market_id": f"market_{uuid.uuid4().hex[:12]}",
            "title": "Will ISRO successfully launch Chandrayaan-4 by end of 2026?",
            "description": "This market resolves YES if ISRO successfully launches the Chandrayaan-4 mission before December 31, 2026.",
            "category": "Technology",
            "outcomes": ["Yes", "No"],
            "quantities": [0.0, 0.0],
            "probabilities": [0.5, 0.5],
            "status": "active",
            "resolution_date": "2026-12-31",
            "resolution_source": "ISRO Official Press Release",
            "total_volume": 0.0,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "resolved_outcome": None
        },
        {
            "market_id": f"market_{uuid.uuid4().hex[:12]}",
            "title": "Will Sensex close above 85,000 by March 2026?",
            "description": "This market resolves YES if the BSE Sensex closes above 85,000 points on any trading day before March 31, 2026.",
            "category": "Markets",
            "outcomes": ["Yes", "No"],
            "quantities": [0.0, 0.0],
            "probabilities": [0.5, 0.5],
            "status": "active",
            "resolution_date": "2026-03-31",
            "resolution_source": "BSE Official Data",
            "total_volume": 0.0,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "resolved_outcome": None
        },
        {
            "market_id": f"market_{uuid.uuid4().hex[:12]}",
            "title": "Who will win IPL 2026?",
            "description": "This market resolves to the team that wins the IPL 2026 final.",
            "category": "Sports",
            "outcomes": ["Mumbai Indians", "Chennai Super Kings", "Royal Challengers", "Kolkata Knight Riders", "Other Team"],
            "quantities": [0.0, 0.0, 0.0, 0.0, 0.0],
            "probabilities": [0.2, 0.2, 0.2, 0.2, 0.2],
            "status": "active",
            "resolution_date": "2026-06-01",
            "resolution_source": "IPL Official Results",
            "total_volume": 0.0,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "resolved_outcome": None
        },
        {
            "market_id": f"market_{uuid.uuid4().hex[:12]}",
            "title": "Will India win a gold medal at Paris Olympics 2024?",
            "description": "This market has resolved. India won a gold medal at Paris Olympics 2024.",
            "category": "Sports",
            "outcomes": ["Yes", "No"],
            "quantities": [50.0, -20.0],
            "probabilities": [0.85, 0.15],
            "status": "resolved",
            "resolution_date": "2024-08-11",
            "resolution_source": "Olympics Official Results",
            "total_volume": 5420.0,
            "created_at": "2024-01-15T00:00:00+00:00",
            "resolved_outcome": 0
        }
    ]
    
    await db.markets.insert_many(sample_markets)
    logger.info(f"Seeded {len(sample_markets)} sample markets")

async def seed_vouchers():
    """Seed sample partner vouchers"""
    count = await db.vouchers.count_documents({})
    if count > 0:
        return
    
    sample_vouchers = [
        {
            "voucher_id": f"voucher_{uuid.uuid4().hex[:12]}",
            "partner_name": "Amazon",
            "voucher_type": "gift_card",
            "fp_cost": 5000,
            "value_inr": 500,
            "description": "Amazon Gift Card - Use on any purchase",
            "terms": "Valid for 1 year from issue date. Cannot be exchanged for cash.",
            "stock": 100,
            "category": "shopping",
            "redeemed_count": 0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "voucher_id": f"voucher_{uuid.uuid4().hex[:12]}",
            "partner_name": "Flipkart",
            "voucher_type": "gift_card",
            "fp_cost": 10000,
            "value_inr": 1000,
            "description": "Flipkart Gift Card - Shop anything",
            "terms": "Valid for 1 year. One-time use only.",
            "stock": 50,
            "category": "shopping",
            "redeemed_count": 0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "voucher_id": f"voucher_{uuid.uuid4().hex[:12]}",
            "partner_name": "Swiggy",
            "voucher_type": "discount",
            "fp_cost": 2000,
            "value_inr": 200,
            "description": "Swiggy Food Voucher",
            "terms": "Minimum order ₹299. Valid on food orders only.",
            "stock": 200,
            "category": "food",
            "redeemed_count": 0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "voucher_id": f"voucher_{uuid.uuid4().hex[:12]}",
            "partner_name": "Zomato",
            "voucher_type": "discount",
            "fp_cost": 2500,
            "value_inr": 250,
            "description": "Zomato Gold Voucher",
            "terms": "Valid on dining and delivery. Minimum order ₹399.",
            "stock": 150,
            "category": "food",
            "redeemed_count": 0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "voucher_id": f"voucher_{uuid.uuid4().hex[:12]}",
            "partner_name": "BookMyShow",
            "voucher_type": "gift_card",
            "fp_cost": 3000,
            "value_inr": 300,
            "description": "BookMyShow Movie Voucher",
            "terms": "Valid for movies, events, and sports. Not valid on convenience fees.",
            "stock": 100,
            "category": "entertainment",
            "redeemed_count": 0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "voucher_id": f"voucher_{uuid.uuid4().hex[:12]}",
            "partner_name": "MakeMyTrip",
            "voucher_type": "discount",
            "fp_cost": 15000,
            "value_inr": 1500,
            "description": "MakeMyTrip Travel Voucher",
            "terms": "Valid on flights and hotels. Minimum booking ₹5000.",
            "stock": 30,
            "category": "travel",
            "redeemed_count": 0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "voucher_id": f"voucher_{uuid.uuid4().hex[:12]}",
            "partner_name": "Myntra",
            "voucher_type": "gift_card",
            "fp_cost": 7500,
            "value_inr": 750,
            "description": "Myntra Fashion Voucher",
            "terms": "Valid on all brands. Cannot be combined with other offers.",
            "stock": 80,
            "category": "shopping",
            "redeemed_count": 0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "voucher_id": f"voucher_{uuid.uuid4().hex[:12]}",
            "partner_name": "Uber",
            "voucher_type": "discount",
            "fp_cost": 1500,
            "value_inr": 150,
            "description": "Uber Ride Voucher",
            "terms": "Valid for 3 rides. Max ₹50 per ride.",
            "stock": 200,
            "category": "travel",
            "redeemed_count": 0,
            "active": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
    ]
    
    await db.vouchers.insert_many(sample_vouchers)
    logger.info(f"Seeded {len(sample_vouchers)} partner vouchers")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
