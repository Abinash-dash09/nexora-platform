import { ChartReveal } from '../components/ChartReveal';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../services/api';

export const ReportsPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => (await api.get('/dashboard/reports')).data,
  });

  const exportCsv = () => {
    if (!data?.departments) return;
    const rows = [
      ['Department', 'Employees', 'HR Cases'],
      ...data.departments.map((d: any) => [d.name, d.employees, d.cases]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nexora-workforce-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading || !data) {
    return <div className="nexora-card p-6 text-sm text-[#86695A]">Loading reports...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="nexora-card p-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold">Workforce & Operational Analytics</h2>
          <p className="text-xs text-[#86695A]">Live metrics aggregated directly from PostgreSQL records.</p>
        </div>
        <button onClick={exportCsv} className="nexora-btn-primary text-xs">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="nexora-card p-5">
          <h3 className="text-sm font-semibold mb-3">Attendance Breakdown by Status</h3>
          <div className="h-64">
            <ChartReveal>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.attendanceByStatus}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#FDE6D2" />
                  <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip cursor={{ fill: '#F9731614' }} />
                  <Bar
                    dataKey="count"
                    fill="#1F1A17"
                    radius={[4, 4, 0, 0]}
                    animationDuration={1200}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartReveal>
          </div>
        </div>

        <div className="nexora-card p-5">
          <h3 className="text-sm font-semibold mb-3">Exceptions by Type</h3>
          <div className="h-64">
            <ChartReveal>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.exceptionsByType}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#FDE6D2" />
                  <XAxis dataKey="type" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip cursor={{ fill: '#F9731614' }} />
                  <Bar
                    dataKey="count"
                    fill="#F97316"
                    radius={[4, 4, 0, 0]}
                    animationBegin={200}
                    animationDuration={1200}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartReveal>
          </div>
        </div>
      </div>
    </div>
  );
};
