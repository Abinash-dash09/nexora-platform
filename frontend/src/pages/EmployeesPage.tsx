import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Plus, UserX, Eye, X, Lock, Download, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SkeletonRows } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';

export const EmployeesPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [departmentId, setDepartmentId] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', designation: '', departmentId: '', locationId: '', shiftId: '', baseSalary: 65000 });

  const { data: meta } = useQuery({
    queryKey: ['emp-meta'],
    queryFn: async () => (await api.get('/employees/metadata')).data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['employees', search, departmentId, page],
    queryFn: async () =>
      (await api.get('/employees', { params: { search, departmentId: departmentId || undefined, page, limit: 15 } })).data,
  });

  const { data: profile } = useQuery({
    queryKey: ['employee', selectedId],
    queryFn: async () => (await api.get(`/employees/${selectedId}`)).data,
    enabled: Boolean(selectedId),
  });

  const createMut = useMutation({
    mutationFn: (payload: any) => api.post('/employees', payload),
    onSuccess: () => {
      setShowAdd(false);
      qc.invalidateQueries({ queryKey: ['employees'] });
    },
  });

  const deactivateMut = useMutation({
    mutationFn: (id: string) => api.delete(`/employees/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });

  const canManage = user?.role === 'SUPER_ADMIN' || user?.role === 'HR_ADMIN';

  const exportCsv = () => {
    if (!data?.items?.length) return;
    const rows = [
      ['Code', 'Name', 'Email', 'Department', 'Location', 'Status'],
      ...data.items.map((e: any) => [e.employeeCode, e.fullName, e.email, e.department?.name, e.location?.city, e.employmentStatus]),
    ];
    const blob = new Blob([rows.map((r: any[]) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nexora-employees.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Employees</h1>
        <div className="flex items-center gap-2">
          <button onClick={exportCsv} className="nexora-btn-secondary text-xs">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          {canManage && (
            <button
              onClick={() => {
                setForm({
                  fullName: '',
                  email: '',
                  designation: 'Software Engineer',
                  departmentId: meta?.departments?.[0]?.id || '',
                  locationId: meta?.locations?.[0]?.id || '',
                  shiftId: meta?.shifts?.[0]?.id || '',
                  baseSalary: 65000,
                });
                setShowAdd(true);
              }}
              className="nexora-btn-primary text-xs"
            >
              <Plus className="w-4 h-4" /> Add Employee
            </button>
          )}
        </div>
      </div>

      <div className="nexora-card overflow-hidden">
        <div className="p-4 border-b border-black/5 dark:border-white/10 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-xl px-3 py-2 w-64">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by name or ID"
              className="bg-transparent text-xs outline-none w-full border-none"
            />
          </div>
          <select
            value={departmentId}
            onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-xl border text-xs"
          >
            <option value="">All departments</option>
            {meta?.departments?.map((d: any) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Shift</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Salary</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {isLoading ? (
                <SkeletonRows rows={7} cols={7} />
              ) : data?.items?.map((emp: any) => {
                const initials = emp.fullName.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();
                return (
                  <tr key={emp.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                          {initials}
                        </div>
                        <div>
                          <div className="font-semibold text-sm">{emp.fullName}</div>
                          <div className="text-[11px] text-slate-400">{emp.employeeCode} · {emp.designation}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{emp.department?.name}</td>
                    <td className="px-4 py-3">{emp.location?.city}</td>
                    <td className="px-4 py-3 text-slate-400">{emp.shift?.name?.split(' ')[0]}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 ${
                        emp.employmentStatus === 'ACTIVE'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-amber-500/15 text-amber-500'
                      }`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {emp.employmentStatus === 'ACTIVE' ? 'Active' : emp.employmentStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {emp.salaryRestricted ? (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Lock className="w-3 h-3" /> Restricted
                        </span>
                      ) : (
                        `₹${Number(emp.baseSalary).toLocaleString()}`
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button onClick={() => setSelectedId(emp.id)} className="nexora-btn-secondary py-1 px-2.5 text-xs">
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      {canManage && emp.employmentStatus === 'ACTIVE' && (
                        <button onClick={() => deactivateMut.mutate(emp.id)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10">
                          <UserX className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!isLoading && data?.items?.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Users}
                      title="No employees found"
                      hint="Try a different search or department filter."
                      action={{ label: 'Clear search', onClick: () => { setSearch(''); setDepartmentId(''); } }}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {data && (
          <div className="px-4 py-3 border-t border-black/5 dark:border-white/10 flex items-center justify-between text-xs text-slate-400">
            <span>Showing page {data.page} of {data.totalPages} ({data.total} total)</span>
            <div className="space-x-2">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="nexora-btn-secondary py-1 px-3 text-xs">Prev</button>
              <button disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} className="nexora-btn-secondary py-1 px-3 text-xs">Next</button>
            </div>
          </div>
        )}
      </div>

      {selectedId && profile && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="w-full max-w-lg nexora-card rounded-none h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-4">
              <div>
                <h3 className="text-lg font-bold">{profile.fullName}</h3>
                <p className="text-xs text-slate-400">{profile.employeeCode} · {profile.designation}</p>
              </div>
              <button onClick={() => setSelectedId(null)} className="p-1.5 rounded-lg hover:bg-black/5">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                <div className="text-slate-400">Department</div>
                <div className="font-semibold mt-0.5">{profile.department?.name}</div>
              </div>
              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                <div className="text-slate-400">Location</div>
                <div className="font-semibold mt-0.5">{profile.location?.name}</div>
              </div>
              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                <div className="text-slate-400">Shift</div>
                <div className="font-semibold mt-0.5">{profile.shift?.name}</div>
              </div>
              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5">
                <div className="text-slate-400">Base Salary</div>
                <div className="font-semibold mt-0.5">
                  {profile.salaryRestricted ? 'Restricted' : `₹${Number(profile.baseSalary).toLocaleString()}`}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="nexora-card max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Add New Employee</h3>
              <button onClick={() => setShowAdd(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 text-sm">
              <input placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-xl" />
              <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border rounded-xl" />
              <input placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full px-3 py-2 border rounded-xl" />
              <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="w-full px-3 py-2 border rounded-xl">
                {meta?.departments?.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })} className="w-full px-3 py-2 border rounded-xl">
                {meta?.locations?.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowAdd(false)} className="nexora-btn-secondary">Cancel</button>
              <button onClick={() => createMut.mutate(form)} className="nexora-btn-primary">Create Employee</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
