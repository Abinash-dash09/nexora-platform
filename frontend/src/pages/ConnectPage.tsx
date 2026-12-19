import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail, Link2, Sparkles, Send, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';

const SAMPLE_DEMO_EMAILS = [
  {
    sender: 'ananya.emp@nexora-demo.io',
    subject: 'Urgent: Unexpected deduction in December payslip',
    bodyText: 'Hi HR Team, I noticed an unexpected deduction of 4,500 on my December payslip. Could you please review my attendance and payroll record before cutoff?',
  },
  {
    sender: 'rohan.dev@nexora-demo.io',
    subject: 'Request for 4 days Annual Leave in January',
    bodyText: 'Hello HR, I would like to apply for Annual Leave from Jan 12 to Jan 15, 2027 for family travel. My manager has been informed verbally.',
  },
];

export const ConnectPage: React.FC = () => {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [replyDraft, setReplyDraft] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const { data: gmailStatus } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: async () => (await api.get('/gmail/status')).data,
  });

  const { data: messages = [] } = useQuery({
    queryKey: ['gmail-messages', categoryFilter],
    queryFn: async () => (await api.get('/gmail/messages', { params: { category: categoryFilter } })).data,
  });

  const ingestDemoMut = useMutation({
    mutationFn: (sample: any) => api.post('/gmail/demo/ingest', sample),
    onSuccess: (res) => {
      setStatusNotice(`Ingested & classified email -> Linked Case ${res.data.hrCase?.caseNumber || ''}`);
      qc.invalidateQueries({ queryKey: ['gmail-messages'] });
    },
  });

  const replyMut = useMutation({
    mutationFn: ({ id, replyText }: { id: string; replyText: string }) =>
      api.post(`/gmail/messages/${id}/reply`, { replyText }),
    onSuccess: () => {
      setStatusNotice('Authorized email response dispatched and linked HR case resolved.');
      qc.invalidateQueries({ queryKey: ['gmail-messages'] });
    },
  });

  const connectOAuth = async () => {
    const res = await api.get('/gmail/auth-url');
    if (res.data.authUrl) {
      window.open(res.data.authUrl, '_blank');
    } else {
      setStatusNotice(res.data.message);
    }
  };

  const selected = messages.find((m: any) => m.id === selectedId) || messages[0];

  return (
    <div className="space-y-6">
      {/* Gmail Connection Bar */}
      <div className="nexora-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#1F1A17] text-white">
            <Mail className="w-5 h-5 text-[#F97316]" />
          </div>
          <div>
            <div className="text-sm font-bold flex items-center gap-2">
              <span>NEXORA Connect — Gmail Operations Inbox</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-semibold">
                {gmailStatus?.oauthConfigured ? 'OAUTH READY' : 'DEMO INGESTION MODE'}
              </span>
            </div>
            <p className="text-xs text-[#86695A]">
              Account: {gmailStatus?.account?.email || 'hr-ops-demo@nexora.io'} · Last Sync: {gmailStatus?.account?.lastSyncAt ? new Date(gmailStatus.account.lastSyncAt).toLocaleTimeString() : 'Ready'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={connectOAuth} className="nexora-btn-secondary text-xs">
            <Link2 className="w-3.5 h-3.5" /> Connect Gmail (OAuth 2.0)
          </button>
          <button onClick={() => ingestDemoMut.mutate(SAMPLE_DEMO_EMAILS[0])} disabled={ingestDemoMut.isPending} className="nexora-btn-primary text-xs">
            <Sparkles className="w-3.5 h-3.5" /> Ingest Sample Payroll Email (Demo)
          </button>
          <button onClick={() => ingestDemoMut.mutate(SAMPLE_DEMO_EMAILS[1])} disabled={ingestDemoMut.isPending} className="nexora-btn-secondary text-xs">
            Ingest Sample Leave Email (Demo)
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Unified Inbox Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="nexora-card p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'Payroll Issue', 'Leave Request', 'Attendance Issue'].map((c) => (
              <button
                key={c}
                onClick={() => setCategoryFilter(c)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                  categoryFilter === c ? 'bg-[#1F1A17] text-white' : 'bg-[#FFF1E6] text-[#86695A]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-xs text-[#86695A] py-8 text-center">No emails ingested yet. Click a Demo Ingest button above.</p>
            ) : (
              messages.map((m: any) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelectedId(m.id);
                    setReplyDraft(m.suggestedReply || '');
                  }}
                  className={`w-full text-left p-3 rounded-lg border text-xs transition-colors ${
                    selected?.id === m.id ? 'border-[#F97316] bg-[#F97316]/5' : 'border-[#FDE6D2] hover:bg-[#FFF8F1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1F1A17] truncate">{m.subject}</span>
                    {m.isDemoData && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">DEMO</span>}
                  </div>
                  <div className="text-[#86695A] mt-0.5 truncate">{m.sender}</div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-[#FFF1E6] text-[10px] font-medium">{m.category}</span>
                    <span className="text-[10px] text-[#F97316] font-semibold">{m.hrCase?.caseNumber}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="nexora-card p-5 lg:col-span-2">
          {selected ? (
            <div className="space-y-4">
              <div className="border-b border-[#FDE6D2] pb-3 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold">{selected.subject}</h3>
                  <p className="text-xs text-[#86695A] mt-0.5">
                    From: {selected.sender} · Linked Case: <strong className="text-[#F97316]">{selected.hrCase?.caseNumber}</strong>
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#FFF1E6] text-xs font-semibold">{selected.status}</span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2] text-xs space-y-1.5">
                <div className="font-semibold text-[#1F1A17]">AI Classification & Summary</div>
                <p className="text-[#86695A]">{selected.aiSummary}</p>
              </div>

              <div className="p-4 rounded-lg border border-[#FDE6D2] text-sm whitespace-pre-wrap">
                {selected.bodyText}
              </div>

              <div className="space-y-2 pt-2 border-t border-[#FDE6D2]">
                <label className="block text-xs font-semibold text-[#1F1A17]">Suggested Response (Requires Human Authorization)</label>
                <textarea
                  rows={4}
                  value={replyDraft || selected.suggestedReply || ''}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-xs"
                />
                <div className="flex justify-end">
                  <button
                    onClick={() => replyMut.mutate({ id: selected.id, replyText: replyDraft || selected.suggestedReply || '' })}
                    disabled={selected.status === 'REPLIED' || replyMut.isPending}
                    className="nexora-btn-primary text-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {selected.status === 'REPLIED' ? 'Authorized & Sent' : 'Authorize & Send Reply'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-[#86695A]">Select an email from the inbox to view AI extraction and linked HR case.</div>
          )}
        </div>
      </div>
    </div>
  );
};
