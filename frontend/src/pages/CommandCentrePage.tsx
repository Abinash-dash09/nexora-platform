import { ChartReveal } from '../components/ChartReveal';
import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  Users,
  UserCheck,
  UserX,
  CalendarClock,
  AlertTriangle,
  Wallet,
  CheckSquare,
  Bot,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  ReferenceDot,
} from 'recharts';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { CountUp } from '../components/CountUp';
import { SkeletonCard } from '../components/Skeleton';
import {
  DateCalendarDropdown,
  LocationDropdown,
  formatDisplayDate,
  getTodayIso,
} from '../components/OverviewFilters';

const DONUT_COLORS = ['#F97316', '#FB923C', '#EA580C', '#FDBA74', '#C2410C', '#FED7AA'];

export const CommandCentrePage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayIso = getTodayIso();

  const locationId = searchParams.get('locationId') || '';
  const selectedDate = searchParams.get('date') || todayIso;
  const [donutMode, setDonutMode] = useState<'location' | 'department' | null>(null);

  const updateFilter = (next: { locationId?: string; date?: string }) => {
    const params = new URLSearchParams(searchParams);
    const nextLoc = next.locationId !== undefined ? next.locationId : locationId;
    const nextDate = next.date !== undefined ? next.date : selectedDate;

    if (nextLoc) params.set('locationId', nextLoc);
    else params.delete('locationId');

    if (nextDate && nextDate !== todayIso) params.set('date', nextDate);
    else params.delete('date');

    setSearchParams(params, { replace: true });
    if (next.locationId !== undefined) {
      setDonutMode(null);
    }
  };

  const hasActiveFilter = Boolean(locationId) || selectedDate !== todayIso;

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['command-centre', locationId || 'all', selectedDate],
    queryFn: async () =>
      (
        await api.get('/dashboard/command-centre', {
          params: {
            locationId: locationId || undefined,
            date: selectedDate || undefined,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
  });

  const decideMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      api.patch(`/approvals/${id}/decide`, {
        status,
        note: 'Decided from Overview',
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['command-centre'] }),
  });

  const locations = data?.locations || [];
  const activeLocation = locations.find((l: any) => l.id === locationId);
  const trendData: Array<{
    isoDate: string;
    day: string;
    rate: number;
    present: number;
    total: number;
    hasData: boolean;
  }> = data?.attendanceTrend || [];

  const yDomainMin = useMemo(() => {
    const logged = trendData.filter((d) => d.hasData);
    if (logged.length === 0) return 0;
    const minRate = Math.min(...logged.map((d) => d.rate));
    return minRate >= 80 ? 80 : 0;
  }, [trendData]);

  const effectiveDonutMode: 'location' | 'department' =
    donutMode ?? (locationId ? 'department' : 'location');

  const donutData = useMemo(() => {
    if (!data) return [];
    if (effectiveDonutMode === 'department') {
      return (data.departmentDistribution || []).filter((d: any) => d.count > 0);
    }
    return data.cityDistribution || [];
  }, [data, effectiveDonutMode]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="nexora-card p-6 text-sm text-red-500">
        Unable to load Workforce Overview metrics. Please verify backend and PostgreSQL are running.
      </div>
    );
  }

  const isViewingToday = selectedDate === todayIso;
  const activeDeptCount = (data.departmentDistribution || []).filter((d: any) => d.count > 0).length;
  const deptSparkline = (data.departmentDistribution || []).map((d: any, i: number) => ({
    i,
    v: d.count,
  }));
  const presentSparkline = trendData.slice(-7).map((d, i) => ({ i, v: d.present }));
  const rateSparkline = trendData.slice(-7).map((d, i) => ({ i, v: d.rate }));
  const absentSparkline = trendData.slice(-7).map((d, i) => ({
    i,
    v: Math.max(0, d.total - d.present),
  }));
  const lastTrendPoint = trendData.length > 0 ? trendData[trendData.length - 1] : null;
  const averageRate = data.attendanceSummary?.averageRate ?? 0;
  const daysWithData = data.attendanceSummary?.daysWithData ?? 0;
  const recordsLoggedOnDate = data.attendanceSummary?.recordsLoggedOnDate ?? 0;

  const heroKpis = [
    {
      label: 'Total employees',
      value: data.kpis.totalEmployees,
      sub: activeLocation
        ? `${activeLocation.city} · ${activeDeptCount} depts`
        : `${activeDeptCount} departments`,
      icon: Users,
      to: '/employees',
      type: 'bars' as const,
      series: deptSparkline.length > 0 ? deptSparkline : [{ i: 0, v: 0 }],
    },
    {
      label: isViewingToday ? 'Present today' : `Present (${formatDisplayDate(selectedDate)})`,
      value: data.kpis.presentToday,
      sub: recordsLoggedOnDate > 0 ? `${recordsLoggedOnDate} records logged` : 'No logs on date',
      icon: UserCheck,
      to: '/attendance',
      type: 'line' as const,
      series: presentSparkline,
    },
    {
      label: 'Pending leave',
      value: data.kpis.pendingLeaves,
      sub: activeLocation ? `Awaiting review · ${activeLocation.city}` : 'Awaiting review',
      icon: CalendarClock,
      to: '/leave',
      type: 'line' as const,
      series: rateSparkline,
    },
    {
      label: 'Absent / Unlogged',
      value: data.kpis.absentToday,
      sub: `${data.kpis.attendanceExceptions} exceptions`,
      icon: UserX,
      to: '/attendance',
      type: 'line' as const,
      series: absentSparkline,
    },
  ];

  const opsKpis = [
    {
      label: 'Attendance Exceptions',
      value: data.kpis.attendanceExceptions,
      icon: AlertTriangle,
      to: '/attendance',
    },
    {
      label: 'Payroll Issues',
      value: data.kpis.payrollIssues,
      icon: Wallet,
      to: '/payroll',
    },
    {
      label: 'Pending Approvals',
      value: data.kpis.pendingApprovals,
      icon: CheckSquare,
      to: '/approvals',
    },
    {
      label: 'Active AI Investigations',
      value: data.kpis.activeInvestigations,
      icon: Bot,
      to: '/autopilot',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Title & Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Workforce overview</h1>
          {isFetching && (
            <Loader2
              className="w-4 h-4 text-[#F97316] animate-spin"
              aria-label="Updating overview metrics"
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => updateFilter({ locationId: '', date: todayIso })}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EA580C] dark:text-[#FB923C] hover:underline px-2 py-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
          <LocationDropdown
            locations={locations}
            value={locationId}
            onChange={(nextLoc) => updateFilter({ locationId: nextLoc })}
          />
          <DateCalendarDropdown
            value={selectedDate}
            onChange={(nextDate) => updateFilter({ date: nextDate })}
          />
          <button onClick={() => navigate('/reports')} className="nexora-btn-primary text-xs py-1.5 px-3.5">
            <Download className="w-3.5 h-3.5" /> Export report
          </button>
        </div>
      </div>

      {/* Top 4 Hero KPI Cards with Mini Charts */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 transition-opacity duration-200 ${
          isFetching ? 'opacity-75' : 'opacity-100'
        }`}
      >
        {heroKpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              onClick={() => navigate(k.to)}
              className="nexora-card p-5 text-left hover:border-[#F97316]/60 transition-all flex flex-col justify-between"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <span className="p-1.5 rounded-lg bg-[#F97316]/15 text-[#F97316]">
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="truncate">{k.label}</span>
                {k.icon === UserCheck && isViewingToday && (
                  <span className="live-dot ml-auto" title="Live" />
                )}
              </div>

              <div className="mt-4 flex items-end justify-between gap-3">
                <div>
                  <div className="text-3xl font-bold tracking-tight">
                    <CountUp value={Number(k.value) || 0} />
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">{k.sub}</div>
                </div>
                <div className="w-20 h-10 shrink-0">
                  <ChartReveal>
                    <ResponsiveContainer width="100%" height="100%">
                      {k.type === 'bars' ? (
                        <BarChart data={k.series}>
                          <Bar dataKey="v" fill="#F97316" radius={[2, 2, 0, 0]} animationDuration={700} />
                        </BarChart>
                      ) : (
                        <LineChart data={k.series}>
                          <Line type="monotone" dataKey="v" stroke="#F97316" strokeWidth={2} dot={false} />
                        </LineChart>
                      )}
                    </ResponsiveContainer>
                  </ChartReveal>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Charts Row: Attendance Trend AreaChart + Workforce Mix Donut */}
      <div
        className={`grid grid-cols-1 lg:grid-cols-3 gap-6 transition-opacity duration-200 ${
          isFetching ? 'opacity-75' : 'opacity-100'
        }`}
      >
        <div className="nexora-card p-5 lg:col-span-2 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold">Attendance trend</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#F97316] mr-1.5" />
                {daysWithData > 0 ? (
                  <>
                    Attendance rate · Average <strong>{averageRate.toFixed(1)}%</strong>
                    {activeLocation ? ` · ${activeLocation.city}` : ''}
                  </>
                ) : (
                  <>No attendance logs recorded in this 14-day window</>
                )}
              </p>
            </div>
            <span className="nexora-btn-secondary text-xs py-1 px-2.5 pointer-events-none">
              Last 14 days
            </span>
          </div>
          <div className="flex-1 min-h-[260px]">
            <ChartReveal>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -6, bottom: 6 }}>
                  <defs>
                    <linearGradient id="nexoraOrangeArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F97316" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#F97316" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: '#A98C7C' }}
                    axisLine={false}
                    tickLine={false}
                    tickMargin={12}
                  />
                  <YAxis
                    domain={[yDomainMin, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: '#A98C7C' }}
                    axisLine={false}
                    tickLine={false}
                    tickMargin={8}
                  />
                  <Tooltip
                    cursor={{
                      stroke: '#F97316',
                      strokeWidth: 1,
                      strokeDasharray: '4 4',
                    }}
                    formatter={(value: any, _name: any, item: any) => {
                      const pt = item?.payload;
                      if (!pt?.hasData) return ['No logs', 'Attendance'];
                      return [`${value}% (${pt.present}/${pt.total})`, 'Attendance rate'];
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="rate"
                    stroke="#F97316"
                    strokeWidth={2.5}
                    fill="url(#nexoraOrangeArea)"
                    animationDuration={900}
                    animationEasing="ease-out"
                    activeDot={{
                      r: 6,
                      stroke: '#fff',
                      strokeWidth: 2,
                      fill: '#F97316',
                    }}
                  />
                  {lastTrendPoint && lastTrendPoint.hasData && (
                    <ReferenceDot
                      x={lastTrendPoint.day}
                      y={lastTrendPoint.rate}
                      r={5}
                      fill="#F97316"
                      stroke="#F97316"
                      strokeWidth={2}
                      className="chart-pulse"
                      isFront
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </ChartReveal>
          </div>
        </div>

        <div className="nexora-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-sm font-semibold">Workforce mix</h2>
            <div className="inline-flex items-center rounded-xl border border-[#FED7AA] dark:border-[#4a3220] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setDonutMode('location')}
                className={`px-2 py-0.5 rounded-lg transition-colors ${
                  effectiveDonutMode === 'location'
                    ? 'bg-[#F97316] text-white'
                    : 'text-slate-500 dark:text-slate-300 hover:text-[#EA580C]'
                }`}
              >
                Location
              </button>
              <button
                type="button"
                onClick={() => setDonutMode('department')}
                className={`px-2 py-0.5 rounded-lg transition-colors ${
                  effectiveDonutMode === 'department'
                    ? 'bg-[#F97316] text-white'
                    : 'text-slate-500 dark:text-slate-300 hover:text-[#EA580C]'
                }`}
              >
                Dept
              </button>
            </div>
          </div>
          <div className="h-48 relative flex items-center justify-center">
            <ChartReveal>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={72}
                    paddingAngle={donutData.length > 1 ? 3 : 0}
                    animationBegin={0}
                    animationDuration={800}
                    animationEasing="ease-out"
                  >
                    {donutData.map((_: any, idx: number) => (
                      <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </ChartReveal>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-bold">{data.kpis.totalEmployees}</span>
              <span className="text-[10px] text-slate-400">
                {activeLocation ? activeLocation.city : 'Employees'}
              </span>
            </div>
          </div>
          <div className="space-y-1.5 pt-2 max-h-32 overflow-y-auto">
            {donutData.map((item: any, idx: number) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-400 truncate pr-2">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                    }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-semibold tabular-nums">{item.count}</span>
              </div>
            ))}
            {donutData.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-2">No employees match filter.</p>
            )}
          </div>
        </div>
      </div>

      {/* Operational KPI Strip */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 transition-opacity duration-200 ${
          isFetching ? 'opacity-75' : 'opacity-100'
        }`}
      >
        {opsKpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              onClick={() => navigate(k.to)}
              className="nexora-card p-4 text-left hover:border-[#F97316]/60 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {k.label === 'Active AI Investigations' && <span className="live-dot orange mr-2" />}
                  {k.label}
                </span>
                <Icon className="w-4 h-4 text-[#F97316]" />
              </div>
              <div className="text-2xl font-bold mt-2">
                <CountUp value={Number(k.value) || 0} />
              </div>
            </button>
          );
        })}
      </div>

      {/* AI Operations Feed & Priority Action Centre */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="nexora-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">AI Operations Feed</h2>
            <button
              onClick={() => navigate('/autopilot')}
              className="text-xs text-[#F97316] font-medium hover:underline"
            >
              Open Autopilot
            </button>
          </div>
          <div className="space-y-3">
            {data.aiOperationsFeed.map((ev: any) => (
              <div
                key={ev.id}
                className="p-3 rounded-xl border border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">
                    {ev.caseNumber} · {ev.title}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F97316]/15 text-[#F97316]">
                    {ev.priority}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{ev.recommendedAction}</p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{ev.target}</span>
                  <span className="text-[#F97316] font-medium">{ev.status.replace(/_/g, ' ')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="nexora-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Priority Action Centre</h2>
            <button
              onClick={() => navigate('/approvals')}
              className="text-xs text-[#F97316] font-medium hover:underline"
            >
              View Approvals
            </button>
          </div>
          <div className="space-y-3">
            {data.priorityActionCentre.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No pending approvals at this moment.</p>
            ) : (
              data.priorityActionCentre.map((ap: any) => (
                <div
                  key={ap.id}
                  className="p-3 rounded-xl border border-black/5 dark:border-white/10 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#F97316]/15 text-[#F97316] text-[10px] font-semibold">
                        {ap.requestType}
                      </span>
                      <span className="text-xs font-medium">{ap.relatedEmployee?.fullName || 'Organization'}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{ap.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => decideMutation.mutate({ id: ap.id, status: 'APPROVED' })}
                      className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => decideMutation.mutate({ id: ap.id, status: 'REJECTED' })}
                      className="p-1.5 rounded-lg bg-red-500/15 text-red-500 hover:bg-red-500/25"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="nexora-card p-5">
        <h2 className="text-sm font-semibold mb-3">Recent Activity</h2>
        <div className="divide-y divide-black/5 dark:divide-white/10">
          {data.recentActivity.map((act: any) => (
            <div key={act.id} className="py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <Clock className="w-3.5 h-3.5 text-[#F97316]" />
                <span className="font-medium">{act.action}</span>
                <span className="text-slate-400">by {act.actorEmail}</span>
              </div>
              <span className="text-slate-400">{new Date(act.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
