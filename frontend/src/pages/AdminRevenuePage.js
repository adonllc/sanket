import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { 
  TrendingUp, 
  Users, 
  DollarSign,
  BarChart3,
  Crown,
  Gift,
  Megaphone,
  Target,
  RefreshCw
} from 'lucide-react';
import Layout from '../components/Layout';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function AdminRevenuePage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [b2bPreview, setB2bPreview] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [dashboardRes, b2bRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/admin/revenue/dashboard`, { withCredentials: true }),
        axios.get(`${BACKEND_URL}/api/admin/revenue/b2b-data-preview`, { withCredentials: true })
      ]);
      setDashboard(dashboardRes.data);
      setB2bPreview(b2bRes.data);
    } catch (error) {
      console.error('Error fetching revenue data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (user?.role !== 'admin') {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <p className="text-slate-500">Admin access required</p>
        </div>
      </Layout>
    );
  }

  if (loading || !dashboard) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <RefreshCw className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      </Layout>
    );
  }

  const revenueTypes = {
    subscription: { icon: Crown, color: 'text-blue-600', bg: 'bg-blue-100' },
    voucher_margin: { icon: Gift, color: 'text-amber-600', bg: 'bg-amber-100' },
    sponsored_market: { icon: Megaphone, color: 'text-purple-600', bg: 'bg-purple-100' }
  };

  return (
    <Layout>
      <div className="space-y-6" data-testid="admin-revenue-page">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }}>
            Revenue Dashboard
          </h1>
          <p className="text-slate-600 mt-1">
            Track platform monetization and growth metrics
          </p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 font-medium">Total Revenue (30d)</p>
                  <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                    ₹{dashboard.total_revenue_inr?.toLocaleString() || 0}
                  </p>
                </div>
                <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-6 h-6 text-emerald-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 font-medium">MRR</p>
                  <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                    ₹{dashboard.mrr_inr?.toLocaleString() || 0}
                  </p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 font-medium">Total Users</p>
                  <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                    {dashboard.users?.total?.toLocaleString() || 0}
                  </p>
                </div>
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                  <Users className="w-6 h-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 font-medium">Conversion Rate</p>
                  <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                    {dashboard.users?.conversion_rate || 0}%
                  </p>
                </div>
                <div className="w-12 h-12 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Target className="w-6 h-6 text-amber-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ₹1Cr MRR Goal Progress */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Path to ₹1Cr MRR</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm text-slate-600">Current MRR</span>
                  <span className="text-sm font-medium">
                    ₹{dashboard.mrr_inr?.toLocaleString()} / ₹1,00,00,000
                  </span>
                </div>
                <Progress value={dashboard.health_indicators?.current_progress_percent || 0} className="h-3" />
                <p className="text-xs text-slate-500 mt-1">
                  {dashboard.health_indicators?.current_progress_percent?.toFixed(4)}% of goal
                </p>
              </div>
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm text-slate-600">MAU for B2B Unlock</span>
                  <span className="text-sm font-medium">
                    {dashboard.users?.total?.toLocaleString()} / 50,000
                  </span>
                </div>
                <Progress value={(dashboard.users?.total / 50000) * 100} className="h-3" />
                <p className="text-xs text-slate-500 mt-1">
                  B2B data licensing unlocks at 50K MAU for statistically meaningful crowd data
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Revenue by Type */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Revenue Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {Object.entries(dashboard.revenue_by_type || {}).map(([type, data]) => {
                  const config = revenueTypes[type] || { icon: BarChart3, color: 'text-slate-600', bg: 'bg-slate-100' };
                  const Icon = config.icon;
                  const percentage = dashboard.revenue_mix_percent?.[type] || 0;
                  
                  return (
                    <div key={type} className="flex items-center gap-4">
                      <div className={`w-10 h-10 ${config.bg} rounded-lg flex items-center justify-center`}>
                        <Icon className={`w-5 h-5 ${config.color}`} />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between mb-1">
                          <span className="text-sm font-medium text-slate-900 capitalize">
                            {type.replace('_', ' ')}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            ₹{data.total?.toLocaleString()}
                          </span>
                        </div>
                        <Progress value={percentage} className="h-2" />
                        <p className="text-xs text-slate-500 mt-1">
                          {percentage}% • {data.count} transactions
                        </p>
                      </div>
                    </div>
                  );
                })}
                {Object.keys(dashboard.revenue_by_type || {}).length === 0 && (
                  <p className="text-center text-slate-500 py-4">No revenue recorded yet</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Subscription Breakdown */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Subscription Tiers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-4 bg-slate-50 rounded-lg">
                    <p className="text-2xl font-bold text-slate-900">
                      {dashboard.users?.free || 0}
                    </p>
                    <p className="text-sm text-slate-500">Free</p>
                  </div>
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <p className="text-2xl font-bold text-blue-600">
                      {dashboard.users?.pro || 0}
                    </p>
                    <p className="text-sm text-slate-500">Pro</p>
                  </div>
                  <div className="p-4 bg-purple-50 rounded-lg">
                    <p className="text-2xl font-bold text-purple-600">
                      {dashboard.users?.enterprise || 0}
                    </p>
                    <p className="text-sm text-slate-500">Enterprise</p>
                  </div>
                </div>
                
                <div className="pt-4 border-t border-slate-200">
                  <p className="text-sm text-slate-500 mb-2">Target Revenue Mix</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Subscriptions</span>
                      <span className="font-medium">40% target</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">B2B Data</span>
                      <span className="font-medium">20% target</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Voucher Margin</span>
                      <span className="font-medium">15% target</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Sponsored Markets</span>
                      <span className="font-medium">15% target</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Other</span>
                      <span className="font-medium">10% target</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* B2B Data Preview */}
        {b2bPreview && (
          <Card className="border-slate-200">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>B2B Data Intelligence (Preview)</CardTitle>
                <Badge className="bg-amber-100 text-amber-800">
                  Unlocks at 50K MAU
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-slate-600 mb-4">{b2bPreview.description}</p>
              
              <div className="grid md:grid-cols-3 gap-4 mb-6">
                <div className="p-4 bg-slate-50 rounded-lg">
                  <p className="text-sm text-slate-500">Active Markets</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {b2bPreview.sample_data?.active_markets || 0}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 rounded-lg">
                  <p className="text-sm text-slate-500">Total Forecasters</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {b2bPreview.metrics?.total_forecasters || 0}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 rounded-lg">
                  <p className="text-sm text-slate-500">Total Predictions</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {b2bPreview.metrics?.total_predictions || 0}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4">
                <p className="text-sm font-medium text-slate-900 mb-3">B2B Pricing Tiers</p>
                <div className="grid md:grid-cols-3 gap-4">
                  {Object.entries(b2bPreview.pricing_tiers || {}).map(([tier, pricing]) => (
                    <div key={tier} className="p-4 border border-slate-200 rounded-lg">
                      <p className="font-semibold text-slate-900 capitalize">{tier}</p>
                      <p className="text-2xl font-bold text-slate-900 my-2">
                        ₹{pricing.price_inr_monthly?.toLocaleString()}/mo
                      </p>
                      <ul className="text-sm text-slate-600 space-y-1">
                        <li>{pricing.api_calls?.toLocaleString() || pricing.api_calls} API calls</li>
                        <li>{pricing.categories} categories</li>
                        {pricing.custom_feeds && <li>Custom data feeds</li>}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
