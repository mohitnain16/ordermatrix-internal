'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import api from '../../lib/api';

interface Props<T> {
  endpoint: string;                       // paginated admin list endpoint (page + limit)
  listKey: string;                        // key of the array in the response
  params?: Record<string, unknown>;       // current filters, so the export matches the screen
  filename: string;
  columns: [header: string, value: (row: T) => unknown][];
}

// Quote every cell; neutralise values a spreadsheet would run as a formula.
const cell = (v: unknown) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

/** Downloads every row of a paginated list (all pages, current filters) as a CSV file. */
export default function ExportCsv<T>({ endpoint, listKey, params, filename, columns }: Props<T>) {
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const rows: T[] = [];
      for (let page = 1; page <= 200; page++) {
        const res = await api.get(endpoint, { params: { ...params, page, limit: 100 } });
        const batch: T[] = res.data[listKey] || [];
        rows.push(...batch);
        if (batch.length < 100) break;
      }
      const csv = [columns.map(c => cell(c[0])).join(','), ...rows.map(r => columns.map(c => cell(c[1](r))).join(','))].join('\n');
      const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { /**/ }
    setBusy(false);
  }

  return (
    <button className="btn btn-ghost btn-sm" onClick={run} disabled={busy}>
      <Download size={13} style={{ marginRight: 5 }} />{busy ? 'Exporting…' : 'Export CSV'}
    </button>
  );
}
