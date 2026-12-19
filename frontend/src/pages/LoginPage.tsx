import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, ArrowRight, AlertCircle } from 'lucide-react';
import { NexoraLogo } from '../components/NexoraLogo';
import { Backdrop } from '../components/Backdrop';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'superadmin@nexora.io', role: 'Full platform & agent config' },
  { label: 'HR Admin', email: 'hr@nexora.io', role: 'Cases, employees, Autopilot, Connect' },
  { label: 'Payroll Admin', email: 'payroll@nexora.io', role: 'Payroll Intelligence & Digital Twin' },
  { label: 'Dept Manager', email: 'manager@nexora.io', role: 'Team approvals & Sherlock' },
  { label: 'Employee', email: 'employee@nexora.io', role: 'Offline PWA attendance & leave' },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('superadmin@nexora.io');
  const [password, setPassword] = useState('Nexora@2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to sign in. Ensure backend & database are running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative">
      <Backdrop />
      {/* Left branding panel */}
      <div
        className="lg:w-5/12 text-white p-8 lg:p-12 flex flex-col justify-between relative z-[1] overflow-hidden"
        style={{
          background:
            'radial-gradient(300px 260px at 0% 0%, #ffb15c66, transparent 70%), linear-gradient(172deg, #ff8a1f 0%, #f97316 42%, #e0530c 78%, #c2410c 100%)',
        }}
      >
        <div>
          <NexoraLogo variant="dark" />
          <div className="mt-12 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-white text-xs font-semibold">
              <Shield className="w-3.5 h-3.5" />
              Agentic AI Workforce Operations
            </span>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight">
              The Intelligence Behind Every Workforce.
            </h1>
            <p className="text-sm text-white/85 leading-relaxed max-w-md">
              NEXORA autonomously detects attendance, leave, and payroll anomalies, investigates root causes with verifiable evidence, and coordinates human-authorized resolutions.
            </p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/25 text-xs text-white/85 flex items-center justify-between">
          <span>1,000+ Synthetic Workforce Records</span>
          <span className="px-2 py-0.5 rounded-md bg-[#1F1A17] text-white font-semibold">RBAC Protected</span>
        </div>
      </div>

      {/* Right login form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 relative z-[1]">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-[#1F1A17]">Sign in to NEXORA</h2>
            <p className="text-sm text-[#86695A] mt-1">Access your role-authorized workforce command centre.</p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="nexora-card p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1F1A17] mb-1">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#FDE6D2] text-sm focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F1A17] mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#FDE6D2] text-sm focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <button type="submit" disabled={loading} className="nexora-btn-primary w-full py-2.5">
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Role Switcher */}
          <div className="nexora-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#86695A]">
                Demo Accounts (Password: Nexora@2026)
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('Nexora@2026');
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border text-left text-xs transition-colors ${
                    email === acc.email
                      ? 'border-[#F97316] bg-[#F97316]/5'
                      : 'border-[#FDE6D2] hover:bg-[#FFF1E6]'
                  }`}
                >
                  <div>
                    <span className="font-semibold text-[#1F1A17]">{acc.label}</span>
                    <span className="text-[#86695A] ml-2">{acc.email}</span>
                  </div>
                  <span className="text-[11px] text-[#86695A] hidden sm:inline">{acc.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
