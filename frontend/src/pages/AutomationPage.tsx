import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Workflow, Play, Plus, Power } from 'lucide-react';
import { api } from '../services/api';

export const AutomationPage: React.FC = () => {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('ATTENDANCE_EXCEPTION_CREATED');

  const { data: rules = [] } = useQuery({
    queryKey: ['automation-rules'],
    queryFn: async () => (await api.get('/automation/rules')).data,
  });

  const { data: executions = [] } = useQuery({
    queryKey: ['automation-execs'],
    queryFn: async () => (await api.get('/automation/executions')).data,
  });

  const createMut = useMutation({
    mutationFn: () =>
      api.post('/automation/rules', {
        name,
        trigger,
        conditionsJson: { severity: 'MEDIUM' },
        actionsJson: { sendReminder: true, notifyManager: true },
        requiresApproval: false,
      }),
    onSuccess: () => {
      setName('');
      qc.invalidateQueries({ queryKey: ['automation-rules'] });
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isEnabled }: { id: string; isEnabled: boolean }) =>
      api.patch(`/automation/rules/${id}/toggle`, { isEnabled }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['automation-rules'] }),
  });

  const execMut = useMutation({
    mutationFn: (id: string) => api.post(`/automation/rules/${id}/execute`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['automation-execs'] }),
  });

  return (
    <div className="space-y-6">
      <div className="nexora-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Workflow className="w-5 h-5 text-[#F97316]" />
          <div>
            <h2 className="text-sm font-bold">Deterministic Automation Centre</h2>
            <p className="text-xs text-[#86695A]">Idempotent rule-based workflows with escalation SLAs and audit logging.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New rule name..."
            className="px-3 py-1.5 border rounded-lg text-xs"
          />
          <select value={trigger} onChange={(e) => setTrigger(e.target.value)} className="px-3 py-1.5 border rounded-lg text-xs bg-white">
            <option value="ATTENDANCE_EXCEPTION_CREATED">Attendance Exception Created</option>
            <option value="LEAVE_PENDING">Leave Pending Approval</option>
            <option value="PAYROLL_EXCEPTION">Payroll Exception</option>
            <option value="GMAIL_RECEIVED">Gmail Request Received</option>
          </select>
          <button onClick={() => createMut.mutate()} disabled={!name.trim()} className="nexora-btn-primary text-xs">
            <Plus className="w-3.5 h-3.5" /> Add Rule
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase text-[#86695A]">Configured Rules ({rules.length})</h3>
          {rules.map((r: any) => (
            <div key={r.id} className="nexora-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">{r.name}</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleMut.mutate({ id: r.id, isEnabled: !r.isEnabled })}
                    className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 ${
                      r.isEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-[#FFF1E6] text-[#86695A]'
                    }`}
                  >
                    <Power className="w-3 h-3" /> {r.isEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button onClick={() => execMut.mutate(r.id)} className="nexora-btn-secondary py-1 px-2.5 text-xs">
                    <Play className="w-3 h-3" /> Test Run
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#86695A]">{r.description}</p>
              <div className="text-[11px] font-mono text-[#F97316]">Trigger: {r.trigger}</div>
            </div>
          ))}
        </div>

        <div className="nexora-card p-5 space-y-3 h-fit">
          <h3 className="text-sm font-semibold">Execution History</h3>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {executions.length === 0 ? (
              <p className="text-xs text-[#86695A]">No rule executions yet. Click Test Run on any rule.</p>
            ) : (
              executions.map((ex: any) => (
                <div key={ex.id} className="p-2.5 rounded bg-[#FFF8F1] border border-[#FDE6D2] text-xs flex justify-between">
                  <div>
                    <div className="font-semibold">{ex.rule?.name}</div>
                    <div className="text-[10px] font-mono text-[#86695A]">{ex.idempotencyKey}</div>
                  </div>
                  <span className="text-emerald-700 font-semibold">{ex.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
