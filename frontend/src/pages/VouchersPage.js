import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { 
  Gift, 
  ShoppingBag, 
  Utensils, 
  Plane,
  Film,
  RefreshCw,
  Check,
  Copy,
  Ticket
} from 'lucide-react';
import Layout from '../components/Layout';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const categoryIcons = {
  shopping: ShoppingBag,
  food: Utensils,
  travel: Plane,
  entertainment: Film
};

export default function VouchersPage() {
  const { user, refreshUser } = useAuth();
  const [vouchers, setVouchers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [redemptions, setRedemptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState(null);
  const [showSuccess, setShowSuccess] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [vouchersRes, redemptionsRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/vouchers`, { withCredentials: true }),
        axios.get(`${BACKEND_URL}/api/vouchers/my-redemptions`, { withCredentials: true })
      ]);
      setVouchers(vouchersRes.data.vouchers || []);
      setCategories(vouchersRes.data.categories || []);
      setRedemptions(redemptionsRes.data.redemptions || []);
    } catch (error) {
      console.error('Error fetching vouchers:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRedeem = async (voucherId) => {
    setRedeeming(voucherId);
    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/vouchers/redeem`,
        { voucher_id: voucherId },
        { withCredentials: true }
      );
      setShowSuccess(response.data);
      fetchData();
      refreshUser();
    } catch (error) {
      alert(error.response?.data?.detail || 'Redemption failed');
    } finally {
      setRedeeming(null);
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const filteredVouchers = selectedCategory === 'all' 
    ? vouchers 
    : vouchers.filter(v => v.category === selectedCategory);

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
      <div className="space-y-6" data-testid="vouchers-page">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }}>
              Redeem Vouchers
            </h1>
            <p className="text-slate-600 mt-1">
              Convert your FP into gift cards and vouchers from top brands
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-slate-500">Your Balance</p>
            <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'JetBrains Mono' }}>
              <span className="points-coin">P</span>
              {user?.wallet_balance?.toLocaleString() || 0}
            </p>
          </div>
        </div>

        <Tabs defaultValue="browse">
          <TabsList>
            <TabsTrigger value="browse" data-testid="browse-vouchers-tab">
              <Gift className="w-4 h-4 mr-2" />
              Browse Vouchers
            </TabsTrigger>
            <TabsTrigger value="my-vouchers" data-testid="my-vouchers-tab">
              <Ticket className="w-4 h-4 mr-2" />
              My Vouchers ({redemptions.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="browse" className="space-y-4">
            {/* Category Filter */}
            <div className="flex flex-wrap gap-2">
              <Button
                variant={selectedCategory === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory('all')}
                className={selectedCategory === 'all' ? 'bg-slate-900' : ''}
              >
                All
              </Button>
              {categories.map((cat) => {
                const Icon = categoryIcons[cat] || Gift;
                return (
                  <Button
                    key={cat}
                    variant={selectedCategory === cat ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCategory(cat)}
                    className={selectedCategory === cat ? 'bg-slate-900' : ''}
                  >
                    <Icon className="w-4 h-4 mr-1" />
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </Button>
                );
              })}
            </div>

            {/* Vouchers Grid */}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVouchers.map((voucher) => {
                const Icon = categoryIcons[voucher.category] || Gift;
                const canAfford = (user?.wallet_balance || 0) >= voucher.fp_cost;
                
                return (
                  <Card key={voucher.voucher_id} className="border-slate-200">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center">
                            <Icon className="w-6 h-6 text-slate-600" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{voucher.partner_name}</p>
                            <Badge variant="outline" className="text-xs capitalize">
                              {voucher.voucher_type.replace('_', ' ')}
                            </Badge>
                          </div>
                        </div>
                        <Badge className="bg-amber-100 text-amber-800">
                          ₹{voucher.value_inr}
                        </Badge>
                      </div>
                      
                      <p className="text-sm text-slate-600 mb-3">{voucher.description}</p>
                      
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <p className="text-xs text-slate-500">Cost</p>
                          <p className="text-lg font-bold text-slate-900" style={{ fontFamily: 'JetBrains Mono' }}>
                            {voucher.fp_cost.toLocaleString()} FP
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500">Available</p>
                          <p className="text-sm font-medium text-slate-700">{voucher.stock} left</p>
                        </div>
                      </div>
                      
                      <Button
                        className="w-full bg-slate-900 hover:bg-slate-800"
                        onClick={() => handleRedeem(voucher.voucher_id)}
                        disabled={!canAfford || redeeming === voucher.voucher_id}
                        data-testid={`redeem-${voucher.voucher_id}`}
                      >
                        {redeeming === voucher.voucher_id ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : !canAfford ? (
                          'Insufficient FP'
                        ) : (
                          'Redeem Now'
                        )}
                      </Button>
                      
                      <p className="text-xs text-slate-400 mt-2 text-center">{voucher.terms}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="my-vouchers">
            {redemptions.length > 0 ? (
              <div className="space-y-4">
                {redemptions.map((redemption) => (
                  <Card key={redemption.redemption_id} className="border-slate-200">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
                            <Gift className="w-6 h-6 text-emerald-600" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{redemption.partner_name}</p>
                            <p className="text-sm text-slate-500">₹{redemption.value_inr} voucher</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center gap-2">
                            <code className="px-3 py-1 bg-slate-100 rounded text-sm font-mono">
                              {redemption.voucher_code}
                            </code>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyCode(redemption.voucher_code)}
                            >
                              {copiedCode === redemption.voucher_code ? (
                                <Check className="w-4 h-4 text-emerald-600" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </Button>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {new Date(redemption.redeemed_at).toLocaleDateString()}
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
                  <Ticket className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500">No vouchers redeemed yet</p>
                  <p className="text-sm text-slate-400 mt-1">
                    Browse available vouchers and redeem with your FP
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* Success Dialog */}
        <Dialog open={!!showSuccess} onOpenChange={() => setShowSuccess(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Check className="w-5 h-5 text-emerald-600" />
                Voucher Redeemed!
              </DialogTitle>
              <DialogDescription>
                Your {showSuccess?.partner_name} voucher has been issued.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <div className="p-4 bg-slate-50 rounded-lg text-center">
                <p className="text-sm text-slate-500 mb-2">Your Voucher Code</p>
                <code className="text-2xl font-bold font-mono">{showSuccess?.voucher_code}</code>
              </div>
              <p className="text-sm text-slate-500 mt-4 text-center">
                This code has been saved to "My Vouchers" for later use.
              </p>
            </div>
            <DialogFooter>
              <Button onClick={() => setShowSuccess(null)}>Done</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
