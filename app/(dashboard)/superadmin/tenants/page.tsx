'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import api from '../../../../lib/api';
import { SkRows } from '../../../../components/ui/Skeleton';
import { fmtPhone } from '@/lib/phone';
import ExportCsv from '@/components/ui/ExportCsv';

const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const PLAN_BADGE: Record<string, string> = {
  trial: 'badge-gray', free: 'badge-gray', starter: 'badge-gray', growth: 'badge-green', pro: 'badge-gold',
};

interface Tenant { _id: string; businessName: string; email: string; phone: string; planId: string; isActive: boolean; ordersThisMonth: number; createdAt: string; category: string; emailVerified: boolean | null; phoneVerified: boolean | null; isInternal?: boolean; quality?: { label: 'real' | 'unclear' | 'suspect'; reasons: string[] }; acquisition?: { city?: string; region?: string }; }

// Signup quality from the API: a label with its reasons. It never hides or deletes anything.
const QUALITY: Record<string, [label: string, badge: string]> = {
  real: ['Looks real', 'badge-green'], unclear: ['Unclear', 'badge-gray'], suspect: ['Likely test/fake', 'badge-red'],
};

export default function TenantsPage() {
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState('');
  const [quality, setQuality] = useState('');
  const LIMIT = 30;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/tenants', { params: { page, limit: LIMIT, search: search || undefined, plan: plan || undefined, quality: quality || undefined } });
      setTenants(res.data.tenants);
      setTotal(res.data.total);
    } catch { /**/ }
    setLoading(false);
  }, [page, search, plan, quality]);

  useEffect(() => { load(); }, [load]);

  const pages = Math.ceil(total / LIMIT);

  return (
    <div className="animate-fade-in">
      <div className="page-header flex-between">
        <div>
          <h1 className="page-title">Tenants</h1>
          <p className="page-sub">{total} total tenants</p>
        </div>
      </div>

      {/* Filters */}
      <div className="table-filter-bar">
        <input
          className="admin-input"
          style={{ maxWidth: 280 }}
          placeholder="Search by name, email, phone…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
        <select className="admin-input" style={{ maxWidth: 140 }} value={plan} onChange={e => { setPlan(e.target.value); setPage(1); }}>
          <option value="">All Plans</option>
          {['free','starter','growth','pro'].map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select className="admin-input" style={{ maxWidth: 170 }} value={quality} onChange={e => { setQuality(e.target.value); setPage(1); }}>
          <option value="">All signups</option>
          {Object.entries(QUALITY).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <button className="btn btn-ghost btn-sm" onClick={load}>Refresh</button>
        <ExportCsv<any>
          endpoint="/admin/tenants" listKey="tenants" filename="tenants"
          params={{ search: search || undefined, plan: plan || undefined, quality: quality || undefined }}
          columns={[
            ['Business', t => t.businessName], ['Owner', t => t.ownerName], ['Email', t => t.email], ['Phone', t => fmtPhone(t.phone)],
            ['Plan', t => t.planId], ['Orders this month', t => t.ordersThisMonth ?? 0], ['Status', t => (t.isActive ? 'Active' : 'Inactive')],
            ['Signup quality', t => QUALITY[t.quality?.label]?.[0] || ''], ['Why', t => (t.quality?.reasons || []).join('; ')],
            ['Joined', t => (t.createdAt || '').slice(0, 10)],
            ['City', t => t.acquisition?.city || ''],
          ]}
        />
      </div>

      <div className="admin-card">
        <div className="table-shell">
        <table className="admin-table mobile-cards">
          <thead>
            <tr>
              <th>Business</th><th>Email</th><th>Phone</th><th>Plan</th>
              <th>Orders/mo</th><th>Status</th><th>Signup</th><th title="Email verified">✉</th><th title="WhatsApp/phone verified">📱</th><th>Joined</th><th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? <SkRows rows={10} cols={11} /> : (
              <>
                {tenants.map(t => (
                  <tr key={t._id} onPointerEnter={() => router.prefetch(`/superadmin/tenants/${t._id}`)}>
                    <td data-label="Business"><span className="cell-main">{t.businessName}</span></td>
                    <td data-label="Email" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{t.email}</td>
                    <td data-label="Phone" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{fmtPhone(t.phone)}</td>
                    <td data-label="Plan"><span className={`badge ${PLAN_BADGE[t.planId] || 'badge-gray'}`} style={{ textTransform: 'capitalize' }}>{t.planId}</span></td>
                    <td data-label="Orders/mo" style={{ fontFamily: 'var(--font-mono)' }}>{t.ordersThisMonth}</td>
                    <td data-label="Status"><span className={`badge ${t.isActive ? 'badge-green' : 'badge-red'}`}>{t.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td data-label="Signup">
                      {t.quality && (
                        <span className={`badge ${QUALITY[t.quality.label][1]}`} title={t.quality.reasons.join('\n')}>{QUALITY[t.quality.label][0]}</span>
                      )}
                      {t.isInternal && <span className="badge badge-gray" style={{ marginLeft: 4 }}>Test</span>}
                    </td>
                    <td data-label="Email ✓" style={{ textAlign: 'center' }}>
                      {t.emailVerified === true ? <span className="badge badge-green" style={{ fontSize: 10 }}>✓</span>
                        : t.emailVerified === false ? <span className="badge badge-red" style={{ fontSize: 10 }}>✗</span>
                        : <span style={{ color: 'var(--ink-4)' }}>—</span>}
                    </td>
                    <td data-label="WA ✓" style={{ textAlign: 'center' }}>
                      {t.phoneVerified === true ? <span className="badge badge-green" style={{ fontSize: 10 }}>✓</span>
                        : t.phoneVerified === false ? <span className="badge badge-red" style={{ fontSize: 10 }}>✗</span>
                        : <span style={{ color: 'var(--ink-4)' }}>—</span>}
                    </td>
                    <td data-label="Joined" className="cell-sub">{fmtDate(t.createdAt)}{t.acquisition?.city && <div>{t.acquisition.city}</div>}</td>
                    <td><Link href={`/superadmin/tenants/${t._id}`} className="btn btn-ghost btn-sm">View →</Link></td>
                  </tr>
                ))}
                {tenants.length === 0 && (
                  <tr><td colSpan={11}>
                    <div className="empty-state">
                      <div className="empty-state-icon">🏢</div>
                      <div className="empty-state-title">No tenants found</div>
                      <div className="empty-state-sub">Try adjusting your search or filter</div>
                    </div>
                  </td></tr>
                )}
              </>
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div className="pagination">
          <button className="btn btn-ghost btn-sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
          <span className="pagination-info">Page {page} of {pages}</span>
          <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}
