import React, { useState } from 'react';
import { signUp, signIn } from './firebase';
import { Activity, LogIn, UserPlus, AlertTriangle, Eye, EyeOff } from 'lucide-react';

export default function LoginPage({ onSuccess }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        if (!displayName.trim()) {
          setError('Display name is required');
          setLoading(false);
          return;
        }
        await signUp(email, password, displayName.trim());
      } else {
        await signIn(email, password);
      }
      onSuccess?.();
    } catch (err) {
      const messages = {
        'auth/email-already-in-use': 'This email is already registered. Try signing in.',
        'auth/weak-password': 'Password must be at least 6 characters.',
        'auth/invalid-email': 'Please enter a valid email address.',
        'auth/user-not-found': 'No account found with this email.',
        'auth/wrong-password': 'Incorrect password.',
        'auth/invalid-credential': 'Invalid email or password.',
        'auth/too-many-requests': 'Too many attempts. Please wait a moment.'
      };
      setError(messages[err.code] || err.message);
    }
    setLoading(false);
  };

  return (
    <div className="flex-1 flex items-center justify-center py-12 animate-fadeIn">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold mb-3 text-transparent bg-clip-text bg-gradient-to-r from-[#00e5ff] via-gray-900 dark:via-white to-[#39ff14]" style={{ fontFamily: "'Syne', sans-serif" }}>
            Skill Up
          </h1>
          <p className="text-gray-500 dark:text-gray-400 tracking-widest uppercase text-sm">
            {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="flex mb-8 bg-gray-100 dark:bg-white/5 rounded-xl p-1 border border-gray-200 dark:border-white/10">
          <button
            onClick={() => { setMode('login'); setError(''); }}
            className={`flex-1 py-3 rounded-lg text-sm font-bold uppercase tracking-widest transition-all duration-300 flex items-center justify-center ${
              mode === 'login'
                ? 'bg-white dark:bg-[#00e5ff]/20 text-[#00e5ff] shadow-md dark:shadow-[0_0_15px_rgba(0,229,255,0.2)] border border-gray-200 dark:border-[#00e5ff]/30'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <LogIn size={16} className="mr-2" /> Sign In
          </button>
          <button
            onClick={() => { setMode('signup'); setError(''); }}
            className={`flex-1 py-3 rounded-lg text-sm font-bold uppercase tracking-widest transition-all duration-300 flex items-center justify-center ${
              mode === 'signup'
                ? 'bg-white dark:bg-[#39ff14]/20 text-[#39ff14] shadow-md dark:shadow-[0_0_15px_rgba(57,255,20,0.2)] border border-gray-200 dark:border-[#39ff14]/30'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <UserPlus size={16} className="mr-2" /> Sign Up
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full px-4 py-3.5 bg-white dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#39ff14] focus:ring-1 focus:ring-[#39ff14]/30 transition-all font-mono"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-4 py-3.5 bg-white dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#00e5ff] focus:ring-1 focus:ring-[#00e5ff]/30 transition-all font-mono"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3.5 bg-white dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:border-[#00e5ff] focus:ring-1 focus:ring-[#00e5ff]/30 transition-all font-mono pr-12"
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-300 transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start p-3 bg-red-500/10 border border-red-500/30 rounded-xl">
              <AlertTriangle size={16} className="text-red-400 mr-2 mt-0.5 flex-shrink-0" />
              <span className="text-sm text-red-400">{error}</span>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full py-4 rounded-xl font-bold text-base uppercase tracking-widest transition-all duration-300 flex items-center justify-center ${
              mode === 'login'
                ? 'bg-gradient-to-r from-[#00e5ff] to-[#00b8d4] hover:from-[#00b8d4] hover:to-[#00e5ff] text-gray-900 shadow-lg shadow-[#00e5ff]/20 hover:shadow-[#00e5ff]/40'
                : 'bg-gradient-to-r from-[#39ff14] to-[#32cd32] hover:from-[#32cd32] hover:to-[#39ff14] text-gray-900 shadow-lg shadow-[#39ff14]/20 hover:shadow-[#39ff14]/40'
            } ${loading ? 'opacity-60 cursor-wait' : ''}`}
          >
            {loading ? (
              <><Activity className="animate-spin mr-2" size={18} /> Processing...</>
            ) : mode === 'login' ? (
              <><LogIn className="mr-2" size={18} /> Sign In</>
            ) : (
              <><UserPlus className="mr-2" size={18} /> Create Account</>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
