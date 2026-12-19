import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Server, Database, Sparkles, Shield } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { data: health } = useQuery({
    queryKey: ['system-health'],
    queryFn: async () => (await api.get('/dashboard/health')).data,
  });

  return (
    <div className="max-w-3xl space-y-6">
      <div className="nexora-card p-5 space-y-4">
        <h2 className="text-sm font-bold">Infrastructure & AI Service Health</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2]">
            <div className="flex items-center gap-2 font-semibold"><Server className="w-4 h-4 text-[#F97316]" /> NestJS Backend</div>
            <div className="mt-1.5 font-bold text-emerald-700">{health?.backend || 'CHECKING...'}</div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2]">
            <div className="flex items-center gap-2 font-semibold"><Database className="w-4 h-4 text-[#F97316]" /> PostgreSQL</div>
            <div className="mt-1.5 font-bold">{health?.database || 'CHECKING...'}</div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2]">
            <div className="flex items-center gap-2 font-semibold"><Sparkles className="w-4 h-4 text-[#F97316]" /> Python Gemini AI</div>
            <div className="mt-1.5 font-bold">{health?.aiService?.status || 'UNAVAILABLE'}</div>
            <div className="text-[11px] text-[#86695A] mt-0.5">
              Model: {health?.aiService?.model || 'N/A'} · Key: {health?.aiService?.geminiConfigured ? 'Configured' : 'Fallback Mode'}
            </div>
          </div>
        </div>
      </div>

      <div className="nexora-card p-5 space-y-2 text-xs">
        <div className="flex items-center gap-2 font-bold text-sm">
          <Shield className="w-4 h-4 text-[#F97316]" /> Active Session & RBAC Profile
        </div>
        <p><strong>Signed in as:</strong> {user?.fullName} ({user?.email})</p>
        <p><strong>Role:</strong> {user?.role}</p>
        <p className="text-[#86695A] pt-1">
          All authorization checks, salary redactions, and approval gates are enforced server-side on the NestJS API.
        </p>
      </div>
    </div>
  );
};
