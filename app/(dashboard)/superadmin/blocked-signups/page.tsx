'use client';
import { useState, useEffect, useCallback } from 'react';
import api from '../../../../lib/api';
import { SkRows } from '../../../../components/ui/Skeleton';
import Drawer from '../../../../components/ui/Drawer';
import { fmtPhone } from '@/lib/phone';

interface Block { _id: string; kind: 'email' | 'phone'; value: string; reason?: string; tenantName?: string; blockedBy?: string; createdAt: string; }

const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export default function BlockedSignupsPage() {
  const [blocks, setBlocks]   = useState<Block[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [email, setEmail]     = useState('');
  const [phone, setPhone]     = useState('');
  const [reason, setReason]   = useState('');
  const [error, setError]     = useState('');
  const [saving, setSaving]   = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setBlocks((await api.get('/admin/signup-blocks')).data.blocks); } catch { /**/ }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function unblock(b: Block) {
    try {
      await api.delete(`/admin/signup-blocks/${b._id}`);
      setBlocks(bs => bs.filter(x => x._id !== b._id));
    } catch { /**/ }
  }

  async function add() {
    setSaving(true); setError('');
    try {
      await api.post('/admin/signup-blocks', { email: email.trim() || undefined, phone: phone.trim() || undefined, reason: reason.trim() || undefined });
      setAddOpen(false); setEmail(''); setPhone(''); setReason('');
      load();
    } catch (e: any) { setError(e?.response?.data?.error || 'Failed to block'); }
    setSaving(false);
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header flex-between">
        <div>
          <h1 className="page-title">Blocked Signups</h1>
          <p className="page-sub">Emails and WhatsApp numbers that cannot create a new account — {blocks.length} blocked</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={load}>Refresh</button>
          <button className="btn btn-primary btn-sm" onClick={() => { setError(''); setAddOpen(true); }}>Block an email or number</button>
        </div>
      </div>

      <div className="admin-card">
        <div className="table-shell">
          <table className="admin-table">
            <thead><tr><th>Blocked</th><th>From tenant</th><th>Reason</th><th>Blocked by</th><th>Date</th><th></th></tr></thead>
            <tbody>
              {loading ? <SkRows rows={6} cols={6} /> : (
                <>
                  {blocks.map(b => (
                    <tr key={b._id}>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{b.kind === 'phone' ? fmtPhone(b.value) : b.value}</td>
                      <td className="cell-sub">{b.tenantName || '—'}</td>
                      <td className="cell-sub">{b.reason || '—'}</td>
                      <td className="cell-sub">{b.blockedBy || '—'}</td>
                      <td className="cell-sub">{fmtDate(b.createdAt)}</td>
                      <td><button className="btn btn-ghost btn-sm" onClick={() => unblock(b)}>Unblock</button></td>
                    </tr>
                  ))}
                  {blocks.length === 0 && (
                    <tr><td colSpan={6}>
                      <div className="empty-state">
                        <div className="empty-state-title">Nothing is blocked</div>
                        <div className="empty-state-sub">Deleting a tenant with the block option ticked adds its email and number here.</div>
                      </div>
                    </td></tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Drawer
        open={addOpen}
        title="Block an email or number"
        subtitle="They will not be able to sign up. Existing accounts are not affected."
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setAddOpen(false)}>Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={add} disabled={saving || (!email.trim() && !phone.trim())}>{saving ? 'Blocking…' : 'Block'}</button>
          </>
        }
      >
        <div>
          <label className="form-label">Email</label>
          <input className="admin-input" type="email" value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="form-label">WhatsApp number (10 digits)</label>
          <input className="admin-input" type="tel" value={phone} onChange={e => setPhone(e.target.value)} />
        </div>
        <div>
          <label className="form-label">Reason (optional)</label>
          <input className="admin-input" value={reason} onChange={e => setReason(e.target.value)} />
        </div>
        {error && <div className="alert alert-danger" style={{ fontSize: 13 }}>{error}</div>}
      </Drawer>
    </div>
  );
}
