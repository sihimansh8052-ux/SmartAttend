import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ScanLine, Mail, Lock, Eye, EyeOff, AlertCircle, Sparkles, Fingerprint, Calendar } from 'lucide-react';

const LoginPage = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Slogans Carousel State
  const slogans = [
    "Biometric Face Recognition",
    "Real-time Attendance Analytics",
    "Secure Session QR Codes",
    "Automated Warning Trigger Logs"
  ];
  const [sloganIndex, setSloganIndex] = useState(0);

  const navigate = useNavigate();
  const location = useLocation();

  // Redirect target after login
  const from = location.state?.from?.pathname || '/';

  useEffect(() => {
    const timer = setInterval(() => {
      setSloganIndex((prev) => (prev + 1) % slogans.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setError('');
    setIsSubmitting(true);

    const result = await login(email, password);
    setIsSubmitting(false);

    if (result.success) {
      navigate(from, { replace: true });
    } else {
      setError(result.message || 'Invalid email or password.');
    }
  };

  const handleFillCredentials = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background radial gradients for aesthetics */}
      <div className="absolute top-1/4 left-1/4 -z-10 h-96 w-96 rounded-full bg-brand-500/10 blur-[120px] animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 -z-10 h-96 w-96 rounded-full bg-indigo-500/5 blur-[120px]"></div>

      <div className="w-full max-w-md space-y-8 relative">
        {/* Brand Logo and Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 shadow-xl shadow-brand-500/30 border border-brand-400/20 transform hover:scale-105 transition-transform duration-300">
            <ScanLine className="h-9 w-9 text-white animate-pulse" />
          </div>
          <h1 className="text-4xl font-black tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent sm:text-5xl">
            SmartAttend
          </h1>
          <div className="h-6 flex items-center justify-center">
            <p className="text-sm font-medium text-brand-400/90 flex items-center gap-1.5 transition-all duration-500 ease-in-out">
              <Sparkles className="h-4 w-4 text-brand-400 animate-spin" style={{ animationDuration: '4s' }} />
              {slogans[sloganIndex]}
            </p>
          </div>
        </div>

        {/* Card Frame with beautiful gradient overlay */}
        <div className="glass-card rounded-2xl p-8 shadow-2xl relative border border-slate-800/80 bg-slate-900/40 backdrop-blur-md hover:border-brand-500/30 transition-all duration-300">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-brand-500 via-indigo-500 to-transparent rounded-t-2xl"></div>

          {error && (
            <div className="mb-6 flex items-start gap-3 rounded-xl bg-rose-500/10 border border-rose-500/20 p-4 text-sm text-rose-400 animate-bounce">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Email Field */}
            <div>
              <label htmlFor="email" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                Email Address
              </label>
              <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <Mail className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3.5 pl-10 pr-4 text-white placeholder-slate-650 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 sm:text-sm transition-all"
                  placeholder="name@smartattend.com"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                Password
              </label>
              <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <Lock className="h-5 w-5 text-slate-500" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950 py-3.5 pl-10 pr-12 text-white placeholder-slate-650 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 sm:text-sm transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full justify-center items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-650 py-4 px-4 text-sm font-semibold text-white shadow-lg shadow-brand-500/25 hover:from-brand-500 hover:to-indigo-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 focus:ring-offset-slate-900 transition-all duration-250 disabled:opacity-50 active:scale-95 cursor-pointer"
            >
              {isSubmitting ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              ) : (
                'Sign In to Portal'
              )}
            </button>
          </form>
        </div>

        {/* Click-to-Fill Demo Credentials Box */}
        <div className="glass-card rounded-2xl p-6 border border-slate-850 bg-slate-900/20 backdrop-blur-sm">
          <h3 className="text-xs font-bold uppercase tracking-widest text-brand-400 mb-4 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-brand-400 animate-ping"></span>
            Click to Auto-Fill Credentials
          </h3>
          
          <div className="grid grid-cols-1 gap-3">
            {/* Admin Fill Card */}
            <button
              type="button"
              onClick={() => handleFillCredentials('admin@smartattend.com', 'admin123')}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-950/40 hover:bg-slate-900/60 text-left hover:border-brand-500/30 transition-all group"
            >
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-500/20">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">System Admin</p>
                  <p className="text-[10px] text-slate-500 font-mono">admin@smartattend.com</p>
                </div>
              </div>
              <span className="text-[10px] font-bold text-brand-500 uppercase opacity-0 group-hover:opacity-100 transition-opacity">Fill ⚡</span>
            </button>

            {/* Teacher Fill Card */}
            <button
              type="button"
              onClick={() => handleFillCredentials('alan@smartattend.com', 'teacher123')}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-950/40 hover:bg-slate-900/60 text-left hover:border-brand-500/30 transition-all group"
            >
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-brand-500/10 flex items-center justify-center text-brand-400 group-hover:bg-brand-500/20">
                  <Fingerprint className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Teacher (Dr. Alan)</p>
                  <p className="text-[10px] text-slate-500 font-mono">alan@smartattend.com</p>
                </div>
              </div>
              <span className="text-[10px] font-bold text-brand-500 uppercase opacity-0 group-hover:opacity-100 transition-opacity">Fill ⚡</span>
            </button>

            {/* Student Fill Card */}
            <button
              type="button"
              onClick={() => handleFillCredentials('student01@smartattend.com', 'student123')}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-800 bg-slate-950/40 hover:bg-slate-900/60 text-left hover:border-brand-500/30 transition-all group"
            >
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:bg-emerald-500/20">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Student (James Smith)</p>
                  <p className="text-[10px] text-slate-500 font-mono">student01@smartattend.com</p>
                </div>
              </div>
              <span className="text-[10px] font-bold text-brand-500 uppercase opacity-0 group-hover:opacity-100 transition-opacity">Fill ⚡</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
