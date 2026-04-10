# Sanket - Skill-Based Forecasting Platform PRD

## Original Problem Statement
Build a complete production-ready system for a "skill-based forecasting and analytics platform" inspired by Polymarket, but fully compliant with Indian laws. Use points-based wallet (no real money), LMSR trading engine, KYC verification, leaderboard rankings.

## User Personas
1. **Forecasters**: Users who make predictions on markets
2. **Analysts**: Users who consume crowd intelligence data
3. **Platform Admin**: Manages markets, resolves outcomes, monitors revenue

## Core Requirements (Static)
- Points-based economy (FP - Forecast Points)
- LMSR trading engine for probability pricing
- India compliant (no gambling, KYC, state restrictions)
- Subscription tiers for monetization
- Partner voucher redemption system

## What's Been Implemented (Jan 2026)

### Phase 1 - Core Platform ✅
- [x] User authentication (JWT + Google OAuth)
- [x] Market system with binary/multi-outcome forecasting
- [x] LMSR trading engine with atomic transactions
- [x] Real-time WebSocket updates
- [x] Portfolio and position tracking
- [x] Wallet system with FP
- [x] Leaderboard rankings by accuracy
- [x] Mock KYC verification with state restrictions
- [x] Admin market management and resolution

### Phase 2 - Monetization Infrastructure ✅
- [x] Subscription tiers (Free/Pro/Enterprise)
  - Free: ₹0, 1,000 FP/month
  - Pro: ₹499, 10,000 FP/month
  - Enterprise: ₹2,999, 50,000 FP/month
- [x] Partner voucher redemption system
  - 8 seeded partners (Amazon, Flipkart, Swiggy, Zomato, BookMyShow, MakeMyTrip, Myntra, Uber)
  - 15% margin capture on redemptions
- [x] Admin revenue dashboard
  - MRR tracking
  - Revenue breakdown by type
  - ₹1Cr goal progress
  - B2B data preview

## Revenue Model (Target Mix)
| Source | Target % | Status |
|--------|----------|--------|
| Subscriptions | 40% | ✅ Implemented |
| B2B Data | 20% | 🔒 Unlocks at 50K MAU |
| Voucher Margin | 15% | ✅ Implemented |
| Sponsored Markets | 15% | ✅ Implemented |
| Other | 10% | Pending |

## Prioritized Backlog

### P0 - Critical for Growth
- [ ] Daily login streak rewards
- [ ] Achievement badges system
- [ ] Push notifications for market updates
- [ ] Social sharing of predictions

### P1 - Important
- [ ] Market creation by users (moderated)
- [ ] Comments/discussions on markets
- [ ] Follow other forecasters
- [ ] Advanced analytics dashboard

### P2 - Nice to Have
- [ ] Mobile app (React Native)
- [ ] Dark mode
- [ ] Multi-language support
- [ ] API documentation for enterprise users

## Technical Stack
- Frontend: React + Tailwind + Shadcn UI
- Backend: FastAPI (Python)
- Database: MongoDB
- Real-time: WebSockets
- Auth: JWT + Emergent Google OAuth

## Key Metrics to Track
1. MAU (Monthly Active Users) - target: 50K for B2B unlock
2. MRR (Monthly Recurring Revenue) - target: ₹1Cr
3. Conversion Rate (Free → Paid)
4. Average Accuracy Score
5. Voucher Redemption Rate

## Next Action Items
1. Implement daily login rewards to drive DAU
2. Add achievement badges for gamification
3. Create referral program for user acquisition
4. Build engagement email sequences
5. Set up analytics tracking (Mixpanel/Amplitude)
