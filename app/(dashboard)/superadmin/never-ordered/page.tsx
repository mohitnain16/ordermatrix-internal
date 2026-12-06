'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import api from '../../../../lib/api';
import { SkRows } from '../../../../components/ui/Skeleton';
import Drawer from '../../../../components/ui/Drawer';
import { CheckCircle2, Circle, ExternalLink, Mail, Phone, StickyNote } from 'lucide-react';
import { fmtPhone } from '@/lib/phone';

interface Row {
  _id: string;
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  planId: string;
  createdAt: string;
  lastActive: string | null;
  leadContacted?: { contacted: boolean; contactedAt?: string };
  noteCount: number;
  lastNote: string | null;
  lastNoteAt: string | null;
  waLink: string | null;
}

type Filter = 'todo' | 'contacted' | 'all';

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—';
const daysAgo = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000);

export default function NeverOrderedPage() {
  const [rows, setRows]       = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed]   = useState(false);
  const [filter, setFilter]   = useState<Filter>('todo');
  const [noteFor, setNoteFor] = useState<Row | null>(null);
  const [note, setNote]       = useState('');
  const [saving, setSaving]   = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/activation/never-ordered');
      setRows(res.data.tenants);
      setFailed(false);
    } catch { setFailed(true); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function toggleContacted(r: Row) {
    const next = !r.leadContacted?.contacted;
    try {
      await api.put(`/admin/leads/${r._id}/contacted`, { contacted: next });
      setRows(rs => rs.map(x => x._id === r._id
        ? { ...x, leadContacted: { contacted: next, contactedAt: next ? new Date().toISOString() : undefined } }
        : x));
    } catch { /**/ }
  }

  async function saveNote() {
    if (!noteFor || !note.trim()) return;
    setSaving(true);
    try {
      await api.post(`/admin/support/notes/${noteFor._id}`, { note: note.trim() });
      setRows(rs => rs.map(x => x._id === noteFor._id
        ? { ...x, noteCount: x.noteCount + 1, lastNote: note.trim(), lastNoteAt: new Date().toISOString() }
        : x));
      setNoteFor(null);
      setNote('');
    } catch { /**/ }
    setSaving(false);
  }

  const contactedCount = rows.filter(r => r.leadContacted?.contacted).length;
  const shown = rows.filter(r =>
    filter === 'all' ? true : filter === 'contacted' ? r.leadContacted?.contacted : !r.leadContacted?.contacted);

  return (
    <div className="animate-fade-in">
      <div className="page-header flex-between">
        <div>
          <h1 className="page-title">Never Ordered</h1>
          <p className="page-sub">
            Signed up but no order yet — {rows.length} tenants, {contactedCount} contacted
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select className="admin-input" style={{ width: 'auto' }} value={filter} onChange={e => setFilter(e.target.value as Filter)}>
            <option value="todo">To contact</option>
            <option value="contacted">Contacted</option>
            <option value="all">All</option>
          </select>
          <button className="btn btn-ghost btn-sm" onClick={load}>Refresh</button>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '16px 20px' }}>
          <table className="admin-table"><tbody><SkRows rows={8} cols={6} /></tbody></table>
        </div>
      ) : failed ? (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--ink-3)' }}>
          Failed to load. <button className="btn btn-ghost btn-sm" onClick={load}>Retry</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--ink-3)' }}>
          Nobody in this list.
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Business</th><th>Signed up</th><th>Last active</th><th>Phone</th>
                  <th>Reach out</th><th>Last note</th><th>Contacted</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(r => {
                  const contacted = !!r.leadContacted?.contacted;
                  return (
                    <tr key={r._id} style={{ opacity: contacted ? 0.6 : 1 }}>
                      <td>
                        <Link href={`/superadmin/tenants/${r._id}`} style={{ fontWeight: 600, color: 'var(--ink)', fontSize: 13, textDecoration: 'none' }}>
                          {r.businessName}
                        </Link>
                        <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 1 }}>{r.ownerName} · {r.email}</div>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--ink-3)' }}>{fmtDate(r.createdAt)} · {daysAgo(r.createdAt)}d</td>
                      <td style={{ fontSize: 12, color: 'var(--ink-3)' }}>{r.lastActive ? `${daysAgo(r.lastActive)}d ago` : 'Never'}</td>
                      <td style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>{fmtPhone(r.phone) || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {r.waLink && (
                            <a
                              href={r.waLink}
                              target="om-wa-outreach" // one reused WhatsApp tab: WhatsApp Web only works in a single tab
                              rel="noopener noreferrer"
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--green-text)' }}
                              onClick={() => { if (!contacted) toggleContacted(r); }} // opening the chat marks them contacted
                            >
                              <Phone size={12} style={{ marginRight: 4 }} />WhatsApp<ExternalLink size={10} style={{ marginLeft: 4 }} />
                            </a>
                          )}
                          <a
                            href={`mailto:${r.email}?subject=${encodeURIComponent('Need help adding your first order on Ordermatrix?')}`}
                            className="btn btn-ghost btn-sm"
                          >
                            <Mail size={12} style={{ marginRight: 4 }} />Email
                          </a>
                        </div>
                      </td>
                      <td style={{ maxWidth: 240 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setNoteFor(r); setNote(''); }}>
                          <StickyNote size={12} style={{ marginRight: 4 }} />{r.noteCount ? `Add (${r.noteCount})` : 'Add note'}
                        </button>
                        {r.lastNote && (
                          <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.lastNote}>
                            {fmtDate(r.lastNoteAt)}: {r.lastNote}
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          onClick={() => toggleContacted(r)}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 5, background: 'none', border: 'none',
                            cursor: 'pointer', color: contacted ? 'var(--green)' : 'var(--ink-4)', fontSize: 12, fontWeight: 600,
                          }}
                          title={contacted && r.leadContacted?.contactedAt ? `Contacted ${fmtDate(r.leadContacted.contactedAt)}` : 'Mark as contacted'}
                        >
                          {contacted ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                          {contacted ? 'Done' : 'Mark'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Drawer
        open={!!noteFor}
        title="Add note"
        subtitle={noteFor?.businessName}
        onClose={() => setNoteFor(null)}
        footer={
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setNoteFor(null)}>Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={saveNote} disabled={saving || !note.trim()}>
              {saving ? 'Saving…' : 'Save note'}
            </button>
          </>
        }
      >
        {noteFor?.lastNote && (
          <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Last note ({fmtDate(noteFor.lastNoteAt)}): {noteFor.lastNote}</div>
        )}
        <textarea
          className="admin-input"
          rows={5}
          autoFocus
          placeholder="What happened on the call or chat?"
          value={note}
          onChange={e => setNote(e.target.value)}
        />
      </Drawer>
    </div>
  );
}
