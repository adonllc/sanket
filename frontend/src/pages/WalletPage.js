import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Badge } from '../components/ui/badge';
import { 
  Wallet, 
  Plus, 
  ArrowUpRight, 
  ArrowDownRight,
  RefreshCw,
  Coins
} from 'lucide-react';
import Layout from '../components/Layout';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function WalletPage() {
  const { user, refreshUser } = useAuth();
  const [wallet, setWallet] = useState({ balance: 0, transactions: [] });
  const [loading, setLoading] = useState(true);
  const [depositAmount, setDepositAmount] = useState(1000);
  const [depositing, setDepositing] = useState(false);

  const fetchWallet = useCallback(async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/wallet`, { withCredentials: true });
      setWallet(response.data);
    } catch (error) {
      console.error('Error fetching wallet:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWallet();
  }, [fetchWallet]);

  const handleDeposit = async () => {
    setDepositing(true);
    try {
      await axios.post(`${BACKEND_URL}/api/wallet/deposit?amount=${depositAmount}`, {}, { withCredentials: true });
      fetchWallet();
      refreshUser();
    } catch (error) {
      console.error('Deposit error:', error);
    } finally {
      setDepositing(false);
    }
  };

  const getTransactionIcon = (type) => {
    switch (type) {
      case 'deposit':
        return <Plus className="w-4 h-4 text-emerald-600" />;
      case 'trade':
        return <ArrowUpRight className="w-4 h-4 text-blue-600" />;
      case 'resolution':
        return <Coins className="w-4 h-4 text-amber-600" />;
      default:
        return <ArrowDownRight className="w-4 h-4 text-slate-600" />;
    }
  };

  const getTransactionColor = (amount) => {
    return amount >= 0 ? 'text-emerald-600' : 'text-rose-600';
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
      <div className="space-y-6" data-testid="wallet-page">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }}>
            Points Wallet
          </h1>
          <p className="text-slate-600 mt-1">
            Manage your points and view transaction history
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Balance Card */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="border-slate-200 bg-gradient-to-br from-slate-900 to-slate-800 text-white">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <Wallet className="w-8 h-8 text-slate-400" />
                  <Badge className="bg-amber-500 text-amber-900">Points</Badge>
                </div>
                <p className="text-sm text-slate-400 mb-1">Available Balance</p>
                <p className="text-4xl font-bold tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }} data-testid="wallet-balance-display">
                  {wallet.balance?.toLocaleString() || 0}
                </p>
                <p className="text-sm text-slate-400 mt-1">pts</p>
              </CardContent>
            </Card>

            {/* Add Points */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  Add Points
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-slate-500">
                  This is a demo feature. In production, points would be earned through various activities.
                </p>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    {[500, 1000, 5000].map((amount) => (
                      <Button
                        key={amount}
                        variant={depositAmount === amount ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setDepositAmount(amount)}
                        className={depositAmount === amount ? 'bg-slate-900' : ''}
                      >
                        {amount}
                      </Button>
                    ))}
                  </div>
                  <Input
                    type="number"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(Math.max(1, Math.min(10000, parseInt(e.target.value) || 0)))}
                    min={1}
                    max={10000}
                    data-testid="deposit-amount-input"
                  />
                </div>
                <Button
                  className="w-full bg-emerald-600 hover:bg-emerald-700"
                  onClick={handleDeposit}
                  disabled={depositing}
                  data-testid="deposit-button"
                >
                  {depositing ? (
                    <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Plus className="w-4 h-4 mr-2" />
                  )}
                  Add {depositAmount} Points
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Transaction History */}
          <div className="lg:col-span-2">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>
                  Transaction History
                </CardTitle>
              </CardHeader>
              <CardContent>
                {wallet.transactions?.length > 0 ? (
                  <div className="space-y-3">
                    {wallet.transactions.map((txn, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-4 bg-slate-50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center border border-slate-200">
                            {getTransactionIcon(txn.transaction_type)}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900">
                              {txn.description}
                            </p>
                            <p className="text-sm text-slate-500">
                              {new Date(txn.timestamp).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-semibold ${getTransactionColor(txn.amount)}`} style={{ fontFamily: 'JetBrains Mono' }}>
                            {txn.amount >= 0 ? '+' : ''}{txn.amount.toFixed(2)} pts
                          </p>
                          <Badge variant="outline" className="text-xs capitalize">
                            {txn.transaction_type}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-slate-500 py-8">No transactions yet</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
