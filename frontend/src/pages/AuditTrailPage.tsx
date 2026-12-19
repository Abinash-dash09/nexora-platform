import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { api } from '../services/api';

export const AuditTrailPage: React.FC = () => {
  const [actionFilter, setActionFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', actionFilter],
    queryFn: async () => (await api.get('/audit', { params: { action: actionFilter || undefined, limit: 80 } })).data,
  });

  return (
    <div className="space-y-4">
      <div className="nexora-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#F97316]" />
          <div>
            <h2 className="text-sm font-bold">Immutable Audit Trail</h2>
            <p className="text-xs text-[#86695A]">Append-only record of all human decisions, AI investigations, and system events.</p>
          </div>
        </div>
        <input
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          placeholder="Filter by action (e.g. LOGIN, PAYROLL, CASE)..."
          className="px-3 py-2 border rounded-lg text-xs w-64"
        />
      </div>

      <div className="nexora-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FFF1E6] text-[#86695A]">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Reason / Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FDE6D2]">
              {isLoading ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-[#86695A]">Loading audit logs...</td></tr>
              ) : data?.items?.map((log: any) => (
                <tr key={log.id} className="hover:bg-[#FFF8F1]">
                  <td className="px-4 py-2.5 whitespace-nowrap text-[#86695A]">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-medium">{log.actorEmail}</td>
                  <td className="px-4 py-2.5">{log.actorRole}</td>
                  <td className="px-4 py-2.5 font-mono text-[#EA580C]">{log.action}</td>
                  <td className="px-4 py-2.5">{log.entityType}</td>
                  <td className="px-4 py-2.5 text-[#86695A] max-w-xs truncate">{log.reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
