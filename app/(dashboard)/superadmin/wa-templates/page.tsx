'use client';
import { useState, useEffect, useCallback } from 'react';
import api from '../../../../lib/api';
import { Sk, SkRows } from '../../../../components/ui/Skeleton';
import Drawer from '../../../../components/ui/Drawer';

interface TemplateRow { status: string; template: string; enabled: boolean; available?: boolean }
interface Config { masterEnabled: boolean; freeWaQuota?: number; billLink?: boolean; billLinkTemplate?: string; trackLink?: boolean; trackLinkTemplates?: Record<string, string>; firstOrderNudge?: boolean; firstOrderNudgeTemplate?: string; firstOrderNudgeDueToday?: number; firstOrderNudgeSent?: number; reminders?: Reminder[]; sellerEmails?: SellerEmail[]; templates: TemplateRow[] }
interface SellerEmail { key: string; title: string; who: string; subject: string; enabled: boolean; dueToday: number; sent: number }
interface Reminder { key: string; template: string; enabled: boolean; dueToday: number; sent: number }
// Who each reminder goes to. All run daily at 11:00 am, once per seller, from the Ordermatrix number.
const REMINDER_COPY: Record<string, { title: string; who: string }> = {
  firstOrderNudge2: { title: 'Second reminder to new sellers', who: 'Sellers who signed up 5 to 8 days ago and still have no order.' },
  keepGoing: { title: 'Keep going', who: 'Sellers with 1 to 4 orders whose last order was 7 to 10 days ago.' },
  comeBack: { title: 'Come back', who: 'Sellers with 5 or more orders whose last order was 14 to 21 days ago.' },
};

function Toggle({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      style={{
        position: 'relative', width: 40, height: 22, borderRadius: 999, border: 0, padding: 0,
        background: checked ? 'var(--green, #16a34a)' : 'var(--line, #d4d4d8)',
        cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1,
        transition: 'background .15s', flexShrink: 0,
      }}
    >
      <span
        style={{
          position: 'absolute', top: 2, left: checked ? 20 : 2, width: 18, height: 18, borderRadius: '50%',
          background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.25)', transition: 'left .15s',
        }}
      />
    </button>
  );
}

