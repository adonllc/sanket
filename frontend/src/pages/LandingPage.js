import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { TrendingUp, BarChart3, Shield, Users, ArrowRight, Check, ChevronRight } from 'lucide-react';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  const features = [
    {
      icon: BarChart3,
      title: 'LMSR Trading Engine',
      description: 'Advanced Logarithmic Market Scoring Rule for accurate probability pricing'
    },
    {
      icon: Shield,
      title: 'India Compliant',
      description: 'Fully compliant with Indian regulations, KYC verification, and state restrictions'
    },
    {
      icon: Users,
      title: 'Skill-Based Rankings',
      description: 'Compete on accuracy and returns, not luck. Track your forecasting skills'
    }
  ];

  const categories = ['Economy', 'Technology', 'Sports', 'Markets', 'Politics'];

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b border-slate-200 bg-white/80 backdrop-blur-xl" data-testid="landing-nav">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 bg-slate-900 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                Sanket
              </span>
            </div>
            <div className="flex items-center gap-4">
              {isAuthenticated ? (
                <Link to="/dashboard">
                  <Button className="bg-slate-900 hover:bg-slate-800" data-testid="go-to-dashboard-btn">
                    Go to Dashboard
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/login">
                    <Button variant="ghost" className="text-slate-600 hover:text-slate-900" data-testid="login-btn">
                      Sign in
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button className="bg-slate-900 hover:bg-slate-800" data-testid="get-started-btn">
                      Get Started
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative py-20 lg:py-32 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50 to-transparent" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-slate-100 rounded-full text-sm text-slate-600 mb-6">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              Points-based forecasting platform
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 tracking-tight mb-6" style={{ fontFamily: 'Cabinet Grotesk' }}>
              Forecast the Future with{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-slate-900 to-slate-600">
                Skill & Intelligence
              </span>
            </h1>
            <p className="text-lg text-slate-600 mb-8 max-w-2xl mx-auto">
              Trade on real-world outcomes using our advanced LMSR pricing engine. 
              Build your forecasting track record and climb the leaderboard.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link to="/register">
                <Button size="lg" className="bg-slate-900 hover:bg-slate-800 text-lg px-8" data-testid="hero-cta-btn">
                  Start with 10,000 Points
                  <ChevronRight className="w-5 h-5 ml-1" />
                </Button>
              </Link>
              <Link to="/markets">
                <Button size="lg" variant="outline" className="border-slate-300 text-lg px-8" data-testid="explore-markets-btn">
                  Explore Markets
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Preview */}
      <section className="py-12 border-y border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-4">
            <span className="text-sm text-slate-500 uppercase tracking-wider font-medium">Categories:</span>
            {categories.map((cat) => (
              <span
                key={cat}
                className="px-4 py-2 bg-slate-100 rounded-full text-sm font-medium text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                {cat}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-4" style={{ fontFamily: 'Cabinet Grotesk' }}>
              Built for Serious Forecasters
            </h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Professional-grade tools and analytics for making informed predictions
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} className="border-slate-200 hover:shadow-lg transition-all duration-200 hover:-translate-y-1">
                <CardContent className="p-6">
                  <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center mb-4">
                    <feature.icon className="w-6 h-6 text-slate-700" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2" style={{ fontFamily: 'Cabinet Grotesk' }}>
                    {feature.title}
                  </h3>
                  <p className="text-slate-600">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 lg:py-28 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4" style={{ fontFamily: 'Cabinet Grotesk' }}>
              How It Works
            </h2>
            <p className="text-lg text-slate-400 max-w-2xl mx-auto">
              Simple steps to start building your forecasting portfolio
            </p>
          </div>
          <div className="grid md:grid-cols-4 gap-8">
            {[
              { step: '01', title: 'Create Account', desc: 'Sign up and receive 10,000 points instantly' },
              { step: '02', title: 'Browse Markets', desc: 'Explore forecasting questions across categories' },
              { step: '03', title: 'Make Predictions', desc: 'Buy YES or NO shares based on your analysis' },
              { step: '04', title: 'Track & Win', desc: 'Earn points when your predictions resolve correctly' }
            ].map((item, idx) => (
              <div key={item.step} className="text-center">
                <div className="text-5xl font-bold text-slate-700 mb-4" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-slate-400 text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Compliance Section */}
      <section className="py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-6" style={{ fontFamily: 'Cabinet Grotesk' }}>
                Fully Compliant with Indian Regulations
              </h2>
              <p className="text-lg text-slate-600 mb-8">
                Sanket is designed as a skill-based forecasting platform, not gambling. 
                We adhere to all applicable Indian laws and regulations.
              </p>
              <div className="space-y-4">
                {[
                  'Points-based economy - no real money wagering',
                  'KYC verification for all users',
                  'State-wise geo-restrictions where required',
                  'Fraud detection and prevention systems',
                  'Transparent resolution based on verifiable sources'
                ].map((item) => (
                  <div key={item} className="flex items-start gap-3">
                    <div className="w-5 h-5 bg-emerald-100 rounded-full flex items-center justify-center mt-0.5">
                      <Check className="w-3 h-3 text-emerald-600" />
                    </div>
                    <span className="text-slate-700">{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-slate-100 rounded-2xl p-8">
              <div className="text-center">
                <Shield className="w-16 h-16 text-slate-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-slate-900 mb-2" style={{ fontFamily: 'Cabinet Grotesk' }}>
                  Skill-Based Platform
                </h3>
                <p className="text-slate-600">
                  This is NOT a gambling platform. Sanket rewards analytical skills 
                  and informed predictions, not chance.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 lg:py-28 bg-slate-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mb-6" style={{ fontFamily: 'Cabinet Grotesk' }}>
            Ready to Test Your Forecasting Skills?
          </h2>
          <p className="text-lg text-slate-600 mb-8">
            Join thousands of forecasters making predictions on real-world events. 
            Start with 10,000 free points today.
          </p>
          <Link to="/register">
            <Button size="lg" className="bg-slate-900 hover:bg-slate-800 text-lg px-8" data-testid="final-cta-btn">
              Create Free Account
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Cabinet Grotesk' }}>
                Sanket
              </span>
            </div>
            <div className="flex items-center gap-6 text-sm text-slate-500">
              <span>Terms of Service</span>
              <span>Privacy Policy</span>
              <span>Contact</span>
            </div>
            <p className="text-sm text-slate-400">
              © 2026 Sanket. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
