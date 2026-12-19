import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const LeavePage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('2026-12-28');
  const [endDate, setEndDate] = useState('2026-12-29');
  const [reason, setReason] = useState('');

  const { data: types = [] } = useQuery({
    queryKey: ['leave-types'],
    queryFn: async () => {
      const res = (await api.get('/leave/types')).data;
      if (res[0] && !leaveTypeId) setLeaveTypeId(res[0].id);
      return res;
    },
  });

  const { data: balances = [] } = useQuery({
    queryKey: ['leave-balances'],
    queryFn: async () => (await api.get('/leave/balances')).data,
  });

  const { data: requests = [] } = useQuery({
    queryKey: ['leave-requests'],
    queryFn: async () => (await api.get('/leave/requests')).data,
  });

  const applyMut = useMutation({
    mutationFn: () => api.post('/leave/apply', { leaveTypeId, startDate, endDate, reason }),
    onSuccess: () => {
      setReason('');
      qc.invalidateQueries({ queryKey: ['leave-requests'] });
      qc.invalidateQueries({ queryKey: ['leave-balances'] });
    },
  });

  const decideMut = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'APPROVED' | 'REJECTED' }) =>
      api.patch(`/leave/requests/${id}/decide`, { decision }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leave-requests'] });
      qc.invalidateQueries({ queryKey: ['leave-balances'] });
    },
  });

  const canApprove = user && ['SUPER_ADMIN', 'HR_ADMIN', 'DEPARTMENT_MANAGER'].includes(user.role);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Leave management</h1>
        <p className="text-xs text-slate-400 mt-0.5">All leave requests · Balances & approvals</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {balances.map((b: any) => (
          <div key={b.id} className="nexora-card p-4">
            <div className="text-xs text-slate-400">{b.leaveType?.name}</div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold">{b.available}</span>
              <span className="text-xs text-slate-400">of {b.allocated} days left</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="nexora-card p-5 space-y-4 h-fit">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <CalendarPlus className="w-4 h-4 text-[#F97316]" /> Apply for Leave
          </h2>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Leave Type</label>
              <select value={leaveTypeId} onChange={(e) => setLeaveTypeId(e.target.value)} className="w-full px-3 py-2 border rounded-xl">
                {types.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-400 mb-1">Start Date</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">End Date</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
              </div>
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Reason</label>
              <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Brief reason..." className="w-full px-3 py-2 border rounded-xl" />
            </div>
            <button
              onClick={() => applyMut.mutate()}
              disabled={!leaveTypeId || !reason.trim() || applyMut.isPending}
              className="nexora-btn-primary w-full"
            >
              Submit Leave Request
            </button>
          </div>
        </div>

        <div className="nexora-card lg:col-span-2 overflow-hidden">
          <div className="px-4 py-3 border-b border-black/5 dark:border-white/10 font-semibold text-sm">Leave Requests</div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Leave type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Status</th>
                  {canApprove && <th className="px-4 py-3 text-right">Review</th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {requests.map((r: any) => {
                  const initials = (r.employee?.fullName || 'NX').split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();
                  return (
                    <tr key={r.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white flex items-center justify-center text-[10px] font-bold">
                            {initials}
                          </div>
                          <div>
                            <div className="font-semibold">{r.employee?.fullName}</div>
                            <div className="text-[10px] text-slate-400">{r.employee?.employeeCode}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">{r.leaveType?.name} ({r.daysCount}d)</td>
                      <td className="px-4 py-3 text-slate-400">
                        {new Date(r.startDate).toISOString().slice(0, 10)} → {new Date(r.endDate).toISOString().slice(0, 10)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 ${
                          r.status === 'APPROVED' ? 'bg-emerald-500/15 text-emerald-500' :
                          r.status === 'REJECTED' ? 'bg-red-500/15 text-red-500' : 'bg-amber-500/15 text-amber-500'
                        }`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {r.status}
                        </span>
                      </td>
                      {canApprove && (
                        <td className="px-4 py-3 text-right space-x-1">
                          {r.status === 'PENDING' && (
                            <>
                              <button onClick={() => decideMut.mutate({ id: r.id, decision: 'APPROVED' })} className="p-1.5 text-emerald-500 hover:bg-emerald-500/10 rounded-lg">
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button onClick={() => decideMut.mutate({ id: r.id, decision: 'REJECTED' })} className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg">
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