const LABELS: Record<string, string> = {
  new: 'Order placed',
  confirmed: 'Order confirmed',
  processing: 'Packed',
  ready_to_dispatch: 'Out for delivery',
  dispatched: 'Dispatched / shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export default function WaTemplatesPage() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/wa-templates');
      setCfg(res.data);
      setError('');
    } catch {
      setError('Failed to load template settings');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function save(key: string, body: object) {
    setSaving(key);
    try {
      const res = await api.put('/admin/wa-templates', body);
      setCfg(res.data);
      setError('');
    } catch {
      setError('Failed to save');
    } finally {
      setSaving(null);
    }
  }

  // Free messages for new Free-plan tenants: edited in the drawer, saved with the rest of this config
  const [quotaDraft, setQuotaDraft] = useState<string | null>(null);
  const quotaNum = Number(quotaDraft);
  const quotaValid = quotaDraft !== null && /^\d+$/.test(quotaDraft.trim()) && quotaNum <= 1000;
  async function saveQuota() {
    await save('freeWaQuota', { freeWaQuota: quotaNum });
    setQuotaDraft(null);
  }

  // Sends that mail to the signed-in admin only, so the design can be checked in a real inbox
  const [previewNote, setPreviewNote] = useState('');
  async function preview(key: string) {
    setSaving(`preview:${key}`);
    try {
      const res = await api.post(`/admin/wa-templates/seller-emails/${key}/preview`);
      setPreviewNote(`Preview sent to ${res.data.to}`);
    } catch (e) {
      setPreviewNote((e as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Could not send the preview');
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="animate-fade-in">
      <div className="page-header flex-between">
        <div>
          <h1 className="page-title">WhatsApp Templates</h1>
          <p className="page-sub">Choose which order-status messages are sent to customers. Changes apply within ~30 seconds.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={load}>Refresh</button>
      </div>

      {error && <p style={{ color: 'var(--red, #c00)', marginBottom: 12 }}>{error}</p>}
      {!cfg ? (
        <>
          <div className="admin-card" style={{ marginBottom: 16 }}>
            <div className="card-header flex-between">
              <div style={{ flex: 1 }}>
                <Sk w="220px" h={14} mb={8} />
                <Sk w="340px" h={11} />
              </div>
              <Sk w={40} h={22} r={999} />
            </div>
          </div>
          <div className="admin-card">
            <table className="admin-table">
              <thead>
                <tr><th>Order status</th><th>Template</th><th>Send</th></tr>
              </thead>
              <tbody>
                <SkRows n={7} cols={3} />
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="admin-card" style={{ marginBottom: 16 }}>
            <div className="card-header flex-between">
              <div>
                <strong>Customer order notifications</strong>
                <p className="page-sub">Master switch. When off, no order message is sent for any status.</p>
              </div>
              <Toggle label="Customer order notifications" checked={cfg.masterEnabled} disabled={saving === 'master'} onChange={(v) => save('master', { masterEnabled: v })} />
            </div>
          </div>

          <div className="admin-card" style={{ marginBottom: 16 }}>
            <div className="card-header flex-between">
              <div>
                <strong>Free messages for new Free-plan tenants: {cfg.freeWaQuota ?? 2}</strong>
                <p className="page-sub">
                  How many customer order messages (order placed, dispatched) a Free tenant gets before buying credits.
                  Applies to tenants who sign up after a change. Existing tenants keep what they were given.
                </p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setQuotaDraft(String(cfg.freeWaQuota ?? 2))}>Edit</button>
            </div>
          </div>

          <div className="admin-card" style={{ marginBottom: 16 }}>
            <div className="card-header flex-between">
              <div>
                <strong>Bill link in the dispatched message</strong>
                <p className="page-sub">
                  Sends the dispatched message with a button to the customer&apos;s bill, for tenants that have &quot;Send bill at dispatch&quot; on.
                  Turn on only after Meta has approved{' '}
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{cfg.billLinkTemplate || 'om_order_dispatched_bill'}</span>.
                </p>
              </div>
              <Toggle label="Bill link in the dispatched message" checked={!!cfg.billLink} disabled={saving === 'billLink'} onChange={(v) => save('billLink', { billLink: v })} />
            </div>
          </div>

          <div className="admin-card" style={{ marginBottom: 16 }}>
            <div className="card-header flex-between">
              <div>
                <strong>&quot;Track order&quot; button on placed and dispatched messages</strong>
                <p className="page-sub">
                  Adds a button that opens the customer&apos;s order status page. Applies to every tenant, so turn on only after Meta has approved{' '}
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{cfg.trackLinkTemplates?.new || 'om_order_placed_track'}</span> and{' '}
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{cfg.trackLinkTemplates?.dispatched || 'om_order_dispatched_track'}</span>{' '}
                  on the Ordermatrix number and on every tenant&apos;s own number.
                </p>
              </div>
              <Toggle label="Track order button" checked={!!cfg.trackLink} disabled={saving === 'trackLink'} onChange={(v) => save('trackLink', { trackLink: v })} />
            </div>
          </div>

          {cfg.firstOrderNudgeTemplate && (
            <div className="admin-card" style={{ marginBottom: 16 }}>
              <div className="card-header flex-between">
                <div>
                  <strong>First-order reminder to new sellers</strong>
                  <p className="page-sub">
                    Every day at 10:30 am, sellers who signed up 20 to 72 hours ago and have no order yet get one WhatsApp reminder from the Ordermatrix number. Turn on only after Meta has approved{' '}
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{cfg.firstOrderNudgeTemplate}</span>.
                    {' '}Due at the next run: {cfg.firstOrderNudgeDueToday ?? 0} · sent so far: {cfg.firstOrderNudgeSent ?? 0}.
                  </p>
                </div>
                <Toggle label="First-order reminder" checked={!!cfg.firstOrderNudge} disabled={saving === 'firstOrderNudge'} onChange={(v) => save('firstOrderNudge', { firstOrderNudge: v })} />
              </div>
            </div>
          )}

          {(cfg.reminders || []).map((r) => (
            <div key={r.key} className="admin-card" style={{ marginBottom: 16 }}>
              <div className="card-header flex-between">
                <div>
                  <strong>{REMINDER_COPY[r.key]?.title || r.key}</strong>
                  <p className="page-sub">
                    {REMINDER_COPY[r.key]?.who} One WhatsApp message each, at 11:00 am. Turn on only after Meta has approved{' '}
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{r.template}</span>.
                    {' '}Due at the next run: {r.dueToday} · sent so far: {r.sent}.
                  </p>
                </div>
                <Toggle label={REMINDER_COPY[r.key]?.title || r.key} checked={r.enabled} disabled={saving === r.key} onChange={(v) => save(r.key, { [r.key]: v })} />
              </div>
            </div>
          ))}

          {!!cfg.sellerEmails?.length && (
            <div className="admin-card" style={{ marginBottom: 16 }}>
              <div className="card-header">
                <strong>Seller emails</strong>
                <p className="page-sub">
                  Sent every day at 11:30 am to the owner&apos;s email, once per seller per mail. Test accounts and owners who unsubscribed are skipped.
                  {previewNote && <> <strong>{previewNote}.</strong></>}
                </p>
              </div>
              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr><th>Email</th><th>Goes to</th><th>Due</th><th>Sent</th><th>Send</th><th></th></tr>
                  </thead>
                  <tbody>
                    {cfg.sellerEmails.map((m) => (
                      <tr key={m.key}>
                        <td><strong>{m.title}</strong><div className="page-sub">{m.subject}</div></td>
                        <td>{m.who}</td>
                        <td>{m.dueToday}</td>
                        <td>{m.sent}</td>
                        <td><Toggle label={m.title} checked={m.enabled} disabled={saving === m.key} onChange={(v) => save(m.key, { sellerEmails: { [m.key]: v } })} /></td>
                        <td><button className="btn btn-ghost btn-sm" disabled={saving === `preview:${m.key}`} onClick={() => preview(m.key)}>Send me a preview</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="admin-card">
            <table className="admin-table">
              <thead>
                <tr><th>Order status</th><th>Template</th><th>Send</th></tr>
              </thead>
              <tbody>
                {cfg.templates.map((t) => (
                  <tr key={t.status}>
                    <td><span className="cell-main">{LABELS[t.status] || t.status}</span></td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{t.template}{t.available === false && <span className="badge badge-gray" style={{ marginLeft: 8, fontSize: 10 }}>Template not created</span>}</td>
                    <td>
                      <Toggle label={LABELS[t.status] || t.status} checked={t.enabled} disabled={saving === t.status || t.available === false} onChange={(v) => save(t.status, { statuses: { [t.status]: v } })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Drawer
        open={quotaDraft !== null}
        title="Free messages"
        subtitle="New Free-plan tenants"
        onClose={() => setQuotaDraft(null)}
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setQuotaDraft(null)}>Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={saveQuota} disabled={!quotaValid || saving === 'freeWaQuota'}>
              {saving === 'freeWaQuota' ? 'Saving…' : 'Save'}
            </button>
          </>
        }
      >
        <label className="form-label" htmlFor="free-wa-quota">Free messages per new tenant</label>
        <input id="free-wa-quota" className="admin-input" inputMode="numeric" value={quotaDraft ?? ''} onChange={(e) => setQuotaDraft(e.target.value)} />
        <p className="page-sub" style={{ marginTop: 8 }}>
          A whole number from 0 to 1000. With 2, a tenant&apos;s first order gets its placed and dispatched messages free.
          Tenants who have already signed up are not changed.
        </p>
      </Drawer>
    </div>
  );
}
