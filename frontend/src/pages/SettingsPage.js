import { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { 
  User, 
  Shield, 
  CheckCircle,
  Clock,
  XCircle,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import Layout from '../components/Layout';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
  "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Puducherry", "Chandigarh"
];

const RESTRICTED_STATES = ["Andhra Pradesh", "Telangana", "Tamil Nadu", "Karnataka", "Kerala", "Odisha", "Assam"];

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [kycForm, setKycForm] = useState({
    full_name: '',
    date_of_birth: '',
    pan_number: '',
    address: '',
    state: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleKycSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const response = await axios.post(`${BACKEND_URL}/api/kyc/submit`, kycForm, { withCredentials: true });
      if (response.data.status === 'verified') {
        setSuccess('KYC verification completed successfully!');
      } else {
        setError(response.data.reason || 'KYC verification failed');
      }
      refreshUser();
    } catch (error) {
      setError(error.response?.data?.detail || 'KYC submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const getKycStatusBadge = () => {
    switch (user?.kyc_status) {
      case 'verified':
        return (
          <Badge className="bg-emerald-100 text-emerald-700">
            <CheckCircle className="w-3 h-3 mr-1" />
            Verified
          </Badge>
        );
      case 'rejected':
        return (
          <Badge className="bg-rose-100 text-rose-700">
            <XCircle className="w-3 h-3 mr-1" />
            Rejected
          </Badge>
        );
      default:
        return (
          <Badge className="bg-amber-100 text-amber-700">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        );
    }
  };

  return (
    <Layout>
      <div className="space-y-6" data-testid="settings-page">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }}>
            Settings
          </h1>
          <p className="text-slate-600 mt-1">
            Manage your account and verification
          </p>
        </div>

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList>
            <TabsTrigger value="profile">
              <User className="w-4 h-4 mr-2" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="kyc">
              <Shield className="w-4 h-4 mr-2" />
              KYC Verification
            </TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Profile Information</CardTitle>
                <CardDescription>Your account details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-slate-500">Name</Label>
                    <p className="text-lg font-medium text-slate-900">{user?.name}</p>
                  </div>
                  <div>
                    <Label className="text-slate-500">Email</Label>
                    <p className="text-lg font-medium text-slate-900">{user?.email}</p>
                  </div>
                  <div>
                    <Label className="text-slate-500">Role</Label>
                    <Badge variant="outline" className="mt-1 capitalize">{user?.role}</Badge>
                  </div>
                  <div>
                    <Label className="text-slate-500">KYC Status</Label>
                    <div className="mt-1">{getKycStatusBadge()}</div>
                  </div>
                  <div>
                    <Label className="text-slate-500">Member Since</Label>
                    <p className="text-lg font-medium text-slate-900">
                      {new Date(user?.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <Label className="text-slate-500">User ID</Label>
                    <p className="text-sm font-mono text-slate-600">{user?.user_id}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Stats Card */}
            <Card className="border-slate-200 mt-4">
              <CardHeader>
                <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>Forecasting Stats</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-4 gap-4">
                  <div className="p-4 bg-slate-50 rounded-lg">
                    <p className="text-sm text-slate-500">Accuracy</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      {user?.accuracy_stats?.accuracy?.toFixed(1) || 0}%
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-lg">
                    <p className="text-sm text-slate-500">Total Predictions</p>
                    <p className="text-2xl font-bold text-slate-900">
                      {user?.accuracy_stats?.total_predictions || 0}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-lg">
                    <p className="text-sm text-slate-500">Correct</p>
                    <p className="text-2xl font-bold text-slate-900">
                      {user?.accuracy_stats?.correct_predictions || 0}
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-lg">
                    <p className="text-sm text-slate-500">Total P&L</p>
                    <p className={`text-2xl font-bold ${(user?.accuracy_stats?.total_pnl || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {(user?.accuracy_stats?.total_pnl || 0) >= 0 ? '+' : ''}{user?.accuracy_stats?.total_pnl?.toFixed(2) || 0}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* KYC Tab */}
          <TabsContent value="kyc">
            {user?.kyc_status === 'verified' ? (
              <Card className="border-emerald-200 bg-emerald-50">
                <CardContent className="p-6 text-center">
                  <CheckCircle className="w-16 h-16 text-emerald-600 mx-auto mb-4" />
                  <h3 className="text-xl font-bold text-emerald-900 mb-2" style={{ fontFamily: 'Cabinet Grotesk' }}>
                    KYC Verified
                  </h3>
                  <p className="text-emerald-700">
                    Your identity has been verified. You have full access to all features.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle style={{ fontFamily: 'Cabinet Grotesk' }}>KYC Verification</CardTitle>
                  <CardDescription>
                    Complete your KYC to verify your identity and unlock all features
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {/* Restriction Warning */}
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg mb-6">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
                      <div>
                        <p className="font-medium text-amber-900">State Restrictions</p>
                        <p className="text-sm text-amber-700 mt-1">
                          Due to regulatory requirements, our services are not available in: 
                          {RESTRICTED_STATES.join(', ')}.
                        </p>
                      </div>
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg mb-4" data-testid="kyc-error">
                      {error}
                    </div>
                  )}
                  {success && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg mb-4" data-testid="kyc-success">
                      {success}
                    </div>
                  )}

                  <form onSubmit={handleKycSubmit} className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="full_name">Full Name (as per PAN)</Label>
                        <Input
                          id="full_name"
                          value={kycForm.full_name}
                          onChange={(e) => setKycForm({ ...kycForm, full_name: e.target.value })}
                          required
                          data-testid="kyc-full-name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="date_of_birth">Date of Birth</Label>
                        <Input
                          id="date_of_birth"
                          type="date"
                          value={kycForm.date_of_birth}
                          onChange={(e) => setKycForm({ ...kycForm, date_of_birth: e.target.value })}
                          required
                          data-testid="kyc-dob"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="pan_number">PAN Number</Label>
                        <Input
                          id="pan_number"
                          value={kycForm.pan_number}
                          onChange={(e) => setKycForm({ ...kycForm, pan_number: e.target.value.toUpperCase() })}
                          placeholder="ABCDE1234F"
                          maxLength={10}
                          required
                          data-testid="kyc-pan"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="state">State</Label>
                        <Select
                          value={kycForm.state}
                          onValueChange={(value) => setKycForm({ ...kycForm, state: value })}
                        >
                          <SelectTrigger data-testid="kyc-state">
                            <SelectValue placeholder="Select state" />
                          </SelectTrigger>
                          <SelectContent>
                            {INDIAN_STATES.map((state) => (
                              <SelectItem key={state} value={state}>
                                {state}
                                {RESTRICTED_STATES.includes(state) && ' (Restricted)'}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="address">Address</Label>
                      <Input
                        id="address"
                        value={kycForm.address}
                        onChange={(e) => setKycForm({ ...kycForm, address: e.target.value })}
                        placeholder="Full address"
                        required
                        data-testid="kyc-address"
                      />
                    </div>
                    <Button
                      type="submit"
                      className="w-full bg-slate-900 hover:bg-slate-800"
                      disabled={submitting}
                      data-testid="kyc-submit"
                    >
                      {submitting ? (
                        <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                      ) : (
                        <Shield className="w-4 h-4 mr-2" />
                      )}
                      Submit KYC
                    </Button>
                  </form>

                  <p className="text-xs text-slate-500 mt-4 text-center">
                    This is a mock KYC system for demonstration purposes. 
                    In production, we would integrate with actual KYC providers.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
