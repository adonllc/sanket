import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
  Trophy, 
  Medal,
  Target,
  TrendingUp,
  RefreshCw
} from 'lucide-react';
import Layout from '../components/Layout';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function LeaderboardPage() {
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('accuracy');

  const fetchLeaderboard = useCallback(async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/leaderboard?sort_by=${sortBy}`, { withCredentials: true });
      setLeaderboard(response.data.leaderboard || []);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
    }
  }, [sortBy]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const getRankBadge = (rank) => {
    if (rank === 1) return <div className="w-8 h-8 rank-1 rounded-full flex items-center justify-center font-bold">1</div>;
    if (rank === 2) return <div className="w-8 h-8 rank-2 rounded-full flex items-center justify-center font-bold">2</div>;
    if (rank === 3) return <div className="w-8 h-8 rank-3 rounded-full flex items-center justify-center font-bold">3</div>;
    return <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center font-medium text-slate-600">{rank}</div>;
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
      <div className="space-y-6" data-testid="leaderboard-page">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight" style={{ fontFamily: 'Cabinet Grotesk' }}>
              Leaderboard
            </h1>
            <p className="text-slate-600 mt-1">
              Top forecasters ranked by skill and accuracy
            </p>
          </div>
          <Button variant="outline" onClick={fetchLeaderboard} data-testid="refresh-leaderboard">
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Top 3 Podium */}
        {leaderboard.length >= 3 && (
          <div className="grid md:grid-cols-3 gap-4">
            {/* Second Place */}
            <Card className="border-slate-200 md:mt-8">
              <CardContent className="p-6 text-center">
                <Medal className="w-12 h-12 text-slate-400 mx-auto mb-2" />
                <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  {leaderboard[1]?.name}
                </p>
                <p className="text-sm text-slate-500 mb-2">2nd Place</p>
                <div className="space-y-1">
                  <p className="text-lg font-semibold text-emerald-600">
                    {leaderboard[1]?.accuracy?.toFixed(1)}% accuracy
                  </p>
                  <p className="text-sm text-slate-500">
                    {leaderboard[1]?.total_predictions} predictions
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* First Place */}
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="p-6 text-center">
                <Trophy className="w-16 h-16 text-amber-500 mx-auto mb-2" />
                <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  {leaderboard[0]?.name}
                </p>
                <p className="text-sm text-amber-700 mb-2">1st Place</p>
                <div className="space-y-1">
                  <p className="text-xl font-semibold text-emerald-600">
                    {leaderboard[0]?.accuracy?.toFixed(1)}% accuracy
                  </p>
                  <p className="text-sm text-slate-600">
                    {leaderboard[0]?.total_predictions} predictions
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Third Place */}
            <Card className="border-slate-200 md:mt-8">
              <CardContent className="p-6 text-center">
                <Medal className="w-12 h-12 text-amber-700 mx-auto mb-2" />
                <p className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  {leaderboard[2]?.name}
                </p>
                <p className="text-sm text-slate-500 mb-2">3rd Place</p>
                <div className="space-y-1">
                  <p className="text-lg font-semibold text-emerald-600">
                    {leaderboard[2]?.accuracy?.toFixed(1)}% accuracy
                  </p>
                  <p className="text-sm text-slate-500">
                    {leaderboard[2]?.total_predictions} predictions
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Sort Tabs */}
        <Tabs value={sortBy} onValueChange={setSortBy}>
          <TabsList>
            <TabsTrigger value="accuracy" data-testid="sort-accuracy">
              <Target className="w-4 h-4 mr-2" />
              By Accuracy
            </TabsTrigger>
            <TabsTrigger value="pnl" data-testid="sort-pnl">
              <TrendingUp className="w-4 h-4 mr-2" />
              By P&L
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Full Leaderboard Table */}
        <Card className="border-slate-200">
          <CardContent className="p-0">
            {leaderboard.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="text-left p-4 text-sm font-medium text-slate-500">Rank</th>
                      <th className="text-left p-4 text-sm font-medium text-slate-500">Forecaster</th>
                      <th className="text-right p-4 text-sm font-medium text-slate-500">Accuracy</th>
                      <th className="text-right p-4 text-sm font-medium text-slate-500">Correct</th>
                      <th className="text-right p-4 text-sm font-medium text-slate-500">Total</th>
                      <th className="text-right p-4 text-sm font-medium text-slate-500">P&L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((entry) => (
                      <tr key={entry.user_id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                        <td className="p-4">
                          {getRankBadge(entry.rank)}
                        </td>
                        <td className="p-4">
                          <p className="font-medium text-slate-900">{entry.name}</p>
                          <p className="text-xs text-slate-500 font-mono">{entry.user_id.slice(0, 12)}...</p>
                        </td>
                        <td className="p-4 text-right">
                          <span className="text-lg font-semibold text-emerald-600" style={{ fontFamily: 'JetBrains Mono' }}>
                            {entry.accuracy?.toFixed(1)}%
                          </span>
                        </td>
                        <td className="p-4 text-right font-mono text-slate-700">
                          {entry.correct_predictions}
                        </td>
                        <td className="p-4 text-right font-mono text-slate-700">
                          {entry.total_predictions}
                        </td>
                        <td className={`p-4 text-right font-mono font-medium ${entry.total_pnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {entry.total_pnl >= 0 ? '+' : ''}{entry.total_pnl?.toFixed(2) || 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center">
                <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">No forecasters on the leaderboard yet</p>
                <p className="text-sm text-slate-400 mt-1">
                  Start making predictions to appear here!
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
