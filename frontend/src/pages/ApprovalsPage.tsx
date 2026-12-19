import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle, MessageSquare, Inbox } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { EmptyState } from '../components/EmptyState';
import { SkeletonCard } from '../components/Skeleton';

const PRIORITY_BADGE: Record<string, string> = {
  CRITICAL: 'bg-red-500/20 text-red-500 border border-red-500/30',
  HIGH: 'bg-red-500/20 text-red-400 border border-red-500/30',
  MEDIUM: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
  LOW: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
};

function formatKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

function formatValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export const ApprovalsPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');

  const { data: approvals = [], isLoading } = useQuery({
    queryKey: ['approvals', filter],
    queryFn: async () => (await api.get('/approvals', { params: filter === 'ALL' ? {} : { status: filter } })).data,
  });

  const decideMut = useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: string; note?: string }) =>
      api.patch(`/approvals/${id}/decide`, { status, note }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['approvals'] });
      const verb = vars.status === 'APPROVED' ? 'approved' : vars.status === 'REJECTED' ? 'rejected' : 'updated';
      toast.success(`Request ${verb}`);
    },
    onError: () => toast.error('Could not save the decision. Please try again.'),
  });

  const canDecide = user && ['SUPER_ADMIN', 'HR_ADMIN', 'PAYROLL_ADMIN', 'DEPARTMENT_MANAGER'].includes(user.role);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              filter === tab
                ? 'bg-[#F97316] text-white border-[#F97316]'
                : 'bg-black/5 dark:bg-white/5 text-slate-500 dark:text-slate-300 border-black/10 dark:border-white/10 hover:bg-black/10 dark:hover:bg-white/10'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : approvals.length === 0 ? (
          <div className="nexora-card">
            <EmptyState icon={Inbox} title="You're all caught up" hint="No approval requests match this filter." />
          </div>
        ) : (
          approvals.map((ap: any) => (
            <div key={ap.id} className="nexora-card p-5 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30 text-[10px] font-bold uppercase">
                    {ap.requestType.replace(/_/g, ' ')}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase ${PRIORITY_BADGE[ap.priority] || PRIORITY_BADGE.MEDIUM}`}>
                    {ap.priority}
                  </span>
                  <span className="text-xs text-slate-400">{new Date(ap.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-sm font-semibold">{ap.description}</p>
                {ap.relatedEmployee && (
                  <p className="text-xs text-slate-400">
                    Employee: <span className="font-medium text-slate-600 dark:text-slate-200">{ap.relatedEmployee.fullName}</span> ({ap.relatedEmployee.employeeCode})
                  </p>
                )}
                {ap.evidenceJson && typeof ap.evidenceJson === 'object' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {Object.entries(ap.evidenceJson).map(([k, v]) => (
                      <div
                        key={k}
                        className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs flex items-center gap-1.5"
                      >
                        <span className="text-slate-400">{formatKey(k)}:</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-100">{formatValue(v)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {ap.status === 'PENDING' && canDecide ? (
                  <>
                    <button
                      onClick={() => decideMut.mutate({ id: ap.id, status: 'APPROVED', note: 'Approved in Approval Centre' })}
                      className="nexora-btn-primary text-xs py-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => decideMut.mutate({ id: ap.id, status: 'CLARIFICATION_REQUESTED', note: 'Please provide additional details' })}
                      className="nexora-btn-secondary text-xs py-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Clarify
                    </button>
                    <button
                      onClick={() => decideMut.mutate({ id: ap.id, status: 'REJECTED', note: 'Rejected in Approval Centre' })}
                      className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30 text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </>
                ) : (
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                    ap.status === 'APPROVED'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : ap.status === 'REJECTED'
                      ? 'bg-red-500/15 text-red-400 border-red-500/30'
                      : 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                  }`}>
                    {ap.status}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
