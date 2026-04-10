import { Link } from 'react-router-dom';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Clock, TrendingUp, Users } from 'lucide-react';

export default function MarketCard({ market, compact = false }) {
  const isResolved = market.status === 'resolved';
  
  return (
    <Link to={`/market/${market.market_id}`}>
      <Card 
        className={`border-slate-200 market-card cursor-pointer ${compact ? '' : 'h-full'}`}
        data-testid={`market-card-${market.market_id}`}
      >
        <CardContent className={compact ? 'p-4' : 'p-6'}>
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-3">
            <Badge variant="outline" className="text-xs">
              {market.category}
            </Badge>
            <Badge 
              className={`text-xs ${
                market.status === 'active' ? 'status-active' :
                market.status === 'resolved' ? 'status-resolved' :
                'bg-slate-100 text-slate-700'
              }`}
            >
              {market.status.charAt(0).toUpperCase() + market.status.slice(1)}
            </Badge>
          </div>

          {/* Title */}
          <h3 
            className={`font-semibold text-slate-900 mb-3 line-clamp-2 ${compact ? 'text-sm' : 'text-base'}`}
            style={{ fontFamily: 'Cabinet Grotesk' }}
          >
            {market.title}
          </h3>

          {/* Probability Display */}
          <div className="space-y-2 mb-4">
            {market.outcomes.slice(0, 2).map((outcome, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <span className={`text-sm ${idx === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {outcome}
                </span>
                <span 
                  className={`font-bold ${idx === 0 ? 'text-emerald-600' : 'text-rose-600'}`}
                  style={{ fontFamily: 'JetBrains Mono' }}
                >
                  {(market.probabilities[idx] * 100).toFixed(0)}%
                </span>
              </div>
            ))}
            {market.outcomes.length > 2 && (
              <p className="text-xs text-slate-500 text-center">
                +{market.outcomes.length - 2} more outcomes
              </p>
            )}
          </div>

          {/* Probability Bar */}
          <div className="probability-bar mb-4">
            <div 
              className="probability-fill bg-emerald-500"
              style={{ width: `${market.probabilities[0] * 100}%` }}
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              <span>{market.total_volume?.toLocaleString() || 0} pts</span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{new Date(market.resolution_date).toLocaleDateString()}</span>
            </div>
          </div>

          {/* Resolved Outcome */}
          {isResolved && market.resolved_outcome !== null && (
            <div className="mt-3 p-2 bg-blue-50 rounded-lg text-center">
              <p className="text-xs text-blue-700">
                Resolved: <strong>{market.outcomes[market.resolved_outcome]}</strong>
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
