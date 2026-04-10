import { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { TrendingUp, Loader2 } from 'lucide-react';

export default function AuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const { handleGoogleCallback } = useAuth();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processCallback = async () => {
      // Extract session_id from hash
      const hash = location.hash;
      const sessionIdMatch = hash.match(/session_id=([^&]+)/);
      
      if (!sessionIdMatch) {
        navigate('/login', { state: { error: 'Authentication failed' } });
        return;
      }

      const sessionId = sessionIdMatch[1];

      try {
        const user = await handleGoogleCallback(sessionId);
        // Pass user data to dashboard to skip auth check
        navigate('/dashboard', { state: { user }, replace: true });
      } catch (error) {
        console.error('Google auth error:', error);
        navigate('/login', { state: { error: 'Authentication failed. Please try again.' } });
      }
    };

    processCallback();
  }, [location, navigate, handleGoogleCallback]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
      <div className="text-center">
        <div className="inline-flex items-center gap-2 mb-6">
          <div className="w-10 h-10 bg-slate-900 rounded-lg flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <span className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
            Sanket
          </span>
        </div>
        <div className="flex items-center justify-center gap-2 text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Completing authentication...</span>
        </div>
      </div>
    </div>
  );
}
