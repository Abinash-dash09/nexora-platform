import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { SearchCode, AlertCircle, CheckCircle2, FolderPlus } from 'lucide-react';
import { api } from '../services/api';

export const SherlockPage: React.FC = () => {
  const [createdCaseMsg, setCreatedCaseMsg] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['sherlock-patterns'],
    queryFn: async () => (await api.get('/sherlock/patterns')).data,
  });

  const createCaseMut = useMutation({
    mutationFn: (p: any) =>
      api.post('/sherlock/create-case', {
        title: p.title,
        suspectedRootCause: p.suspectedRootCause,
        affectedCount: p.affectedEmployeesCount,
        location: p.affectedLocations?.[0],
      }),
    onSuccess: (res) => {
      setCreatedCaseMsg(`Resolution case ${res.data.caseNumber} created and logged to Audit Trail.`);
    },
  });

  return (
    <div className="space-y-6">
      <div className="nexora-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#1F1A17] text-white">
            <SearchCode className="w-5 h-5 text-[#F97316]" />
          </div>
          <div>
            <h2 className="text-sm font-bold">NEXORA Sherlock — Root Cause Intelligence</h2>
            <p className="text-xs text-[#86695A]">
              Deterministic clustering + Gemini explanation · Open Exceptions Analyzed: {data?.totalOpenExceptions ?? '—'}
            </p>
          </div>
        </div>
        <button onClick={() => refetch()} className="nexora-btn-primary text-xs">
          Re-scan Operational Patterns
        </button>
      </div>

      {createdCaseMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{createdCaseMsg}</span>
        </div>
      )}

      {isLoading ? (
        <div className="nexora-card p-6 text-sm text-[#86695A]">Scanning attendance & operational records...</div>
      ) : (
        <div className="space-y-4">
          {data?.patterns?.map((p: any) => (
            <div key={p.id} className="nexora-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F97316]/10 text-[#EA580C] text-xs font-bold">
                      {p.affectedEmployeesCount} Employees Affected
                    </span>
                    <span className="text-xs text-[#86695A]">Confidence: {Math.round(p.confidence * 100)}%</span>
                  </div>
                  <h3 className="text-base font-bold text-[#1F1A17] mt-2">{p.title}</h3>
                  <p className="text-sm text-[#EA580C] font-medium mt-0.5">{p.suspectedRootCause}</p>
                </div>

                <button onClick={() => createCaseMut.mutate(p)} className="nexora-btn-primary text-xs">
                  <FolderPlus className="w-4 h-4" /> Create Resolution Case
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-3.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2]">
                  <div className="font-semibold text-[#1F1A17] mb-1.5">Confirmed Evidence</div>
                  <ul className="space-y-1 text-[#86695A] list-disc pl-4">
                    {p.confirmedEvidence.map((e: string, i: number) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
                <div className="p-3.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2]">
                  <div className="font-semibold text-[#1F1A17] mb-1.5">Statistical Pattern & AI Inference</div>
                  <p className="text-[#86695A] mb-2">{p.statisticalPattern}</p>
                  <p className="text-[#1F1A17]">{p.aiInference}</p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#FFF8F1] border border-[#FDE6D2]">
                  <div className="font-semibold text-[#1F1A17] mb-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600" /> Unverified Hypotheses
                  </div>
                  <ul className="space-y-1 text-[#86695A] list-disc pl-4">
                    {p.unverifiedHypotheses.map((h: string, i: number) => <li key={i}>{h}</li>)}
                  </ul>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#1F1A17] mb-1.5">Recommended Next Steps</div>
                <div className="flex flex-wrap gap-2">
                  {p.recommendedSteps.map((s: string, i: number) => (
                    <span key={i} className="px-3 py-1 rounded-lg bg-[#FFF1E6] text-xs text-[#1F1A17]">
                      {i + 1}. {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
