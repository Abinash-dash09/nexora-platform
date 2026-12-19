import { ChartReveal } from '../components/ChartReveal';
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { GitCompare, Play, Send, ShieldCheck } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { api } from '../services/api';

export const DigitalTwinPage: React.FC = () => {
  const qc = useQueryClient();
  const [name, setName] = useState('Late Grace Reduction (3 -> 2 Days)');
  const [scenarioType, setScenarioType] = useState<
    'LATE_POLICY' | 'OVERTIME_POLICY' | 'SALARY_INCREMENT' | 'LEAVE_POLICY'
  >('LATE_POLICY');
  const [graceDaysAllowed, setGraceDaysAllowed] = useState(2);
  const [deductionPerExtraLate, setDeductionPerExtraLate] = useState(750);
  const [overtimeMultiplier, setOvertimeMultiplier] = useState(1.75);
  const [incrementPercent, setIncrementPercent] = useState(8);
  const [activeSim, setActiveSim] = useState<any>(null);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  const { data: simulations = [] } = useQuery({
    queryKey: ['simulations'],
    queryFn: async () => {
      const res = (await api.get('/digital-twin/simulations')).data;
      if (res[0] && !activeSim) setActiveSim(res[0]);
      return res;
    },
  });

  const runMut = useMutation({
    mutationFn: () =>
      api.post('/digital-twin/simulate', {
        name,
        scenarioType,
        effectiveDate: '2027-01-01',
        parameters: {
          graceDaysAllowed,
          deductionPerExtraLate,
          overtimeMultiplier,
          incrementPercent,
        },
      }),
    onSuccess: (res) => {
      setActiveSim(res.data);
      setReviewMsg(null);
      qc.invalidateQueries({ queryKey: ['simulations'] });
    },
  });

  const submitMut = useMutation({
    mutationFn: (id: string) => api.post(`/digital-twin/simulations/${id}/submit`),
    onSuccess: () => {
      setReviewMsg(
        'Scenario submitted to Approval Centre for authorized human review. Live payroll remains unchanged.',
      );
      qc.invalidateQueries({ queryKey: ['simulations'] });
    },
  });

  const result = activeSim?.results?.[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Configuration Panel */}
      <div className="nexora-card p-5 space-y-4 h-fit">
        <div className="flex items-center gap-2">
          <GitCompare className="w-5 h-5 text-[#F97316]" />
          <h2 className="text-sm font-bold">Simulation Parameters</h2>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-[#86695A] mb-1">Scenario Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[#86695A] mb-1">Policy Scenario</label>
            <select
              value={scenarioType}
              onChange={(e) => setScenarioType(e.target.value as any)}
              className="w-full px-3 py-2 border rounded-lg bg-white"
            >
              <option value="LATE_POLICY">Late-Coming Policy Change</option>
              <option value="OVERTIME_POLICY">Overtime Multiplier Change</option>
              <option value="SALARY_INCREMENT">Annual Salary Increment</option>
              <option value="LEAVE_POLICY">Unpaid Leave Rule Adjustment</option>
            </select>
          </div>

          {scenarioType === 'LATE_POLICY' && (
            <>
              <div>
                <label className="block text-[#86695A] mb-1">
                  Grace Days Allowed / Month: <strong>{graceDaysAllowed}</strong>
                </label>
                <input
                  type="range"
                  min={0}
                  max={5}
                  value={graceDaysAllowed}
                  onChange={(e) => setGraceDaysAllowed(Number(e.target.value))}
                  className="w-full accent-[#F97316]"
                />
              </div>
              <div>
                <label className="block text-[#86695A] mb-1">Deduction per Extra Late (₹)</label>
                <input
                  type="number"
                  value={deductionPerExtraLate}
                  onChange={(e) => setDeductionPerExtraLate(Number(e.target.value))}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
            </>
          )}

          {scenarioType === 'OVERTIME_POLICY' && (
            <div>
              <label className="block text-[#86695A] mb-1">Overtime Multiplier (x)</label>
              <input
                type="number"
                step="0.25"
                value={overtimeMultiplier}
                onChange={(e) => setOvertimeMultiplier(Number(e.target.value))}
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
          )}

          {scenarioType === 'SALARY_INCREMENT' && (
            <div>
              <label className="block text-[#86695A] mb-1">
                Increment Percentage (%): <strong>{incrementPercent}%</strong>
              </label>
              <input
                type="range"
                min={1}
                max={25}
                value={incrementPercent}
                onChange={(e) => setIncrementPercent(Number(e.target.value))}
                className="w-full accent-[#F97316]"
              />
            </div>
          )}

          <button onClick={() => runMut.mutate()} disabled={runMut.isPending} className="nexora-btn-primary w-full">
            <Play className="w-4 h-4" />
            {runMut.isPending ? 'Calculating...' : 'Run Deterministic Simulation'}
          </button>
        </div>

        {simulations.length > 0 && (
          <div className="pt-4 border-t border-[#FDE6D2]">
            <div className="text-[11px] font-semibold uppercase text-[#86695A] mb-2">Saved Scenarios</div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {simulations.map((s: any) => (
                <button
                  key={s.id}
                  onClick={() => setActiveSim(s)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs ${
                    activeSim?.id === s.id ? 'border-[#F97316] bg-[#F97316]/5 font-semibold' : 'border-[#FDE6D2]'
                  }`}
                >
                  <div>{s.name}</div>
                  <div className="text-[10px] text-[#86695A]">{s.status}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Results Panel */}
      <div className="lg:col-span-2 space-y-6">
        <div className="p-3 rounded-lg bg-[#1F1A17] text-white text-xs flex items-center justify-between">
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F97316]" />
            Deterministic Simulation Sandbox — Live payroll records are never modified.
          </span>
          {activeSim && !activeSim.submittedForReview && (
            <button
              onClick={() => submitMut.mutate(activeSim.id)}
              className="px-3 py-1 rounded bg-[#F97316] hover:bg-[#EA580C] font-medium inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Submit for Human Review
            </button>
          )}
        </div>

        {reviewMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
            {reviewMsg}
          </div>
        )}

        {result ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="nexora-card p-4">
                <div className="text-xs text-[#86695A]">Baseline Payroll</div>
                <div className="text-lg font-bold mt-1">₹{Number(result.baselineTotal).toLocaleString()}</div>
              </div>
              <div className="nexora-card p-4">
                <div className="text-xs text-[#86695A]">Simulated Payroll</div>
                <div className="text-lg font-bold mt-1">₹{Number(result.simulatedTotal).toLocaleString()}</div>
              </div>
              <div className="nexora-card p-4">
                <div className="text-xs text-[#86695A]">Net Difference</div>
                <div
                  className={`text-lg font-bold mt-1 ${Number(result.differenceTotal) < 0 ? 'text-emerald-700' : 'text-[#F97316]'}`}
                >
                  {Number(result.differenceTotal) >= 0 ? '+' : ''}₹{Number(result.differenceTotal).toLocaleString()}
                </div>
              </div>
              <div className="nexora-card p-4">
                <div className="text-xs text-[#86695A]">Affected Employees</div>
                <div className="text-lg font-bold mt-1">{result.affectedCount}</div>
              </div>
            </div>

            <div className="nexora-card p-5">
              <h3 className="text-sm font-semibold mb-3">Department-Level Impact</h3>
              <div className="h-64">
                <ChartReveal>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.departmentImpactJson || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#FDE6D2" />
                      <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip cursor={{ fill: '#F9731614' }} />
                      <Legend />
                      <Bar
                        dataKey="baseline"
                        name="Baseline"
                        fill="#1F1A17"
                        radius={[4, 4, 0, 0]}
                        animationDuration={1100}
                        animationEasing="ease-out"
                      />
                      <Bar
                        dataKey="simulated"
                        name="Simulated"
                        fill="#F97316"
                        radius={[4, 4, 0, 0]}
                        animationBegin={250}
                        animationDuration={1100}
                        animationEasing="ease-out"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartReveal>
              </div>
            </div>

            <div className="nexora-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#FDE6D2] text-sm font-semibold">
                Employee-Level Impact Sample
              </div>
              <div className="overflow-x-auto max-h-72">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#FFF1E6] text-[#86695A]">
                    <tr>
                      <th className="px-3 py-2">Employee</th>
                      <th className="px-3 py-2">Baseline</th>
                      <th className="px-3 py-2">Simulated</th>
                      <th className="px-3 py-2">Diff</th>
                      <th className="px-3 py-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FDE6D2]">
                    {(result.employeeImpactsJson || []).map((e: any) => (
                      <tr key={e.employeeId}>
                        <td className="px-3 py-2 font-medium">
                          {e.fullName} ({e.employeeCode})
                        </td>
                        <td className="px-3 py-2">₹{Number(e.baselineNet).toLocaleString()}</td>
                        <td className="px-3 py-2">₹{Number(e.simulatedNet).toLocaleString()}</td>
                        <td className="px-3 py-2 font-semibold text-[#F97316]">
                          {e.difference >= 0 ? '+' : ''}₹{Number(e.difference).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 text-[#86695A]">{e.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-2.5 bg-[#FFF8F1] border-t border-[#FDE6D2] text-[11px] text-[#86695A]">
                <strong>Limitations:</strong> {result.limitations}
              </div>
            </div>
          </>
        ) : (
          <div className="nexora-card p-10 text-center text-sm text-[#86695A]">
            Configure a policy scenario on the left and click <strong>Run Deterministic Simulation</strong>.
          </div>
        )}
      </div>
    </div>
  );
};
