import requests
import sys
import json
from datetime import datetime

class SanketAPITester:
    def __init__(self, base_url="https://forecast-intel.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.tests_run = 0
        self.tests_passed = 0
        self.admin_token = None
        self.user_token = None
        self.test_market_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None, cookies=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = self.session.get(url, headers=test_headers, cookies=cookies)
            elif method == 'POST':
                response = self.session.post(url, json=data, headers=test_headers, cookies=cookies)
            elif method == 'PUT':
                response = self.session.put(url, json=data, headers=test_headers, cookies=cookies)
            elif method == 'DELETE':
                response = self.session.delete(url, headers=test_headers, cookies=cookies)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"   Response: {response.text[:200]}")
                except:
                    pass
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test health endpoints"""
        print("\n=== HEALTH CHECK TESTS ===")
        self.run_test("Root endpoint", "GET", "api/", 200)
        self.run_test("Health endpoint", "GET", "api/health", 200)

    def test_auth_endpoints(self):
        """Test authentication endpoints"""
        print("\n=== AUTHENTICATION TESTS ===")
        
        # Test admin login
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "api/auth/login",
            200,
            data={"email": "admin@sanket.com", "password": "Admin@123"}
        )
        
        if success:
            print("✅ Admin login successful")
            # Store cookies for subsequent requests
            self.session.cookies.update(self.session.cookies)
        else:
            print("❌ Admin login failed - this will affect other tests")
            return False

        # Test get current user
        self.run_test("Get current user", "GET", "api/auth/me", 200)

        # Test user registration
        test_email = f"test_{datetime.now().strftime('%H%M%S')}@example.com"
        success, response = self.run_test(
            "User Registration",
            "POST",
            "api/auth/register",
            200,
            data={
                "email": test_email,
                "password": "Test@123",
                "name": "Test User"
            }
        )

        # Test logout
        self.run_test("Logout", "POST", "api/auth/logout", 200)

        return True

    def test_market_endpoints(self):
        """Test market-related endpoints"""
        print("\n=== MARKET TESTS ===")
        
        # Re-login as admin for market creation
        self.session.post(f"{self.base_url}/api/auth/login", 
                         json={"email": "admin@sanket.com", "password": "Admin@123"})

        # Test get markets
        success, response = self.run_test("Get markets", "GET", "api/markets", 200)
        
        if success and response.get('markets'):
            self.test_market_id = response['markets'][0]['market_id']
            print(f"✅ Found test market: {self.test_market_id}")

        # Test get categories
        self.run_test("Get categories", "GET", "api/markets/categories/list", 200)

        # Test get specific market
        if self.test_market_id:
            self.run_test(
                "Get market detail", 
                "GET", 
                f"api/markets/{self.test_market_id}", 
                200
            )

        # Test create market (admin only)
        success, response = self.run_test(
            "Create market",
            "POST",
            "api/markets",
            200,
            data={
                "title": "Test Market - Will it rain tomorrow?",
                "description": "A test market for API testing",
                "category": "Weather",
                "outcomes": ["Yes", "No"],
                "resolution_date": "2026-12-31",
                "resolution_source": "Weather Service"
            }
        )
        
        if success and response.get('market_id'):
            print(f"✅ Created test market: {response['market_id']}")
            self.test_market_id = response['market_id']

    def test_trading_endpoints(self):
        """Test trading functionality"""
        print("\n=== TRADING TESTS ===")
        
        if not self.test_market_id:
            print("❌ No test market available for trading tests")
            return

        # Test get quote
        success, response = self.run_test(
            "Get trade quote",
            "GET",
            f"api/trade/quote?market_id={self.test_market_id}&outcome_index=0&shares=10",
            200
        )

        if success:
            print(f"✅ Quote received: cost={response.get('cost', 'N/A')}")

        # Test execute trade
        success, response = self.run_test(
            "Execute trade",
            "POST",
            "api/trade",
            200,
            data={
                "market_id": self.test_market_id,
                "outcome_index": 0,
                "shares": 5,
                "max_cost": 100
            }
        )

        if success:
            print(f"✅ Trade executed: {response.get('trade_id', 'N/A')}")

    def test_portfolio_endpoints(self):
        """Test portfolio endpoints"""
        print("\n=== PORTFOLIO TESTS ===")
        
        self.run_test("Get portfolio", "GET", "api/portfolio", 200)
        self.run_test("Get trade history", "GET", "api/portfolio/history", 200)

    def test_wallet_endpoints(self):
        """Test wallet endpoints"""
        print("\n=== WALLET TESTS ===")
        
        self.run_test("Get wallet", "GET", "api/wallet", 200)
        
        # Test deposit
        success, response = self.run_test(
            "Deposit points",
            "POST",
            "api/wallet/deposit?amount=1000",
            200
        )
        
        if success:
            print(f"✅ Deposit successful: new balance={response.get('balance', 'N/A')}")

    def test_leaderboard_endpoints(self):
        """Test leaderboard endpoints"""
        print("\n=== LEADERBOARD TESTS ===")
        
        self.run_test("Get leaderboard", "GET", "api/leaderboard", 200)
        self.run_test("Get leaderboard by PnL", "GET", "api/leaderboard?sort_by=pnl", 200)

    def test_kyc_endpoints(self):
        """Test KYC endpoints"""
        print("\n=== KYC TESTS ===")
        
        self.run_test("Get KYC status", "GET", "api/kyc/status", 200)
        
        # Test KYC submission
        success, response = self.run_test(
            "Submit KYC",
            "POST",
            "api/kyc/submit",
            200,
            data={
                "full_name": "Test User",
                "date_of_birth": "1990-01-01",
                "pan_number": "ABCDE1234F",
                "address": "123 Test Street, Test City",
                "state": "Maharashtra"
            }
        )
        
        if success:
            print(f"✅ KYC submitted: status={response.get('status', 'N/A')}")

    def test_analytics_endpoints(self):
        """Test analytics endpoints"""
        print("\n=== ANALYTICS TESTS ===")
        
        if self.test_market_id:
            self.run_test(
                "Get market analytics",
                "GET",
                f"api/analytics/market/{self.test_market_id}",
                200
            )
        
        self.run_test("Get user analytics", "GET", "api/analytics/user", 200)

    def test_subscription_endpoints(self):
        """Test subscription monetization endpoints"""
        print("\n=== SUBSCRIPTION TESTS ===")
        
        # Re-login as admin
        self.session.post(f"{self.base_url}/api/auth/login", 
                         json={"email": "admin@sanket.com", "password": "Admin@123"})
        
        # Test get subscription tiers
        success, response = self.run_test("Get subscription tiers", "GET", "api/subscriptions/tiers", 200)
        
        if success:
            tiers = response.get("tiers", {})
            # Verify pricing
            free_price = tiers.get("free", {}).get("price_inr", -1)
            pro_price = tiers.get("pro", {}).get("price_inr", -1)
            enterprise_price = tiers.get("enterprise", {}).get("price_inr", -1)
            
            if free_price == 0 and pro_price == 499 and enterprise_price == 2999:
                print("✅ Subscription pricing correct")
            else:
                print(f"❌ Subscription pricing incorrect: Free={free_price}, Pro={pro_price}, Enterprise={enterprise_price}")
        
        # Test get current subscription
        self.run_test("Get current subscription", "GET", "api/subscriptions/my", 200)
        
        # Test subscribe to Pro tier
        success, response = self.run_test(
            "Subscribe to Pro tier",
            "POST",
            "api/subscriptions/subscribe",
            200,
            data={"tier": "pro", "payment_method": "demo"}
        )
        
        if success:
            print(f"✅ Subscription successful: {response.get('tier', 'N/A')}")

    def test_voucher_endpoints(self):
        """Test voucher monetization endpoints"""
        print("\n=== VOUCHER TESTS ===")
        
        # Test get vouchers
        success, response = self.run_test("Get vouchers", "GET", "api/vouchers", 200)
        
        if success:
            vouchers = response.get("vouchers", [])
            categories = response.get("categories", [])
            print(f"✅ Found {len(vouchers)} vouchers in {len(categories)} categories")
            
            # Check for expected partners
            partner_names = [v.get("partner_name", "") for v in vouchers]
            expected_partners = ["Amazon", "Flipkart", "Swiggy", "Zomato"]
            found_partners = [p for p in expected_partners if any(p in name for name in partner_names)]
            print(f"✅ Found partners: {found_partners}")
        
        # Test get user's redemptions
        self.run_test("Get my voucher redemptions", "GET", "api/vouchers/my-redemptions", 200)
        
        # Test voucher redemption (if vouchers exist)
        if success and vouchers:
            first_voucher = vouchers[0]
            voucher_id = first_voucher.get("voucher_id")
            if voucher_id:
                success, response = self.run_test(
                    "Redeem voucher",
                    "POST",
                    "api/vouchers/redeem",
                    200,
                    data={"voucher_id": voucher_id}
                )
                
                if success:
                    print(f"✅ Voucher redeemed: {response.get('voucher_code', 'N/A')}")

    def test_admin_revenue_endpoints(self):
        """Test admin revenue dashboard endpoints"""
        print("\n=== ADMIN REVENUE TESTS ===")
        
        # Re-login as admin
        self.session.post(f"{self.base_url}/api/auth/login", 
                         json={"email": "admin@sanket.com", "password": "Admin@123"})
        
        # Test revenue dashboard
        success, response = self.run_test("Get revenue dashboard", "GET", "api/admin/revenue/dashboard", 200)
        
        if success:
            required_fields = ["total_revenue_inr", "mrr_inr", "users", "health_indicators"]
            missing_fields = [field for field in required_fields if field not in response]
            if not missing_fields:
                print("✅ Revenue dashboard has all required fields")
                print(f"   Total Revenue: ₹{response.get('total_revenue_inr', 0)}")
                print(f"   MRR: ₹{response.get('mrr_inr', 0)}")
                print(f"   Total Users: {response.get('users', {}).get('total', 0)}")
            else:
                print(f"❌ Missing fields in revenue dashboard: {missing_fields}")
        
        # Test B2B data preview
        success, response = self.run_test("Get B2B data preview", "GET", "api/admin/revenue/b2b-data-preview", 200)
        
        if success:
            required_fields = ["data_product", "sample_data", "pricing_tiers"]
            missing_fields = [field for field in required_fields if field not in response]
            if not missing_fields:
                print("✅ B2B data preview has all required fields")
            else:
                print(f"❌ Missing fields in B2B preview: {missing_fields}")

    def test_admin_access_control(self):
        """Test admin access control"""
        print("\n=== ADMIN ACCESS CONTROL TESTS ===")
        
        # Logout first
        self.session.post(f"{self.base_url}/api/auth/logout")
        
        # Test accessing admin endpoints without authentication
        success, response = self.run_test("Access revenue dashboard without auth", "GET", "api/admin/revenue/dashboard", 401)
        if success:
            print("✅ Admin endpoints properly protected")
        
        # Test with regular user (if we had one)
        # For now, just test the unauthenticated case

    def test_admin_endpoints(self):
        """Test admin endpoints"""
        print("\n=== ADMIN TESTS ===")
        
        # Re-login as admin
        self.session.post(f"{self.base_url}/api/auth/login", 
                         json={"email": "admin@sanket.com", "password": "Admin@123"})
        
        self.run_test("Get admin stats", "GET", "api/admin/stats", 200)

def main():
    print("🚀 Starting Sanket API Tests...")
    print("=" * 50)
    
    tester = SanketAPITester()
    
    # Run all test suites
    tester.test_health_check()
    
    auth_success = tester.test_auth_endpoints()
    if not auth_success:
        print("\n❌ Authentication tests failed - stopping")
        return 1
    
    # Test monetization features
    tester.test_subscription_endpoints()
    tester.test_voucher_endpoints()
    tester.test_admin_revenue_endpoints()
    tester.test_admin_access_control()
    
    # Test core platform features
    tester.test_market_endpoints()
    tester.test_trading_endpoints()
    tester.test_portfolio_endpoints()
    tester.test_wallet_endpoints()
    tester.test_leaderboard_endpoints()
    tester.test_kyc_endpoints()
    tester.test_analytics_endpoints()
    tester.test_admin_endpoints()
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 FINAL RESULTS: {tester.tests_passed}/{tester.tests_run} tests passed")
    print(f"Success rate: {(tester.tests_passed/tester.tests_run*100):.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print("⚠️  Some tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())