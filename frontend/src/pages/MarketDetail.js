import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Slider } from '../components/ui/slider';
import { 
  ArrowLeft, 
  Clock, 
  Users, 
  TrendingUp, 
  TrendingDown,
  Info,
  RefreshCw,
  CheckCircle,
  XCircle
} from 'lucide-react';
import Layout from '../components/Layout';
import ProbabilityChart from '../components/ProbabilityChart';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function MarketDetail() {
  const { marketId } = useParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [market, setMarket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedOutcome, setSelectedOutcome] = useState(0);
  const [shares, setShares] = useState(10);
  const [tradeType, setTradeType] = useState('buy');
  const [quote, setQuote] = useState(null);
  const [trading, setTrading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const wsRef = useRef(null);

  const fetchMarket = useCallback(async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/markets/${marketId}`, {
        withCredentials: true
      });
      setMarket(response.data);
    } catch (error) {
      console.error('Error fetching market:', error);
      navigate('/markets');
    } finally {
      setLoading(false);
    }
  }, [marketId, navigate]);

  const fetchQuote = useCallback(async () => {
    if (!market || shares <= 0) return;
    
    try {
      const actualShares = tradeType === 'buy' ? shares : -shares;
      const response = await axios.get(
        `${BACKEND_URL}/api/trade/quote?market_id=${marketId}&outcome_index=${selectedOutcome}&shares=${actualShares}`,
        { withCredentials: true }
      );
      setQuote(response.data);
    } catch (error) {
      console.error('Error fetching quote:', error);
    }
  }, [marketId, selectedOutcome, shares, tradeType, market]);

  useEffect(() => {
    fetchMarket();
  }, [fetchMarket]);

  useEffect(() => {
    const debounce = setTimeout(fetchQuote, 300);
    return () => clearTimeout(debounce);
  }, [fetchQuote]);

  // WebSocket connection for real-time updates
  useEffect(() => {
    const wsUrl = BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://') + '/ws';
    wsRef.current = new WebSocket(wsUrl);
    
    wsRef.current.onopen = () => {
      wsRef.current.send(JSON.stringify({ type: 'subscribe', market_id: marketId }));
    };
    
    wsRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'price_update' && data.market_id === marketId) {
        setMarket(prev => ({
          ...prev,
          probabilities: data.probabilities,
          total_volume: data.total_volume
        }));
      }
    };
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [marketId]);

  const handleTrade = async () => {
    setError('');
    setSuccess('');
    setTrading(true);

    try {
      const actualShares = tradeType === 'buy' ? shares : -shares;
      await axios.post(
        `${BACKEND_URL}/api/trade`,
        {
          market_id: marketId,
          outcome_index: selectedOutcome,
          shares: actualShares,
          max_cost: quote ? Math.abs(quote.cost) * 1.05 : null // 5% slippage protection
        },
        { withCredentials: true }
      );
      
      setSuccess(`Successfully ${tradeType === 'buy' ? 'bought' : 'sold'} ${shares} ${market.outcomes[selectedOutcome]} shares!`);
      fetchMarket();
      refreshUser();
      fetchQuote();
    } catch (error) {
      setError(error.response?.data?.detail || 'Trade failed. Please try again.');
    } finally {
      setTrading(false);
    }
  };

  if (loading || !market) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <RefreshCw className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      </Layout>
    );
  }

  const isResolved = market.status === 'resolved';

  return (
    <Layout>
      <div className="space-y-6" data-testid="market-detail-page">
        {/* Header */}
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="mt-1"
            data-testid="back-button"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className="text-xs">
                {market.category}
              </Badge>
              <Badge 
                className={`text-xs ${
                  market.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                  market.status === 'resolved' ? 'bg-blue-100 text-blue-700' :
                  'bg-slate-100 text-slate-700'
                }`}
              >
                {market.status.charAt(0).toUpperCase() + market.status.slice(1)}
              </Badge>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }} data-testid="market-title">
              {market.title}
            </h1>
            <p className="text-slate-600 mt-2">{market.description}</p>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column - Chart & Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Probability Display */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Current Probabilities</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-6">
                  {market.outcomes.map((outcome, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-lg border-2 transition-all cursor-pointer ${
                        selectedOutcome === idx 
                          ? idx === 0 ? 'border-emerald-500 bg-emerald-50' : 'border-rose-500 bg-rose-50'
                          : 'border-slate-200 hover:border-slate-300'
                      } ${isResolved && market.resolved_outcome === idx ? 'ring-2 ring-blue-500' : ''}`}
                      onClick={() => !isResolved && setSelectedOutcome(idx)}
                      data-testid={`outcome-${idx}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-slate-900">{outcome}</span>
                        {isResolved && market.resolved_outcome === idx && (
                          <CheckCircle className="w-5 h-5 text-blue-600" />
                        )}
                        {isResolved && market.resolved_outcome !== idx && (
                          <XCircle className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <p className={`text-3xl font-bold ${idx === 0 ? 'text-emerald-600' : 'text-rose-600'}`} style={{ fontFamily: 'JetBrains Mono' }}>
                        {(market.probabilities[idx] * 100).toFixed(1)}%
                      </p>
                      <div className="probability-bar mt-2">
                        <div 
                          className={`probability-fill ${idx === 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                          style={{ width: `${market.probabilities[idx] * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Price History Chart */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Price History</CardTitle>
              </CardHeader>
              <CardContent>
                <ProbabilityChart 
                  priceHistory={market.price_history || []} 
                  outcomes={market.outcomes}
                />
              </CardContent>
            </Card>

            {/* Market Info */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Market Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-slate-500">Total Volume</p>
                    <p className="text-lg font-semibold text-slate-900">
                      {market.total_volume?.toLocaleString() || 0} pts
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Resolution Date</p>
                    <p className="text-lg font-semibold text-slate-900">
                      {new Date(market.resolution_date).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Resolution Source</p>
                    <p className="text-lg font-semibold text-slate-900 truncate">
                      {market.resolution_source}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Created</p>
                    <p className="text-lg font-semibold text-slate-900">
                      {new Date(market.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recent Trades */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                {market.recent_trades?.length > 0 ? (
                  <div className="space-y-2">
                    {market.recent_trades.slice(0, 10).map((trade, idx) => (
                      <div key={idx} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                        <div className="flex items-center gap-2">
                          {trade.shares > 0 ? (
                            <TrendingUp className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <TrendingDown className="w-4 h-4 text-rose-600" />
                          )}
                          <span className="text-sm text-slate-700">
                            {trade.shares > 0 ? 'Bought' : 'Sold'} {Math.abs(trade.shares).toFixed(2)} {trade.outcome_name}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">
                          {new Date(trade.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-slate-500 py-4">No trades yet</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Trading Panel */}
          <div className="space-y-6">
            {!isResolved ? (
              <Card className="border-slate-200 sticky top-24">
                <CardHeader>
                  <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Trade</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Trade Type Tabs */}
                  <Tabs value={tradeType} onValueChange={setTradeType}>
                    <TabsList className="w-full">
                      <TabsTrigger value="buy" className="flex-1" data-testid="buy-tab">Buy</TabsTrigger>
                      <TabsTrigger value="sell" className="flex-1" data-testid="sell-tab">Sell</TabsTrigger>
                    </TabsList>
                  </Tabs>

                  {/* Outcome Selection */}
                  <div className="space-y-2">
                    <Label>Outcome</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {market.outcomes.map((outcome, idx) => (
                        <Button
                          key={idx}
                          variant={selectedOutcome === idx ? 'default' : 'outline'}
                          className={selectedOutcome === idx 
                            ? idx === 0 ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                            : ''
                          }
                          onClick={() => setSelectedOutcome(idx)}
                          data-testid={`select-outcome-${idx}`}
                        >
                          {outcome}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Shares Input */}
                  <div className="space-y-2">
                    <Label>Shares</Label>
                    <Input
                      type="number"
                      value={shares}
                      onChange={(e) => setShares(Math.max(1, parseInt(e.target.value) || 0))}
                      min={1}
                      className="text-lg font-semibold"
                      data-testid="shares-input"
                    />
                    <Slider
                      value={[shares]}
                      onValueChange={(v) => setShares(v[0])}
                      max={100}
                      min={1}
                      step={1}
                      className="mt-2"
                    />
                  </div>

                  {/* Quote Display */}
                  {quote && (
                    <div className="p-4 bg-slate-50 rounded-lg space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Current Price</span>
                        <span className="font-medium">{(quote.current_price * 100).toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">New Price</span>
                        <span className="font-medium">{(quote.new_price * 100).toFixed(1)}%</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">Price Impact</span>
                        <span className={`font-medium ${quote.price_impact >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {quote.price_impact >= 0 ? '+' : ''}{(quote.price_impact * 100).toFixed(2)}%
                        </span>
                      </div>
                      <div className="border-t border-slate-200 pt-2 mt-2">
                        <div className="flex justify-between">
                          <span className="font-medium text-slate-700">
                            {tradeType === 'buy' ? 'Total Cost' : 'You Receive'}
                          </span>
                          <span className="text-lg font-bold text-slate-900" data-testid="trade-cost">
                            {Math.abs(quote.cost).toFixed(2)} pts
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Balance Info */}
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Your Balance</span>
                    <span className="font-medium text-slate-900">{user?.wallet_balance?.toLocaleString() || 0} pts</span>
                  </div>

                  {/* Error/Success Messages */}
                  {error && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm" data-testid="trade-error">
                      {error}
                    </div>
                  )}
                  {success && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-sm" data-testid="trade-success">
                      {success}
                    </div>
                  )}

                  {/* Trade Button */}
                  <Button
                    className={`w-full text-lg py-6 ${
                      selectedOutcome === 0 
                        ? 'trade-button-yes' 
                        : 'trade-button-no'
                    }`}
                    onClick={handleTrade}
                    disabled={trading || !quote || (tradeType === 'buy' && quote.cost > (user?.wallet_balance || 0))}
                    data-testid="execute-trade-button"
                  >
                    {trading ? (
                      <RefreshCw className="w-5 h-5 animate-spin" />
                    ) : (
                      `${tradeType === 'buy' ? 'Buy' : 'Sell'} ${market.outcomes[selectedOutcome]}`
                    )}
                  </Button>

                  {/* Info */}
                  <div className="flex items-start gap-2 text-xs text-slate-500">
                    <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <p>
                      Prices are determined by the LMSR algorithm. Larger trades have higher price impact.
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-blue-200 bg-blue-50">
                <CardContent className="p-6 text-center">
                  <CheckCircle className="w-12 h-12 text-blue-600 mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-blue-900 mb-2" style={{ fontFamily: 'Cabinet Grotesk' }}>
                    Market Resolved
                  </h3>
                  <p className="text-blue-700">
                    Winning outcome: <strong>{market.outcomes[market.resolved_outcome]}</strong>
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
