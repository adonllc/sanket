import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
  TrendingUp, 
  Wallet, 
  Target, 
  Trophy, 
  ArrowUpRight, 
  ArrowDownRight,
  Clock,
  Users,
  BarChart3,
  Plus,
  RefreshCw
} from 'lucide-react';
import Layout from '../components/Layout';
import MarketCard from '../components/MarketCard';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const [markets, setMarkets] = useState([]);
  const [portfolio, setPortfolio] = useState({ positions: [] });
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [categories, setCategories] = useState([]);

  const fetchData = useCallback(async () => {
    try {
      const [marketsRes, portfolioRes, categoriesRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/markets`, { withCredentials: true }),
        axios.get(`${BACKEND_URL}/api/portfolio`, { withCredentials: true }).catch(() => ({ data: { positions: [] } })),
        axios.get(`${BACKEND_URL}/api/markets/categories/list`, { withCredentials: true })
      ]);
      setMarkets(marketsRes.data.markets || []);
      setPortfolio(portfolioRes.data);
      setCategories(categoriesRes.data.categories || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    refreshUser();
  }, [fetchData, refreshUser]);

  const filteredMarkets = selectedCategory === 'all' 
    ? markets 
    : markets.filter(m => m.category === selectedCategory);

  const activePositions = portfolio.positions?.filter(p => p.market_status === 'active') || [];
  const totalPnL = portfolio.positions?.reduce((sum, p) => sum + (p.pnl || 0), 0) || 0;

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
      <div className="space-y-6" data-testid="dashboard-main">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 font-medium">Wallet Balance</p>
                  <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }} data-testid="wallet-balance">
                    <span className="points-coin">P</span>
                    {user?.wallet_balance?.toLocaleString() || '0'}
                  </p>
                </div>
                <div className="w-12 h-12 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Wallet className="w-6 h-6 text-amber-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 font-medium">Active Positions</p>
                  <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }} data-testid="active-positions">
                    {activePositions.length}
                  </p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Target className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 font-medium">Total P&L</p>
                  <p className={`text-2xl font-bold ${totalPnL >= 0 ? 'text-emerald-600' : 'text-rose-600'}`} style={{ fontFamily: 'Cabinet Grotesk' }} data-testid="total-pnl">
                    {totalPnL >= 0 ? '+' : ''}{totalPnL.toFixed(2)} pts
                  </p>
                </div>
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${totalPnL >= 0 ? 'bg-emerald-100' : 'bg-rose-100'}`}>
                  {totalPnL >= 0 ? (
                    <ArrowUpRight className="w-6 h-6 text-emerald-600" />
                  ) : (
                    <ArrowDownRight className="w-6 h-6 text-rose-600" />
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 font-medium">Accuracy</p>
                  <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }} data-testid="accuracy-stat">
                    {user?.accuracy_stats?.accuracy?.toFixed(1) || '0'}%
                  </p>
                </div>
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                  <Trophy className="w-6 h-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Markets Section */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-xl" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  Active Markets
                </CardTitle>
                <Link to="/markets">
                  <Button variant="outline" size="sm" data-testid="view-all-markets-btn">
                    View All
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {/* Category Filter */}
                <div className="flex flex-wrap gap-2 mb-6">
                  <Button
                    variant={selectedCategory === 'all' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCategory('all')}
                    className={selectedCategory === 'all' ? 'bg-slate-900' : ''}
                  >
                    All
                  </Button>
                  {categories.map((cat) => (
                    <Button
                      key={cat}
                      variant={selectedCategory === cat ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setSelectedCategory(cat)}
                      className={selectedCategory === cat ? 'bg-slate-900' : ''}
                    >
                      {cat}
                    </Button>
                  ))}
                </div>

                {/* Markets List */}
                <div className="space-y-4">
                  {filteredMarkets.slice(0, 5).map((market) => (
                    <MarketCard key={market.market_id} market={market} compact />
                  ))}
                  {filteredMarkets.length === 0 && (
                    <p className="text-center text-slate-500 py-8">No markets found in this category</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Quick Actions */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link to="/wallet" className="block">
                  <Button variant="outline" className="w-full justify-start" data-testid="add-points-btn">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Points
                  </Button>
                </Link>
                <Link to="/portfolio" className="block">
                  <Button variant="outline" className="w-full justify-start" data-testid="view-portfolio-btn">
                    <BarChart3 className="w-4 h-4 mr-2" />
                    View Portfolio
                  </Button>
                </Link>
                <Link to="/leaderboard" className="block">
                  <Button variant="outline" className="w-full justify-start" data-testid="view-leaderboard-btn">
                    <Trophy className="w-4 h-4 mr-2" />
                    Leaderboard
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Active Positions Preview */}
            <Card className="border-slate-200">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  Your Positions
                </CardTitle>
                <Link to="/portfolio">
                  <Button variant="ghost" size="sm">View All</Button>
                </Link>
              </CardHeader>
              <CardContent>
                {activePositions.length > 0 ? (
                  <div className="space-y-3">
                    {activePositions.slice(0, 3).map((position, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {position.market_title?.slice(0, 30)}...
                          </p>
                          <p className="text-xs text-slate-500">
                            {position.shares.toFixed(2)} {position.outcome_name} shares
                          </p>
                        </div>
                        <div className={`text-sm font-medium ${position.pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {position.pnl >= 0 ? '+' : ''}{position.pnl.toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-slate-500 py-4">No active positions</p>
                )}
              </CardContent>
            </Card>

            {/* KYC Status */}
            {user?.kyc_status !== 'verified' && (
              <Card className="border-amber-200 bg-amber-50">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                      <Clock className="w-4 h-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="font-medium text-amber-900">Complete KYC</p>
                      <p className="text-sm text-amber-700 mb-2">Verify your identity to unlock all features</p>
                      <Link to="/settings">
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700" data-testid="complete-kyc-btn">
                          Complete Now
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
