'use client';
import { useState, useEffect, useCallback } from 'react';
import api from '../../lib/api';
import Drawer from '../ui/Drawer';
import Button from '../ui/Button';
import { Sk } from '../ui/Skeleton';

type Sender = {
  mode: 'platform' | 'own' | 'pulse';
  phoneNumberId: string | null;
  wabaId: string | null;
  displayNumber: string | null;
  hasToken: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
};

type Draft = { mode: 'platform' | 'own' | 'pulse'; phoneNumberId: string; wabaId: string; accessToken: string };

// Which WhatsApp number sends this tenant's customer order notifications:
// the Ordermatrix number (default) or the tenant's own Meta number.
// Edited in a drawer; the access token is write-only and never shown.
export default function WaSenderCard({ tenantId, canEdit, onToast }: { tenantId: string; canEdit: boolean; onToast: (m: string) => void }) {
  const [sender, setSender] = useState<Sender | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/admin/tenants/${tenantId}/wa-sender`);
      setSender(res.data);
      setError('');
    } catch {
      setError('Could not load the WhatsApp sender.');
    }
  }, [tenantId]);

  useEffect(() => { load(); }, [load]);

  function openDrawer() {
    setFormError('');
    setDraft({ mode: sender?.mode || 'platform', phoneNumberId: sender?.phoneNumberId || '', wabaId: sender?.wabaId || '', accessToken: '' });
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setFormError('');
    try {
      const body = draft.mode === 'own'
        ? { mode: 'own', phoneNumberId: draft.phoneNumberId.trim(), wabaId: draft.wabaId.trim(), ...(draft.accessToken.trim() ? { accessToken: draft.accessToken.trim() } : {}) }
        : { mode: draft.mode };
      const res = await api.put(`/admin/tenants/${tenantId}/wa-sender`, body);
      setSender(res.data);
      setDraft(null);
      onToast(res.data.mode === 'own' ? 'Own WhatsApp number saved' : res.data.mode === 'pulse' ? 'Sending through Pulse' : 'Switched to the Ordermatrix number');
    } catch (e: any) {
      setFormError(e?.response?.data?.error || 'Failed to save');
    }
    setSaving(false);
  }

  const own = sender?.mode === 'own';
  const pulse = sender?.mode === 'pulse';
  const needsToken = draft?.mode === 'own' && !sender?.hasToken;

  return (
    <div className="admin-card">
      <div className="card-header">
        <div className="card-title">Order notification sender</div>
        {canEdit && sender && <Button size="sm" onClick={openDrawer}>Edit</Button>}
      </div>
      <div className="card-body">
        {error ? (
          <div style={{ fontSize: 13, color: 'var(--ink-4)' }}>{error}</div>
        ) : !sender ? (
          <><Sk w="100%" h={13} mb={10} /><Sk w="70%" h={13} mb={10} /><Sk w="85%" h={13} /></>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 10 }}>
              <span style={{ color: 'var(--ink-4)' }}>Sending from</span>
              <span className={`badge ${own || pulse ? 'badge-green' : 'badge-gray'}`}>{own ? 'Own number' : pulse ? 'Pulse connection' : 'Ordermatrix number'}</span>
            </div>
            {own && (
              <>
                {([
                  ['WhatsApp number', sender.displayNumber],
                  ['Phone Number ID', sender.phoneNumberId],
                  ['WABA ID', sender.wabaId],
                  ['Access token', sender.hasToken ? 'Saved' : 'Missing'],
                ] as [string, string | null][]).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 10 }}>
                    <span style={{ color: 'var(--ink-4)' }}>{k}</span>
                    <span className="cell-main">{v || '—'}</span>
                  </div>
                ))}
              </>
            )}
            <div style={{ fontSize: 12, color: 'var(--ink-4)', lineHeight: 1.5 }}>
              {own
                ? 'Order confirmed and dispatched messages go from this tenant’s own number. Meta bills their WhatsApp account, so no free messages or credits are used.'
                : pulse
                ? 'Order confirmed and dispatched messages are sent through the number connected in Pulse and appear in their inbox. Meta bills their WhatsApp account, so no free messages or credits are used.'
                : 'Messages go from the Ordermatrix number and use the tenant’s free messages or credits.'}
            </div>
          </>
        )}
      </div>

      <Drawer
        open={!!draft}
        title="Order notification sender"
        subtitle="Which WhatsApp number sends this tenant’s customer order updates"
        onClose={() => !saving && setDraft(null)}
        footer={
          <>
            <Button onClick={() => setDraft(null)} disabled={saving}>Cancel</Button>
            <Button variant="primary" onClick={save} loading={saving} disabled={!draft || (draft.mode === 'own' && (!draft.phoneNumberId.trim() || needsToken && !draft.accessToken.trim()))}>Save</Button>
          </>
        }
      >
        {draft && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {([
                ['platform', 'Ordermatrix number', 'Uses the tenant’s free messages or credits.'],
                ['pulse', 'Pulse connection', 'Sends through the number already connected in Pulse. Needs om_order_confirmed and om_order_dispatched (with the Track order button) active on their WABA.'],
                ['own', 'Tenant’s own number', 'Sends from their Meta WhatsApp number using a token entered here. The same two templates must be active on their WABA.'],
              ] as ['platform' | 'own' | 'pulse', string, string][]).map(([m, label, hint]) => (
                <label key={m} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
                  <input type="radio" name="wa-sender-mode" checked={draft.mode === m} onChange={() => setDraft({ ...draft, mode: m })} style={{ marginTop: 3 }} />
                  <span>
                    <span className="cell-main" style={{ display: 'block' }}>{label}</span>
                    <span style={{ fontSize: 12, color: 'var(--ink-4)' }}>{hint}</span>
                  </span>
                </label>
              ))}
            </div>
            {draft.mode === 'own' && (
              <>
                <div>
                  <label className="form-label">Phone Number ID</label>
                  <input className="admin-input" inputMode="numeric" placeholder="Meta phone_number_id" value={draft.phoneNumberId} onChange={(e) => setDraft({ ...draft, phoneNumberId: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">WABA ID</label>
                  <input className="admin-input" inputMode="numeric" placeholder="WhatsApp Business Account ID" value={draft.wabaId} onChange={(e) => setDraft({ ...draft, wabaId: e.target.value })} />
                </div>
                <div>
                  <label className="form-label">Access token</label>
                  <input className="admin-input" type="password" autoComplete="off" placeholder={sender?.hasToken ? 'Leave blank to keep the saved token' : 'System user access token'} value={draft.accessToken} onChange={(e) => setDraft({ ...draft, accessToken: e.target.value })} />
                  <div style={{ fontSize: 11, color: 'var(--ink-4)', marginTop: 6 }}>Checked with Meta before saving. Stored encrypted and never shown again.</div>
                </div>
              </>
            )}
            {formError && <div style={{ fontSize: 12, color: 'var(--bad)' }}>{formError}</div>}
          </>
        )}
      </Drawer>
    </div>
  );
}
