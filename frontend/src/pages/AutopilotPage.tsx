import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bot, Play, Pause, CheckCircle2, Send, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const AUTONOMY_LEVELS = [
  { value: 'LEVEL_1_OBSERVE', label: 'Level 1 — Observe', desc: 'Identify issues and recommend actions only' },
  { value: 'LEVEL_2_ASSIST', label: 'Level 2 — Assist', desc: 'Prepare investigation summaries & communication drafts' },
  { value: 'LEVEL_3_CONTROLLED_EXECUTION', label: 'Level 3 — Controlled Execution', desc: 'Execute low-risk reminders & task creation' },
  { value: 'LEVEL_4_HUMAN_APPROVAL', label: 'Level 4 — Human Approval Required', desc: 'Explicit human approval required for sensitive actions' },
];

export const AutopilotPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [responseDrafts, setResponseDrafts] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['autopilot-overview'],
    queryFn: async () => (await api.get('/autopilot/overview')).data,
  });

  const configMut = useMutation({
    mutationFn: (payload: any) => api.patch('/autopilot/config', payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['autopilot-overview'] }),
  });

  const runCycleMut = useMutation({
    mutationFn: () => api.post('/autopilot/monitor/run'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['autopilot-overview'] }),
  });

  const respondMut = useMutation({
    mutationFn: ({ id, responseText }: { id: string; responseText: string }) =>
      api.post(`/autopilot/cases/${id}/respond`, { responseText }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['autopilot-overview'] }),
  });

  const resolveMut = useMutation({
    mutationFn: (id: string) => api.patch(`/autopilot/cases/${id}/resolve`, { resolutionNotes: 'Authorized resolution completed in Autopilot' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['autopilot-overview'] }),
  });

  const canConfigure = user && ['SUPER_ADMIN', 'HR_ADMIN'].includes(user.role);
  const canResolve = user && ['SUPER_ADMIN', 'HR_ADMIN', 'DEPARTMENT_MANAGER', 'PAYROLL_ADMIN'].includes(user.role);

  if (isLoading || !data) {
    return <div className="nexora-card p-6 text-sm text-[#86695A]">Loading NEXORA Autopilot...</div>;
  }

  const { config, cases, executions } = data;

  return (
    <div className="space-y-6">
      {/* Agent Control Bar */}
      <div className="nexora-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#1F1A17] text-white">
            <Bot className="w-5 h-5 text-[#F97316]" />
          </div>
          <div>
            <h2 className="text-sm font-bold">NEXORA Autopilot Engine</h2>
            <p className="text-xs text-[#86695A]">
              Monitoring: <strong className={config.monitoringEnabled ? 'text-emerald-700' : 'text-amber-700'}>
                {config.monitoringEnabled ? 'ACTIVE' : 'PAUSED'}
              </strong> · Escalation SLA: {config.escalationHours}h
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canConfigure && (
            <>
              <select
                value={config.autonomyLevel}
                onChange={(e) => configMut.mutate({ ...config, autonomyLevel: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#FDE6D2] text-xs font-medium bg-white"
              >
                {AUTONOMY_LEVELS.map((lvl) => (
                  <option key={lvl.value} value={lvl.value}>{lvl.label}</option>
                ))}
              </select>

              <button
                onClick={() => configMut.mutate({ ...config, monitoringEnabled: !config.monitoringEnabled })}
                className="nexora-btn-secondary text-xs"
              >
                {config.monitoringEnabled ? <><Pause className="w-3.5 h-3.5" /> Pause Monitoring</> : <><Play className="w-3.5 h-3.5" /> Resume Monitoring</>}
              </button>
            </>
          )}

          {canResolve && (
            <button onClick={() => runCycleMut.mutate()} disabled={runCycleMut.isPending} className="nexora-btn-primary text-xs">
              <Play className="w-3.5 h-3.5" />
              {runCycleMut.isPending ? 'Investigating...' : 'Run Monitoring & Investigation Cycle'}
            </button>
          )}
        </div>
      </div>

      {/* Active Investigations & Cases */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#86695A]">
            Investigations & Cases ({cases.length})
          </h3>
          {cases.map((c: any) => {
            const inv = c.investigations?.[0];
            return (
              <div key={c.id} className="nexora-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-[#F97316] font-semibold">{c.caseNumber}</span>
                    <h4 className="text-sm font-bold text-[#1F1A17]">{c.title}</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#FFF1E6] text-[10px] font-bold">{c.priority}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      c.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                    }`}>{c.status.replace(/_/g, ' ')}</span>
                  </div>
                </div>

                <p className="text-xs text-[#86695A]">{c.description}</p>

                {inv && (
                  <div className="p-3.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#1F1A17]">AI Investigation Summary (Confidence: {Math.round(inv.confidence * 100)}%)</span>
                      <span className="text-[11px] text-[#86695A]">{inv.agentName}</span>
                    </div>
                    <p className="text-[#1F1A17]">{inv.summary}</p>
                    {inv.evidence?.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {inv.evidence.map((ev: any) => (
                          <span key={ev.id} className="px-2 py-0.5 rounded bg-white border border-[#FDE6D2] text-[11px]">
                            ✓ {ev.title} ({ev.source})
                          </span>
                        ))}
                      </div>
                    )}
                    {inv.suggestedMessage && (
                      <div className="mt-2 p-2.5 rounded bg-white border border-[#FDE6D2]">
                        <div className="text-[10px] font-semibold uppercase text-[#F97316] mb-1">Suggested Clarification Draft</div>
                        <p className="text-xs text-[#1F1A17]">{inv.suggestedMessage}</p>
                      </div>
                    )}
                    {inv.employeeResponse && (
                      <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <strong>Employee Response:</strong> {inv.employeeResponse}
                      </div>
                    )}
                  </div>
                )}

                {c.status !== 'RESOLVED' && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <input
                      value={responseDrafts[c.id] || ''}
                      onChange={(e) => setResponseDrafts({ ...responseDrafts, [c.id]: e.target.value })}
                      placeholder="Record employee clarification (e.g. Left office at 18:15, forgot badge)..."
                      className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-[#FDE6D2] text-xs"
                    />
                    <button
                      onClick={() => respondMut.mutate({ id: c.id, responseText: responseDrafts[c.id] || 'Confirmed shift exit at 18:15.' })}
                      className="nexora-btn-secondary text-xs py-1.5"
                    >
                      <Send className="w-3.5 h-3.5" /> Record Response & Request Review
                    </button>
                    {canResolve && (
                      <button onClick={() => resolveMut.mutate(c.id)} className="nexora-btn-primary text-xs py-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Authorize & Resolve
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Agent Execution Timeline */}
        <div className="nexora-card p-5 h-fit space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F97316]" /> Agent Execution Log
          </h3>
          <div className="space-y-2.5 max-h-[600px] overflow-y-auto">
            {executions.map((ex: any) => (
              <div key={ex.id} className="p-2.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2] text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span>{ex.agentRole}</span>
                  <span className="text-[10px] text-[#F97316]">{ex.status}</span>
                </div>
                <div className="text-[#86695A] mt-0.5">{ex.workflowName}</div>
                <div className="text-[10px] text-[#86695A] mt-1">{new Date(ex.executedAt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
