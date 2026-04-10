import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
  Crown, 
  Check, 
  Zap,
  Building2,
  RefreshCw,
  Star
} from 'lucide-react';
import Layout from '../components/Layout';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function SubscriptionPage() {
  const { user, refreshUser } = useAuth();
  const [tiers, setTiers] = useState({});
  const [currentSub, setCurrentSub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [tiersRes, subRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/subscriptions/tiers`, { withCredentials: true }),
        axios.get(`${BACKEND_URL}/api/subscriptions/my`, { withCredentials: true })
      ]);
      setTiers(tiersRes.data.tiers || {});
      setCurrentSub(subRes.data);
    } catch (error) {
      console.error('Error fetching subscription data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubscribe = async (tier) => {
    setSubscribing(true);
    try {
      await axios.post(
        `${BACKEND_URL}/api/subscriptions/subscribe`,
        { tier, payment_method: 'demo' },
        { withCredentials: true }
      );
      fetchData();
      refreshUser();
    } catch (error) {
      console.error('Subscription error:', error);
    } finally {
      setSubscribing(false);
    }
  };

  const getTierIcon = (tier) => {
    switch (tier) {
      case 'pro': return <Zap className="w-6 h-6 text-blue-600" />;
      case 'enterprise': return <Building2 className="w-6 h-6 text-purple-600" />;
      default: return <Star className="w-6 h-6 text-slate-400" />;
    }
  };

  const getTierBg = (tier) => {
    switch (tier) {
      case 'pro': return 'bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200';
      case 'enterprise': return 'bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200';
      default: return 'bg-white border-slate-200';
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <RefreshCw className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6" data-testid="subscription-page">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }}>
            Upgrade Your Forecasting
          </h1>
          <p className="text-slate-600 mt-2">
            Get more FP, advanced features, and exclusive benefits
          </p>
        </div>

        {/* Current Subscription */}
        {currentSub && (
          <Card className="border-slate-200 max-w-md mx-auto">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Crown className="w-5 h-5 text-amber-500" />
                  <div>
                    <p className="text-sm text-slate-500">Current Plan</p>
                    <p className="font-semibold text-slate-900 capitalize">{currentSub.tier}</p>
                  </div>
                </div>
                <Badge className="bg-emerald-100 text-emerald-700">Active</Badge>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Subscription Tiers */}
        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {Object.entries(tiers).map(([tierKey, tier]) => {
            const isCurrentTier = currentSub?.tier === tierKey;
            const isPopular = tierKey === 'pro';
            
            return (
              <Card 
                key={tierKey} 
                className={`relative ${getTierBg(tierKey)} ${isPopular ? 'ring-2 ring-blue-500' : ''}`}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-blue-600 text-white">Most Popular</Badge>
                  </div>
                )}
                <CardHeader className="text-center pb-2">
                  <div className="mx-auto mb-2">
                    {getTierIcon(tierKey)}
                  </div>
                  <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>{tier.name}</CardTitle>
                  <div className="mt-2">
                    <span className="text-3xl font-bold text-slate-900">
                      {tier.price_inr === 0 ? 'Free' : `₹${tier.price_inr}`}
                    </span>
                    {tier.price_inr > 0 && (
                      <span className="text-slate-500">/month</span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Monthly FP */}
                  <div className="text-center p-3 bg-white/50 rounded-lg">
                    <p className="text-sm text-slate-500">Monthly FP</p>
                    <p className="text-2xl font-bold text-amber-600" style={{ fontFamily: 'JetBrains Mono' }}>
                      {tier.monthly_fp.toLocaleString()}
                    </p>
                  </div>

                  {/* Features */}
                  <ul className="space-y-2">
                    {tier.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm">
                        <Check className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                        <span className="text-slate-700">{feature}</span>
                      </li>
                    ))}
                    <li className="flex items-start gap-2 text-sm">
                      <Check className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                      <span className="text-slate-700">
                        {tier.max_active_positions} max positions
                      </span>
                    </li>
                    <li className="flex items-start gap-2 text-sm">
                      <Check className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                      <span className="text-slate-700">
                        {tier.api_calls_per_day.toLocaleString()} API calls/day
                      </span>
                    </li>
                  </ul>

                  {/* Subscribe Button */}
                  <Button
                    className={`w-full ${
                      tierKey === 'pro' ? 'bg-blue-600 hover:bg-blue-700' :
                      tierKey === 'enterprise' ? 'bg-purple-600 hover:bg-purple-700' :
                      'bg-slate-900 hover:bg-slate-800'
                    }`}
                    onClick={() => handleSubscribe(tierKey)}
                    disabled={subscribing || isCurrentTier}
                    data-testid={`subscribe-${tierKey}`}
                  >
                    {isCurrentTier ? 'Current Plan' : subscribing ? 'Processing...' : 
                     tier.price_inr === 0 ? 'Get Started' : 'Subscribe'}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* FAQ / Info */}
        <Card className="border-slate-200 max-w-3xl mx-auto">
          <CardHeader>
            <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Frequently Asked Questions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="font-medium text-slate-900">What are FP (Forecast Points)?</p>
              <p className="text-sm text-slate-600 mt-1">
                FP is our platform currency used for making predictions. Higher tier subscribers receive more monthly FP allocation.
              </p>
            </div>
            <div>
              <p className="font-medium text-slate-900">Can I change my plan anytime?</p>
              <p className="text-sm text-slate-600 mt-1">
                Yes! You can upgrade or downgrade at any time. Changes take effect immediately.
              </p>
            </div>
            <div>
              <p className="font-medium text-slate-900">What payment methods do you accept?</p>
              <p className="text-sm text-slate-600 mt-1">
                We accept all major credit/debit cards, UPI, and net banking through our secure payment gateway.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
