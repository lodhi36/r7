import { createSignal, onMount, For } from 'solid-js';
import { DollarSign, TrendingUp, BarChart3, ArrowUpRight, Wallet, ArrowDownRight } from 'lucide-solid';
import api from '../services/api';
import { adminEarnings, adminEarningsLoaded, fetchEarningsCached } from '../services/adminStore';

const Earnings = () => {
  const getInitialEarnings = () => {
    const cached = adminEarnings();
    if (cached) {
      return {
        transactions: cached.transactions || [],
        totalEarnings: cached.totalEarnings || 0,
        totalPayouts: cached.totalPayouts || 0,
        commissionCut: cached.commissionCut ?? '0%'
      };
    }
    return { transactions: [], totalEarnings: 0, totalPayouts: 0, commissionCut: '' };
  };

  const [data, setData] = createSignal(getInitialEarnings());
  const [loading, setLoading] = createSignal(!adminEarningsLoaded());

  const fetchEarnings = async (force = false) => {
    try {
      if (!adminEarningsLoaded() || force) {
        setLoading(true);
      }
      const resData = await fetchEarningsCached(force);
      if (resData) {
        setData({
          transactions: resData.transactions || [],
          totalEarnings: resData.totalEarnings || 0,
          totalPayouts: resData.totalPayouts || 0,
          commissionCut: resData.commissionCut ?? '0%'
        });
      }
    } catch (err) {
      console.error('Error fetching earnings', err);
    } finally {
      setLoading(false);
    }
  };

  onMount(() => {
    if (adminEarningsLoaded()) {
      const cached = adminEarnings();
      if (cached) {
        setData({
          transactions: cached.transactions || [],
          totalEarnings: cached.totalEarnings || 0,
          totalPayouts: cached.totalPayouts || 0,
          commissionCut: cached.commissionCut ?? '0%'
        });
      }
      setLoading(false);
    }
    fetchEarnings(false);
  });

  return (
    <>
      {loading() ? (
        <div class="flex justify-center py-20">
          <div class="w-10 h-10 border-3 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div class="space-y-6">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
              <DollarSign size={22} class="stroke-[2.5]" />
            </div>
            <div>
              <h1 class="text-2xl font-black text-slate-900 tracking-tight">Platform Financials & Revenue</h1>
              <p class="text-xs text-slate-500 font-medium">Gross earnings, payouts, commission splits and transaction history</p>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Total Earnings Card */}
            <div class="bg-gradient-to-tr from-emerald-600 via-teal-600 to-emerald-700 rounded-3xl p-6 text-white shadow-xl shadow-emerald-600/15 border border-white/40 relative overflow-hidden">
              <div class="relative z-10 space-y-2">
                <span class="text-xs font-extrabold uppercase tracking-wider text-emerald-100">Total Gross Revenue</span>
                <div class="flex items-baseline gap-2">
                  <span class="text-3xl md:text-4xl font-black tracking-tight">₹{data().totalEarnings.toFixed(2)}</span>
                </div>
                <p class="text-xs text-emerald-100 font-medium pt-1">All processed transactions</p>
              </div>
              <DollarSign size={100} class="absolute -bottom-4 -right-4 text-white opacity-10" />
            </div>

            {/* Commission Card */}
            <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm flex flex-col justify-between">
              <div class="space-y-1">
                <span class="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Platform Commission</span>
                <p class="text-3xl font-black text-slate-900">{data().commissionCut}</p>
              </div>
              <div class="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-xl w-fit border border-emerald-200 mt-3">
                <TrendingUp size={14} /> Active Platform Cut
              </div>
            </div>

            {/* Payouts Card */}
            <div class="glass-panel rounded-3xl p-6 border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm flex flex-col justify-between">
              <div class="space-y-1">
                <span class="text-xs font-extrabold text-slate-400 uppercase tracking-wider">Total Disbursed Payouts</span>
                <p class="text-3xl font-black text-slate-900">₹{data().totalPayouts.toFixed(2)}</p>
              </div>
              <div class="flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-xl w-fit border border-amber-200 mt-3">
                <Wallet size={14} /> Rider & Store Settlements
              </div>
            </div>
          </div>

          {/* Transactions Table */}
          <div class="glass-panel rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-sm p-6 space-y-4">
            <h3 class="text-base font-extrabold text-slate-900">Recent Financial Ledger</h3>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[11px] font-extrabold tracking-wider border-b border-slate-200">
                  <tr>
                    <th class="px-5 py-3.5 rounded-l-2xl">Transaction Type</th>
                    <th class="px-5 py-3.5">Amount</th>
                    <th class="px-5 py-3.5">Coins / Units</th>
                    <th class="px-5 py-3.5">Timestamp</th>
                    <th class="px-5 py-3.5 rounded-r-2xl">Status</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-slate-700 font-medium">
                  {data().transactions.length === 0 ? (
                    <tr>
                      <td colSpan="5" class="px-5 py-12 text-center text-slate-400 font-semibold">
                        No transactions recorded in the platform ledger yet.
                      </td>
                    </tr>
                  ) : (
                    <For each={data().transactions}>
                      {(tx) => (
                        <tr class="hover:bg-slate-50/80 transition-colors">
                          <td class="px-5 py-3.5 capitalize font-bold text-slate-900">{tx.type.replace('_', ' ')}</td>
                          <td class="px-5 py-3.5 font-extrabold text-emerald-600">₹{tx.amount.toFixed(2)}</td>
                          <td class="px-5 py-3.5 text-amber-600 font-bold">{tx.coinsAdded > 0 ? `+${tx.coinsAdded}` : tx.coinsAdded}</td>
                          <td class="px-5 py-3.5 text-slate-500 text-xs">{new Date(tx.createdAt).toLocaleString()}</td>
                          <td class="px-5 py-3.5">
                            <span class={`px-2.5 py-1 rounded-full text-xs font-bold border ${tx.status === 'completed' ? 'border-emerald-200 text-emerald-700 bg-emerald-50' : 'border-slate-200 text-slate-600 bg-slate-100'
                              }`}>
                              {tx.status}
                            </span>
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

export default Earnings;
