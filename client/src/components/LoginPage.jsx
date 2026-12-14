import React, { useState } from 'react';
import { 
  Lock, 
  User, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  LogIn,
  RefreshCw
} from 'lucide-react';
import api from '../api';
import { getSupabase } from '../supabase';

export default function LoginPage({ users = [], settings, onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignIn(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const login=username.trim().toLowerCase();
      const email=login.includes('@') ? login : login+'@staff.jenga.invalid';
      const {error}=await getSupabase().auth.signInWithPassword({email,password});
      if(error) throw error;
      onLogin(await api.me());
    } catch(error) {
      setError(error.message);
    } finally { setLoading(false); }
  }

  React.useEffect(() => {
    document.documentElement.style.backgroundColor = '#020617';
    document.body.style.backgroundColor = '#020617';
    return () => {
      document.documentElement.style.backgroundColor = '';
      document.body.style.backgroundColor = '';
    };
  }, []);

  return (
    <div className="min-h-screen min-h-[100dvh] w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 py-10 relative select-none font-sans overflow-x-hidden">
      
      {/* Fixed Fullscreen Background Blanket to Eliminate Any White Gaps When Scrolling */}
      <div className="fixed inset-0 bg-slate-950 pointer-events-none -z-20"></div>

      {/* Background Brand Ambience */}
      <div className="fixed -top-32 -left-32 w-96 h-96 bg-[#082825]/60 rounded-full blur-3xl pointer-events-none -z-10"></div>
      <div className="fixed -bottom-32 -right-32 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -z-10"></div>

      {/* Main Authentication Card */}
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
        
        {/* LOGO SECTION */}
        <div className="p-6 pb-4 text-center border-b border-slate-800/80 bg-gradient-to-b from-slate-900 to-slate-950">
          <div className="max-w-[210px] mx-auto p-2.5 mb-3 bg-[#082825] border border-slate-700/70 rounded-2xl shadow-xl shadow-black/40 flex items-center justify-center">
            <img 
              src="/logo.png" 
              alt={settings?.businessName || 'Jenga Kwanza'} 
              className="max-h-20 w-auto object-contain"
            />
          </div>
          <h1 className="text-base font-extrabold uppercase tracking-wide text-white">
            {settings?.businessName || 'JENGA KWANZA HARDWARE & STORES'}
          </h1>
          <p className="text-xs text-amber-400 font-semibold mt-0.5">
            {settings?.tagline || 'OUR DUTY IS TO DELIGHT YOU.'}
          </p>
        </div>

        {/* LOGIN FORM (Username & Password only) */}
        <form onSubmit={handleSignIn} className="p-5 sm:p-6 space-y-4">
          
          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-950/80 border border-red-500/40 rounded-xl text-xs text-red-200 flex items-start space-x-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
              Owner email or worker username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
                placeholder="Owner email or worker username"
                className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="Type your password..."
                className="w-full pl-10 pr-10 py-3 bg-slate-950 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !username || !password}
            className="w-full py-3.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center space-x-2 shadow-lg transition disabled:opacity-40 cursor-pointer bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/25"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </>
            )}
          </button>
        </form>

      </div>

    </div>
  );
}
