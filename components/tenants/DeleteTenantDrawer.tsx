'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '../../lib/api';
import Drawer from '../ui/Drawer';

interface Preview {
  counts: Record<string, number>;
  total: number;
  sandboxTenants: number;
  blockedBy: string | null;
  hasPulse: boolean;
}

// "RefundRequest" → "Refund requests"
const label = (model: string) => {
  const words = model.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1) + (words.endsWith('s') ? '' : 's');
};

/** Permanent tenant delete: shows what will be removed and needs the business name typed out. */
export default function DeleteTenantDrawer({ tenantId, businessName, open, onClose }: {
  tenantId: string; businessName: string; open: boolean; onClose: () => void;
}) {
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [typed, setTyped] = useState('');
  const [block, setBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPreview(null); setTyped(''); setError(''); setBlock(true);
    api.get(`/admin/tenants/${tenantId}/delete-preview`)
      .then(r => setPreview(r.data))
      .catch(e => setError(e?.response?.data?.error || 'Could not load what would be deleted'));
  }, [open, tenantId]);

  const blocked = preview?.blockedBy === 'razorpay_subscription';
  const canDelete = !!preview && !blocked && typed.trim() === businessName.trim() && !busy;

  async function remove() {
    setBusy(true); setError('');
    try {
      await api.delete(`/admin/tenants/${tenantId}`, { data: { confirm: typed.trim(), block } });
      router.replace('/superadmin/tenants');
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Delete failed');
      setBusy(false);
    }
  }

  return (
    <Drawer
      open={open}
      title="Delete tenant"
      subtitle={businessName}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger btn-sm" onClick={remove} disabled={!canDelete}>
            {busy ? 'Deleting…' : 'Delete permanently'}
          </button>
        </>
      }
    >
      <div className="alert alert-danger" style={{ fontSize: 13 }}>
        This permanently removes the tenant and all its data. It cannot be undone.
      </div>

      {!preview && !error && <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>Counting records…</div>}

      {preview && (
        <>
          <div>
            <div className="form-label">Will be deleted ({preview.total.toLocaleString('en-IN')} records)</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px 16px', fontSize: 13 }}>
              {Object.entries(preview.counts).sort((a, b) => b[1] - a[1]).map(([model, n]) => (
                <div key={model} style={{ display: 'contents' }}>
                  <span style={{ color: 'var(--ink-2)' }}>{label(model)}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>{n.toLocaleString('en-IN')}</span>
                </div>
              ))}
              {preview.total === 0 && <span style={{ color: 'var(--ink-3)' }}>No data besides the tenant itself.</span>}
            </div>
            {preview.sandboxTenants > 0 && (
              <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 8 }}>Includes {preview.sandboxTenants} API sandbox tenant(s).</div>
            )}
          </div>

          <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>
            Not deleted: uploaded images and files{preview.hasPulse ? ', this tenant’s Pulse inbox data' : ''}, and admin audit log entries.
          </div>

          {blocked ? (
            <div className="alert alert-danger" style={{ fontSize: 13 }}>
              This tenant has a live Razorpay subscription. Cancel it in Razorpay first, otherwise the customer keeps getting charged.
            </div>
          ) : (<>
            <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={block} onChange={e => setBlock(e.target.checked)} style={{ marginTop: 3 }} />
              <span>
                Block this tenant&apos;s email and WhatsApp number from signing up again
                <span style={{ display: 'block', fontSize: 12, color: 'var(--ink-3)' }}>You can unblock them later under System → Blocked Signups. Untick for your own test accounts.</span>
              </span>
            </label>
            <div>
              <label className="form-label">Type <b>{businessName}</b> to confirm</label>
              <input className="admin-input" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" />
            </div>
          </>)}
        </>
      )}

      {error && <div className="alert alert-danger" style={{ fontSize: 13 }}>{error}</div>}
    </Drawer>
  );
}
