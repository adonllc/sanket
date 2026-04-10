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
  TrendingDown, 
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import Layout from '../components/Layout';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function PortfolioPage() {
  const { user } = useAuth();
  const [portfolio, setPortfolio] = useState({ positions: [] });
  const [tradeHistory, setTradeHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [portfolioRes, historyRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/portfolio`, { withCredentials: true }),
        axios.get(`${BACKEND_URL}/api/portfolio/history`, { withCredentials: true })
      ]);
      setPortfolio(portfolioRes.data);
      setTradeHistory(historyRes.data.trades || []);
    } catch (error) {
      console.error('Error fetching portfolio:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const activePositions = portfolio.positions?.filter(p => p.market_status === 'active') || [];
  const resolvedPositions = portfolio.positions?.filter(p => p.market_status === 'resolved') || [];
  const totalValue = activePositions.reduce((sum, p) => sum + p.current_value, 0);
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
      <div className="space-y-6" data-testid="portfolio-page">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }}>
            Portfolio
          </h1>
          <p className="text-slate-600 mt-1">
            Track your positions and trading history
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border-slate-200">
            <CardContent className="p-6">
              <p className="text-sm text-slate-500 font-medium">Portfolio Value</p>
              <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                {totalValue.toFixed(2)} pts
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-200">
            <CardContent className="p-6">
              <p className="text-sm text-slate-500 font-medium">Total P&L</p>
              <p className={`text-2xl font-bold ${totalPnL >= 0 ? 'text-emerald-600' : 'text-rose-600'}`} style={{ fontFamily: 'Cabinet Grotesk' }}>
                {totalPnL >= 0 ? '+' : ''}{totalPnL.toFixed(2)} pts
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-200">
            <CardContent className="p-6">
              <p className="text-sm text-slate-500 font-medium">Active Positions</p>
              <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                {activePositions.length}
              </p>
            </CardContent>
          </Card>
          <Card className="border-slate-200">
            <CardContent className="p-6">
              <p className="text-sm text-slate-500 font-medium">Total Trades</p>
              <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                {tradeHistory.length}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Positions & History Tabs */}
        <Tabs defaultValue="active" className="space-y-4">
          <TabsList>
            <TabsTrigger value="active" data-testid="active-positions-tab">
              Active Positions ({activePositions.length})
            </TabsTrigger>
            <TabsTrigger value="resolved" data-testid="resolved-positions-tab">
              Resolved ({resolvedPositions.length})
            </TabsTrigger>
            <TabsTrigger value="history" data-testid="trade-history-tab">
              Trade History
            </TabsTrigger>
          </TabsList>

          {/* Active Positions */}
          <TabsContent value="active">
            {activePositions.length > 0 ? (
              <div className="space-y-4">
                {activePositions.map((position, idx) => (
                  <Card key={idx} className="border-slate-200">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <Link to={`/market/${position.market_id}`} className="group">
                            <h3 className="font-semibold text-slate-900 group-hover:text-blue-600 flex items-center gap-1" style={{ fontFamily: 'Cabinet Grotesk' }}>
                              {position.market_title}
                              <ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100" />
                            </h3>
                          </Link>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className={position.outcome_index === 0 ? 'text-emerald-700 border-emerald-200' : 'text-rose-700 border-rose-200'}>
                              {position.outcome_name}
                            </Badge>
                            <span className="text-sm text-slate-500">
                              {position.shares.toFixed(2)} shares @ {(position.avg_price * 100).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-slate-900">
                            {position.current_value.toFixed(2)} pts
                          </p>
                          <p className={`text-sm flex items-center justify-end gap-1 ${position.pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {position.pnl >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                            {position.pnl >= 0 ? '+' : ''}{position.pnl.toFixed(2)} ({position.pnl_percent.toFixed(1)}%)
                          </p>
                        </div>
                      </div>
                      {/* Current Price Bar */}
                      <div className="mt-3">
                        <div className="flex justify-between text-xs text-slate-500 mb-1">
                          <span>Current: {(position.current_price * 100).toFixed(1)}%</span>
                          <span>Cost: {position.total_cost.toFixed(2)} pts</span>
                        </div>
                        <div className="probability-bar">
                          <div 
                            className={`probability-fill ${position.outcome_index === 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                            style={{ width: `${position.current_price * 100}%` }}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="border-slate-200">
                <CardContent className="py-12 text-center">
                  <p className="text-slate-500 mb-4">No active positions</p>
                  <Link to="/markets">
                    <Button data-testid="explore-markets-btn">Explore Markets</Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Resolved Positions */}
          <TabsContent value="resolved">
            {resolvedPositions.length > 0 ? (
              <div className="space-y-4">
                {resolvedPositions.map((position, idx) => (
                  <Card key={idx} className="border-slate-200">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                            {position.market_title}
                          </h3>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline">
                              {position.outcome_name}
                            </Badge>
                            <Badge className="bg-blue-100 text-blue-700">
                              Resolved
                            </Badge>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`text-lg font-bold ${position.pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {position.pnl >= 0 ? '+' : ''}{position.pnl.toFixed(2)} pts
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="border-slate-200">
                <CardContent className="py-12 text-center">
                  <p className="text-slate-500">No resolved positions yet</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Trade History */}
          <TabsContent value="history">
            {tradeHistory.length > 0 ? (
              <Card className="border-slate-200">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50">
                          <th className="text-left p-4 text-sm font-medium text-slate-500">Time</th>
                          <th className="text-left p-4 text-sm font-medium text-slate-500">Market</th>
                          <th className="text-left p-4 text-sm font-medium text-slate-500">Type</th>
                          <th className="text-right p-4 text-sm font-medium text-slate-500">Shares</th>
                          <th className="text-right p-4 text-sm font-medium text-slate-500">Price</th>
                          <th className="text-right p-4 text-sm font-medium text-slate-500">Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tradeHistory.map((trade, idx) => (
                          <tr key={idx} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                            <td className="p-4 text-sm text-slate-600">
                              {new Date(trade.timestamp).toLocaleString()}
                            </td>
                            <td className="p-4">
                              <Link to={`/market/${trade.market_id}`} className="text-sm font-medium text-slate-900 hover:text-blue-600">
                                {trade.market_id.slice(0, 20)}...
                              </Link>
                            </td>
                            <td className="p-4">
                              <Badge className={trade.shares > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}>
                                {trade.shares > 0 ? 'Buy' : 'Sell'} {trade.outcome_name}
                              </Badge>
                            </td>
                            <td className="p-4 text-right text-sm font-mono">
                              {Math.abs(trade.shares).toFixed(2)}
                            </td>
                            <td className="p-4 text-right text-sm font-mono">
                              {(trade.price * 100).toFixed(1)}%
                            </td>
                            <td className={`p-4 text-right text-sm font-mono font-medium ${trade.cost > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                              {trade.cost > 0 ? '-' : '+'}{Math.abs(trade.cost).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-slate-200">
                <CardContent className="py-12 text-center">
                  <p className="text-slate-500">No trade history yet</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
