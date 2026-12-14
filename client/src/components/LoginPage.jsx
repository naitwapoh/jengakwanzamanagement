import { cloudMode, supabaseSignIn } from '../supabase';
import React, { useState } from 'react';
import { 
  Lock, 
  ShieldCheck, 
  Users, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  LogIn,
  RefreshCw,
  Phone,
  Mail,
  MapPin
} from 'lucide-react';
import api from '../api';

export default function LoginPage({ users = [], settings, onLogin }) {
  // Selected Role: 'admin' (Store Owner) or 'cashier' (Employee / Staff)
  const [selectedRole, setSelectedRole] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [username, setUsername] = useState(cloudMode ? '' : 'cashier');
  async function handleSignIn(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const user = cloudMode ? await supabaseSignIn(username,password) : await api.loginUser({ username: selectedRole === 'admin' ? 'admin' : username.trim(), password });
      if (!user?.id || !cloudMode && (selectedRole === 'admin') !== (user.role === 'admin' || user.role === 'owner')) throw new Error('Check your username, role and password.');
      onLogin(user);
    } catch (error) { setError(error.message); }
    finally { setLoading(false); }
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

        {/* ROLE SELECTION */}
        {!cloudMode && <div className="p-4 bg-slate-950/60 border-b border-slate-800 space-y-2">
          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider text-center">
            Select Role
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedRole('admin');
                setPassword('');
                setError('');
              }}
              className={`py-3 px-3 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center space-y-1.5 cursor-pointer border ${
                selectedRole === 'admin'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/20'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span>Store Owner</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedRole('cashier');
                setPassword('');
                setError('');
              }}
              className={`py-3 px-3 rounded-2xl text-xs font-black transition flex flex-col items-center justify-center space-y-1.5 cursor-pointer border ${
                selectedRole === 'cashier'
                  ? 'bg-blue-500 text-white border-blue-400 shadow-lg shadow-blue-500/20'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
              }`}
            >
              <Users className="w-5 h-5" />
              <span>Employee</span>
            </button>
          </div>
        </div>

        }
        {/* PASSWORD FORM */}
        <form onSubmit={handleSignIn} className="p-5 sm:p-6 space-y-4">
          {(cloudMode || selectedRole !== "admin") && <label>{cloudMode ? "Email" : "Worker username"} <input type={cloudMode ? "email" : "text"} required autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} /></label>}
          
          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-950/80 border border-red-500/40 rounded-xl text-xs text-red-200 flex items-start space-x-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoFocus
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
            disabled={loading || !password}
            className={`w-full py-3.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center space-x-2 shadow-lg transition disabled:opacity-40 cursor-pointer ${
              selectedRole === 'admin'
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/25'
                : 'bg-blue-500 hover:bg-blue-400 text-white shadow-blue-500/25'
            }`}
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Sign In as {selectedRole === 'admin' ? 'Store Owner' : 'Employee'}</span>
              </>
            )}
          </button>
        </form>

      </div>

      {/* Official Business Contact & Support Card */}
      <div className="mt-5 w-full max-w-sm bg-slate-900/80 border border-slate-800 rounded-2xl p-4 text-center z-10 text-xs shadow-xl backdrop-blur-xs space-y-2">
        <div className="text-[10px] uppercase tracking-wider text-amber-400 font-extrabold">
          Owner & Head Office Contacts
        </div>
        <div className="flex items-center justify-center space-x-1.5 text-slate-300 font-bold">
          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>P.O.BOX 14991 ARUSHA</span>
        </div>
        <div className="flex items-center justify-center space-x-1.5 text-slate-300 font-bold">
          <Phone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>0788989889 / 0713550104</span>
        </div>
        <div className="flex items-center justify-center space-x-1.5 text-slate-400">
          <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <a href="mailto:jengakwanzaltd@gmail.com" className="text-slate-300 hover:text-amber-400 font-medium transition">
            jengakwanzaltd@gmail.com
          </a>
        </div>
        <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/80">
          {settings?.copyrightNotice || '© 2026 JENGA KWANZA HARDWARE & STORES. All Rights Reserved.'}
        </div>
      </div>

    </div>
  );
}
