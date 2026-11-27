import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Shield, Building2, User, KeyRound, Loader2, ArrowRight } from "lucide-react";

export const LoginPage: React.FC = () => {
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Password123!");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Invalid credentials or login failed.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("Password123!");
    setError(null);
    setSubmitting(true);
    try {
      await login(demoEmail, "Password123!");
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Quick login failed.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-950 text-slate-100">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="h-12 w-12 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-xl shadow-inner">
            ST
          </div>
        </div>
        <h1 className="mt-4 text-center text-2xl font-bold tracking-tight text-white">
          Multi-Tenant SaaS Core
        </h1>
        <p className="mt-1 text-center text-sm text-slate-400">
          Database-per-tenant isolation &amp; dynamic plan feature gating
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        {/* Quick Demo Credentials Panel */}
        <div className="mb-6 bg-slate-900 border border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              1-Click Demo Evaluation Profiles
            </span>
            <span className="text-xs text-slate-500 font-mono">Password: Password123!</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting || isLoading}
              onClick={() => handleQuickLogin("admin@saas.com")}
              className="flex items-center justify-between px-3 py-2 text-left bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 rounded-md transition text-xs font-medium text-slate-200"
            >
              <span className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>Super Admin</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">admin@saas.com</span>
            </button>

            <button
              type="button"
              disabled={submitting || isLoading}
              onClick={() => handleQuickLogin("admin@globex.com")}
              className="flex items-center justify-between px-3 py-2 text-left bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 rounded-md transition text-xs font-medium text-slate-200"
            >
              <span className="flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Globex Admin (Pro)</span>
              </span>
              <span className="text-[10px] text-emerald-400 font-mono">All Features</span>
            </button>

            <button
              type="button"
              disabled={submitting || isLoading}
              onClick={() => handleQuickLogin("admin@acme.com")}
              className="flex items-center justify-between px-3 py-2 text-left bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 rounded-md transition text-xs font-medium text-slate-200"
            >
              <span className="flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Acme Admin (Basic)</span>
              </span>
              <span className="text-[10px] text-sky-400 font-mono">Projects + Tasks</span>
            </button>

            <button
              type="button"
              disabled={submitting || isLoading}
              onClick={() => handleQuickLogin("user@acme.com")}
              className="flex items-center justify-between px-3 py-2 text-left bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 rounded-md transition text-xs font-medium text-slate-200"
            >
              <span className="flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Acme Member</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">user@acme.com</span>
            </button>
          </div>
        </div>

        {/* Standard Credentials Form */}
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-6 sm:p-8">
          {error && (
            <div className="mb-4 p-3 rounded-md bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-300">
                Email Address
              </label>
              <div className="mt-1">
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@saas.com"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="mt-1">
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || isLoading}
              className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 px-4 border border-transparent rounded-md text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
