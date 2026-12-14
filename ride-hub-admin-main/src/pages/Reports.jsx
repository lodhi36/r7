import { createSignal, onMount, For } from 'solid-js';
import { ShieldAlert, UserX, CheckCircle, Clock, Trash2, Ban } from 'lucide-solid';
import api from '../services/api';
import { adminReports, adminReportsLoaded, fetchReportsCached } from '../services/adminStore';

const Reports = () => {
  const [reports, setReports] = createSignal(adminReports() || []);
  const [loading, setLoading] = createSignal(!adminReportsLoaded());

  const fetchReports = async (force = false) => {
    try {
      if (!adminReportsLoaded() || force) {
        setLoading(true);
      }
      const data = await fetchReportsCached(force);
      setReports(data || []);
    } catch (err) {
      console.error('Error fetching reports', err);
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    if (adminReportsLoaded()) {
      setReports(adminReports() || []);
      setLoading(false);
    }
    fetchReports(false);
  });

  const handleResolve = async (id, action) => {
    try {
      await api.post(`/admin/reports/${id}/resolve`, { action });
      setReports(reports().filter(r => r._id !== id));
    } catch (err) {
      console.error('Error resolving report', err);
    }
  };

  return (
    <>
      {loading() ? (
        <div class="flex justify-center py-20">
          <div class="w-10 h-10 border-3 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div class="space-y-6">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600 shadow-sm">
              <ShieldAlert size={20} />
            </div>
            <div>
              <h1 class="text-2xl font-black text-slate-900 tracking-tight">Moderation & User Flags</h1>
              <p class="text-xs text-slate-500 font-medium">Review customer flags, reported content, and take moderation actions</p>
            </div>
          </div>

          <div class="glass-panel rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[11px] font-extrabold tracking-wider border-b border-slate-200">
                  <tr>
                    <th class="px-6 py-4">Reported Account</th>
                    <th class="px-6 py-4">Infraction Reason</th>
                    <th class="px-6 py-4">Context</th>
                    <th class="px-6 py-4">Timestamp</th>
                    <th class="px-6 py-4 text-right">Moderation Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-slate-700 font-medium">
                  {reports().length === 0 ? (
                    <tr>
                      <td colSpan="5" class="px-6 py-16 text-center text-slate-400 font-semibold">
                        <ShieldAlert size={32} class="mx-auto mb-2 opacity-40 text-slate-300" />
                        No pending moderation reports. Platform is clean!
                      </td>
                    </tr>
                  ) : (
                    <For each={reports()}>
                      {(report) => (
                        <tr class="hover:bg-slate-50/80 transition-colors">
                          <td class="px-6 py-4">
                            <div class="flex items-center gap-3">
                              <img
                                src={report.reportedUserId?.profilePicture || `https://ui-avatars.com/api/?name=${encodeURIComponent(report.reportedUserId?.name || report.reportedUserId?.username || 'U')}&background=F1F5F9&color=334155&rounded=true`}
                                alt="Avatar"
                                class="w-9 h-9 rounded-xl bg-slate-100 object-cover shadow-sm ring-2 ring-white"
                              />
                              <div>
                                <p class="font-extrabold text-slate-900 text-xs">{report.reportedUserId?.name || 'Unknown'}</p>
                                <p class="text-[11px] text-slate-400 font-medium">@{report.reportedUserId?.username || 'user'}</p>
                              </div>
                            </div>
                          </td>
                          <td class="px-6 py-4">
                            <span class="bg-rose-50 text-rose-700 px-2.5 py-1 rounded-full text-xs font-bold border border-rose-200">
                              {report.reason}
                            </span>
                          </td>
                          <td class="px-6 py-4 text-slate-500 max-w-[200px] truncate text-xs">
                            {report.streamId ? `Live Stream: ${report.streamId.title}` : 'Profile / Chat'}
                          </td>
                          <td class="px-6 py-4 text-slate-400 text-xs font-medium">
                            <div class="flex items-center gap-1"><Clock size={13} /> {new Date(report.createdAt).toLocaleDateString()}</div>
                          </td>
                          <td class="px-6 py-4 text-right space-x-1.5">
                            <button
                              onClick={() => handleResolve(report._id, 'dismiss')}
                              class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                              title="Dismiss Report"
                            >
                              Dismiss
                            </button>
                            <button
                              onClick={() => handleResolve(report._id, 'ban')}
                              class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 text-xs font-bold transition-all cursor-pointer"
                              title="Ban User"
                            >
                              Ban Account
                            </button>
                          </td>
                        </tr>
                      )}
                    </For>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Reports;
