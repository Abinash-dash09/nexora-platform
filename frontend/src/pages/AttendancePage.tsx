import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wifi, WifiOff, RefreshCw, LogIn, LogOut, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { getQueuedEvents, OfflineAttendanceEvent, queueOfflineEvent, removeQueuedEvent } from '../utils/offlineDb';

export const AttendancePage: React.FC = () => {
  const qc = useQueryClient();
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [simulateNextSyncFail, setSimulateNextSyncFail] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [queued, setQueued] = useState<OfflineAttendanceEvent[]>([]);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const effectiveOnline = isOnline && !simulatedOffline;

  const loadQueue = async () => {
    const items = await getQueuedEvents();
    setQueued(items);
  };

  useEffect(() => {
    loadQueue();
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const { data: records = [] } = useQuery({
    queryKey: ['attendance-records'],
    queryFn: async () => (await api.get('/attendance/records')).data,
  });

  const { data: exceptions = [] } = useQuery({
    queryKey: ['attendance-exceptions'],
    queryFn: async () => (await api.get('/attendance/exceptions')).data,
  });

  const handleClock = async (type: 'CLOCK_IN' | 'CLOCK_OUT') => {
    setSyncError(null);
    setStatusMsg(null);
    const offlineEventId = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (!effectiveOnline) {
      await queueOfflineEvent({
        offlineEventId,
        type,
        deviceTimestamp: new Date().toISOString(),
        deviceId: 'PWA-BROWSER-LOCAL',
        status: 'PENDING',
      });
      await loadQueue();
      setStatusMsg(`Offline mode active: ${type} saved locally in IndexedDB (${offlineEventId}).`);
      return;
    }

    try {
      const endpoint = type === 'CLOCK_IN' ? '/attendance/clock-in' : '/attendance/clock-out';
      await api.post(endpoint, { offlineEventId, source: 'WEB', deviceTimestamp: new Date().toISOString() });
      setStatusMsg(`${type} recorded on server.`);
      qc.invalidateQueries({ queryKey: ['attendance-records'] });
    } catch (err: any) {
      setSyncError(err.response?.data?.message || 'Clock action failed');
    }
  };

  const syncPending = async () => {
    if (!effectiveOnline || queued.length === 0) return;
    setSyncError(null);

    if (simulateNextSyncFail) {
      setSimulateNextSyncFail(false);
      setSyncError('Simulated network timeout during sync. Click Retry Sync to recover idempotently.');
      return;
    }

    try {
      const res = await api.post('/attendance/sync', { events: queued });
      for (const ev of queued) {
        await removeQueuedEvent(ev.offlineEventId);
      }
      await loadQueue();
      setLastSync(res.data.serverTime || new Date().toISOString());
      setStatusMsg(`Successfully synchronized ${res.data.syncedCount} offline event(s) with server receipt timestamp.`);
      qc.invalidateQueries({ queryKey: ['attendance-records'] });
      qc.invalidateQueries({ queryKey: ['attendance-exceptions'] });
    } catch (err: any) {
      setSyncError(err.response?.data?.message || 'Sync failed. Pending events preserved safely in IndexedDB.');
    }
  };

  const demoMissingMut = useMutation({
    mutationFn: () => api.post('/attendance/demo/missing-clock-out', {}),
    onSuccess: () => {
      setStatusMsg('Missing clock-out exception created! Open NEXORA Autopilot to run Monitoring & Investigation.');
      qc.invalidateQueries({ queryKey: ['attendance-exceptions'] });
    },
  });

  return (
    <div className="space-y-6">
      {/* Offline-First PWA Control Bar */}
      <div className="nexora-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${effectiveOnline ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
              {effectiveOnline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
            </div>
            <div>
              <div className="text-sm font-bold flex items-center gap-2">
                <span>{effectiveOnline ? 'Online — Connected to NEXORA Server' : 'Offline Mode — Saving to Local IndexedDB'}</span>
              </div>
              <p className="text-xs text-[#86695A]">
                Pending Sync: <strong>{queued.length}</strong> · Last Sync: {lastSync ? new Date(lastSync).toLocaleTimeString() : 'None yet'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSimulatedOffline(!simulatedOffline)}
              className="nexora-btn-secondary text-xs"
            >
              {simulatedOffline ? 'Restore Connectivity' : 'Simulate Offline Mode'}
            </button>
            <button
              onClick={() => setSimulateNextSyncFail(true)}
              className={`nexora-btn-secondary text-xs ${simulateNextSyncFail ? 'border-amber-500 text-amber-700' : ''}`}
            >
              {simulateNextSyncFail ? 'Next Sync Will Fail' : 'Arm Sync Failure Test'}
            </button>
            <button
              onClick={syncPending}
              disabled={!effectiveOnline || queued.length === 0}
              className="nexora-btn-primary text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {syncError ? 'Retry Sync' : `Sync Pending (${queued.length})`}
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
        {syncError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{syncError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#FDE6D2]">
          <button onClick={() => handleClock('CLOCK_IN')} className="nexora-btn-primary">
            <LogIn className="w-4 h-4" /> Clock In
          </button>
          <button onClick={() => handleClock('CLOCK_OUT')} className="nexora-btn-secondary">
            <LogOut className="w-4 h-4" /> Clock Out
          </button>
          <button onClick={() => demoMissingMut.mutate()} className="nexora-btn-secondary text-[#EA580C] border-[#F97316]/40">
            <AlertTriangle className="w-4 h-4" /> Trigger Demo Missing Clock-Out
          </button>
        </div>
      </div>

      {/* Queued Offline Events */}
      {queued.length > 0 && (
        <div className="nexora-card p-4">
          <h3 className="text-xs font-semibold uppercase text-[#86695A] mb-2">Local IndexedDB Sync Queue</h3>
          <div className="space-y-2">
            {queued.map((ev) => (
              <div key={ev.offlineEventId} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                <span className="font-mono">{ev.offlineEventId} · {ev.type}</span>
                <span className="text-amber-800 font-medium">Device TS: {new Date(ev.deviceTimestamp).toLocaleTimeString()} · PENDING_SYNC</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Records & Exceptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="nexora-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[#FDE6D2] font-semibold text-sm">Recent Attendance Records</div>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FFF1E6] text-[#86695A]">
                <tr>
                  <th className="px-3 py-2">Employee</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FDE6D2]">
                {records.map((r: any) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-medium">{r.employee?.fullName}</td>
                    <td className="px-3 py-2">{new Date(r.date).toISOString().slice(0, 10)}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        r.status === 'PRESENT' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}>{r.status}</span>
                    </td>
                    <td className="px-3 py-2 text-[#86695A]">{r.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="nexora-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[#FDE6D2] font-semibold text-sm">Attendance Exceptions ({exceptions.length})</div>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FFF1E6] text-[#86695A]">
                <tr>
                  <th className="px-3 py-2">Employee</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Device</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FDE6D2]">
                {exceptions.slice(0, 30).map((ex: any) => (
                  <tr key={ex.id}>
                    <td className="px-3 py-2 font-medium">{ex.employee?.fullName}</td>
                    <td className="px-3 py-2">{ex.type}</td>
                    <td className="px-3 py-2 font-mono">{ex.deviceId || '—'}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        ex.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                      }`}>{ex.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
