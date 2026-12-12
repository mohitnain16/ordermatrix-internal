'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import api from '../../../lib/api';
import { Sk, SkStatCard, SkRows, SkCardHeader, StatGridSkeleton, ChartSkeleton, TableSkeleton } from '../../../components/ui/Skeleton';

const fmt = (n: number) => `₹${new Intl.NumberFormat('en-IN').format(n || 0)}`;
const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—';

interface PulseData {
  totalTenants: number; activeTenants: number; trialTenants: number; dormantTenants?: number;
  newTenantsThisMonth: number; totalOrders: number; ordersToday: number;
  paidTenants: number; totalUsers: number; mrr: number; arr: number;
  planBreakdown: { _id: string; count: number }[];
  recentTenants: { _id: string; businessName: string; email: string; planId: string; createdAt: string; ordersThisMonth: number }[];
}

function StatCard({ label, value, sub, color = 'var(--ink)' }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={{ color }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: 'var(--ink-4)', marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

const PLAN_COLOR: Record<string, string> = {
  trial: 'var(--ink-4)', free: 'var(--ink-4)', starter: 'var(--ink-3)', growth: 'var(--green)', pro: 'var(--gold)',
};

export default function PulsePage() {
  const [data, setData] = useState<PulseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [orderStats, setOrderStats] = useState<{ total: number; today: number; last7d: number; last30d: number } | null>(null);

  const [alerts, setAlerts] = useState<{ key: string; level: 'red' | 'amber'; count: number; label: string; detail?: string; href?: string }[]>([]);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    // All three in parallel; the page shows as soon as the main numbers arrive
    api.get('/admin/pulse/alerts').then(al => setAlerts(al.data.alerts || [])).catch(() => {});
    api.get('/admin/orders/stats').then(os => setOrderStats(os.data)).catch(() => {});
    try {
      const res = await api.get('/admin/pulse');
      setData(res.data);
    } catch { /**/ }
    setLoading(false);
  }

  if (loading) return (
    <div className="animate-fade-in">
      <StatGridSkeleton n={4} />
      <ChartSkeleton height={260} label="MRR" />
      <ChartSkeleton height={260} label="ARR" />
      <TableSkeleton rows={5} cols={5} />
    </div>
  );

  if (!data) return (
    <div className="empty-state" style={{ padding: 80 }}>
      <div className="empty-state-icon">⚠</div>
      <div className="empty-state-title">Failed to load platform data</div>
      <div className="empty-state-sub">Check your connection and try again</div>
      <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={load}>Retry</button>
    </div>
  );

  // Count paid tenants from the plan breakdown: the API's paidTenants counts every active subscription, Free included.
  const freeTenants = data.planBreakdown.find(p => p._id === 'free')?.count ?? 0;
  const paidTenants = data.planBreakdown.reduce((n, p) => (p._id && p._id !== 'free' ? n + p.count : n), 0);

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 className="page-title">Platform Pulse</h1>
          <p className="page-sub">Real-time overview of all tenants and revenue</p>
        </div>
        <button onClick={load} className="btn btn-ghost btn-sm">Refresh</button>
      </div>

      {alerts.length > 0 && (
        <div className="admin-card" style={{ marginBottom: 20, padding: '6px 16px' }}>
          {alerts.map((a, i) => (
            <div key={a.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', fontSize: 13, borderTop: i ? '1px solid var(--line)' : undefined }}>
              <span className={`badge badge-${a.level}`} style={{ minWidth: 28, textAlign: 'center' }}>{a.count}</span>
              <span style={{ flex: 1, color: 'var(--ink-2)' }}>
                {a.label}
                {a.detail && <span style={{ color: 'var(--ink-4)' }}> · {a.detail}</span>}
              </span>
              {a.href && <Link href={a.href} style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>View →</Link>}
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
        <StatCard label="Total Tenants"  value={data.totalTenants}  sub={`${data.activeTenants} active · ${data.dormantTenants ?? 0} dormant`}                 color="var(--ink)" />
        <StatCard label="MRR"            value={fmt(data.mrr)}      sub={`ARR ${fmt(data.arr)}`}                         color="var(--green)" />
        <StatCard label="Paid Tenants"   value={paidTenants}        sub={`${freeTenants} on Free`}                       color="var(--blue)" />
        <StatCard label="New This Month" value={data.newTenantsThisMonth}                                                 color="var(--purple)" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
        <StatCard label="Total Users"      value={data.totalUsers}                          color="var(--ink-2)" />
        <StatCard label="Free Tenants"     value={freeTenants}                              color="var(--amber)" />
        <StatCard label="Dormant Tenants"  value={data.dormantTenants ?? 0} sub="never ordered, unused 30 days" color="var(--ink-3)" />
        <StatCard label="Orders Today"     value={data.ordersToday}                         sub={`${data.totalOrders.toLocaleString('en-IN')} total`} color="var(--accent)" />
      </div>

      {orderStats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
          <StatCard label="Orders Generated Today" value={orderStats.today.toLocaleString('en-IN')}   color="var(--accent)" />
          <StatCard label="Last 7 Days"            value={orderStats.last7d.toLocaleString('en-IN')}  color="var(--blue)" />
          <StatCard label="Last 30 Days"           value={orderStats.last30d.toLocaleString('en-IN')} color="var(--green)" />
          <StatCard label="All-time Orders"        value={orderStats.total.toLocaleString('en-IN')}   color="var(--ink-3)" />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Plan Breakdown */}
        <div className="admin-card">
          <div className="card-header">
            <span className="card-title">Plan Breakdown</span>
          </div>
          <div className="card-body">
            {data.planBreakdown.map(p => (
              <div key={p._id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: PLAN_COLOR[p._id] || 'var(--ink-3)' }} />
                  <span style={{ fontSize: 13, color: 'var(--ink-2)', textTransform: 'capitalize' }}>{p._id}</span>
                </div>
                <span style={{ fontSize: 13, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--ink)' }}>{p.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Tenants */}
        <div className="admin-card">
          <div className="card-header">
            <span className="card-title">Recent Signups</span>
            <Link href="/superadmin/tenants" style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none' }}>View all →</Link>
          </div>
          <div>
            {data.recentTenants.map(t => (
              <Link key={t._id} href={`/superadmin/tenants/${t._id}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 18px', borderBottom: '1px solid var(--line)', textDecoration: 'none' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)' }}>{t.businessName}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-4)' }}>{t.email} · {fmtDate(t.createdAt)}</div>
                </div>
                <span className={`badge badge-${t.planId === 'trial' ? 'gray' : t.planId === 'pro' ? 'purple' : 'blue'}`} style={{ textTransform: 'capitalize' }}>
                  {t.planId}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
