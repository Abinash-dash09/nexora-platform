import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, CheckCircle2, AlertTriangle, Wallet } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const PayrollPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isAdmin = user && ['SUPER_ADMIN', 'PAYROLL_ADMIN', 'HR_ADMIN'].includes(user.role);

  const { data: summary } = useQuery({
    queryKey: ['payroll-summary'],
    queryFn: async () => (await api.get('/payroll/summary')).data,
    enabled: Boolean(isAdmin),
  });

  const { data: records = [] } = useQuery({
    queryKey: ['payroll-records'],
    queryFn: async () => (await api.get('/payroll/records')).data,
  });

  const { data: exceptions = [] } = useQuery({
    queryKey: ['payroll-exceptions'],
    queryFn: async () => (await api.get('/payroll/exceptions')).data,
    enabled: Boolean(isAdmin),
  });

  const approveMut = useMutation({
    mutationFn: (id: string) => api.patch(`/payroll/records/${id}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll-records'] });
      qc.invalidateQueries({ queryKey: ['payroll-summary'] });
    },
  });

  const resolveExMut = useMutation({
    mutationFn: (id: string) => api.patch(`/payroll/exceptions/${id}/resolve`, { note: 'Verified and cleared by Payroll Admin' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll-exceptions'] });
      qc.invalidateQueries({ queryKey: ['payroll-summary'] });
    },
  });

  const canApprove = user && ['SUPER_ADMIN', 'PAYROLL_ADMIN'].includes(user.role);

  return (
    <div className="space-y-6">
      {isAdmin && summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="nexora-card p-4">
            <div className="text-xs text-[#86695A]">Pay Period</div>
            <div className="text-xl font-bold mt-1">{summary.periodLabel}</div>
          </div>
          <div className="nexora-card p-4">
            <div className="text-xs text-[#86695A]">Records Validated</div>
            <div className="text-xl font-bold mt-1">{summary.validatedCount} / {summary.totalRecords}</div>
          </div>
          <div className="nexora-card p-4">
            <div className="text-xs text-[#86695A]">Flagged Records</div>
            <div className="text-xl font-bold mt-1 text-[#F97316]">{summary.flaggedRecords}</div>
          </div>
          <div className="nexora-card p-4">
            <div className="text-xs text-[#86695A]">Critical Issues</div>
            <div className="text-xl font-bold mt-1 text-red-600">{summary.criticalExceptions}</div>
          </div>
          <div className="nexora-card p-4">
            <div className="text-xs text-[#86695A]">Preflight Status</div>
            <div className="text-sm font-bold mt-2 text-[#1F1A17]">{summary.validationStatus}</div>
          </div>
        </div>
      )}

      {isAdmin && exceptions.length > 0 && (
        <div className="nexora-card p-5 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#F97316]" /> Payroll Preflight Exceptions
          </h2>
          <div className="space-y-2.5">
            {exceptions.map((ex: any) => (
              <div key={ex.id} className="p-3 rounded-lg border border-[#FDE6D2] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold">{ex.severity}</span>
                    <span className="text-xs font-semibold">{ex.employee?.fullName} ({ex.employee?.employeeCode})</span>
                    <span className="text-xs text-[#86695A]">· {ex.type}</span>
                  </div>
                  <p className="text-xs text-[#86695A] mt-1">{ex.description}</p>
                  {ex.expectedValue && (
                    <p className="text-[11px] text-[#86695A] mt-0.5">
                      Expected: <strong>{ex.expectedValue}</strong> · Actual: <strong className="text-red-600">{ex.actualValue}</strong>
                    </p>
                  )}
                </div>
                {ex.status === 'OPEN' && canApprove ? (
                  <button onClick={() => resolveExMut.mutate(ex.id)} className="nexora-btn-secondary text-xs">
                    Resolve Exception
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-emerald-700">{ex.status}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="nexora-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#FDE6D2] flex items-center justify-between">
          <span className="font-semibold text-sm flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#F97316]" /> Payroll Records (2026-12)
          </span>
          <span className="text-xs text-[#86695A]">Deterministic backend calculations · Authorized approval required</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FFF1E6] text-[#86695A]">
              <tr>
                <th className="px-4 py-2.5">Employee</th>
                <th className="px-4 py-2.5">Gross</th>
                <th className="px-4 py-2.5">Deductions</th>
                <th className="px-4 py-2.5">Net Pay</th>
                <th className="px-4 py-2.5">Status</th>
                {canApprove && <th className="px-4 py-2.5 text-right">Authorization</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FDE6D2]">
              {records.map((r: any) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-medium">{r.employee?.fullName} ({r.employee?.employeeCode})</td>
                  <td className="px-4 py-2.5">₹{Number(r.grossSalary).toLocaleString()}</td>
                  <td className="px-4 py-2.5">₹{Number(r.totalDeductions).toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-semibold">₹{Number(r.netSalary).toLocaleString()}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${
                      r.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' :
                      r.status === 'FLAGGED' ? 'bg-red-50 text-red-700' : 'bg-[#FFF1E6] text-[#1F1A17]'
                    }`}>
                      {r.status === 'FLAGGED' && <AlertTriangle className="w-3 h-3" />}
                      {r.status}
                    </span>
                  </td>
                  {canApprove && (
                    <td className="px-4 py-2.5 text-right">
                      {r.status !== 'APPROVED' ? (
                        <button onClick={() => approveMut.mutate(r.id)} className="nexora-btn-primary py-1 px-2.5 text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Authorize
                        </button>
                      ) : (
                        <span className="text-emerald-700 font-medium">Authorized</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
