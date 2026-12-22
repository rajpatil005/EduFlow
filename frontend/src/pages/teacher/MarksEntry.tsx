import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClipboardEvent, KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileSpreadsheet, Search } from 'lucide-react';
import api from '@/services/api';
import type { Assessment } from '@/services/teacherDashboardApi';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import ProformaSheet from '@/components/teacher/ProformaSheet';

type Item = Assessment & { maxMarks: number };

interface Row {
  studentId: string;
  name: string;
  enrollmentNo: string;
  rollNo: string | null;
  marksObtained: number | null;
}

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-300',
  RETURNED: 'bg-amber-50 text-amber-800 border-amber-300',
  SUBMITTED: 'bg-blue-50 text-blue-700 border-blue-300',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-300',
};

function parseMark(raw: string, maxMarks: number): { valid: boolean; value: number | null } {
  const trimmed = raw.trim();
  if (trimmed === '') return { valid: true, value: null };
  const num = Number(trimmed);
  if (Number.isNaN(num) || num < 0 || num > maxMarks) {
    return { valid: false, value: null };
  }
  return { valid: true, value: num };
}

export default function MarksEntry() {
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const id = params.get('id') ?? '';

  const [items, setItems] = useState<Item[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [savedMarks, setSavedMarks] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewMode, setViewMode] = useState<'SINGLE' | 'UT' | 'CIE'>('SINGLE');

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const fail = (e: unknown) => showToast(errorText(e), 'error');
  const current = items.find(a => a.id === id);
  const maxMarks = current?.maxMarks ?? 0;
  const locked = !current || !['DRAFT', 'RETURNED'].includes(current.status);

  const loadItems = () => api.get<Item[]>('/teacher/assessments').then(r => setItems(r.data)).catch(fail);

  useEffect(() => {
    loadItems();
  }, []);

  useEffect(() => {
    setRows([]);
    setMarks({});
    setSavedMarks({});
    setSearch('');
    setActiveId(null);
    if (!id) return;

    let stale = false;
    api.get<Row[]>(`/teacher/assessments/${id}/students`).then(r => {
      if (stale) return;
      const initial = Object.fromEntries(
        r.data.map(s => [s.studentId, s.marksObtained?.toString() ?? ''])
      );
      setRows(r.data);
      setMarks(initial);
      setSavedMarks(initial);
    }).catch(fail);

    return () => {
      stale = true;
    };
  }, [id]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r =>
      (r.rollNo ?? '').toLowerCase().includes(q) ||
      r.enrollmentNo.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const stats = useMemo(() => {
    let filledCount = 0;
    let invalidCount = 0;
    const validValues: number[] = [];

    for (const r of rows) {
      const parsed = parseMark(marks[r.studentId] ?? '', maxMarks);
      if (!parsed.valid) {
        invalidCount++;
      } else if (parsed.value !== null) {
        filledCount++;
        validValues.push(parsed.value);
      }
    }

    const avg = validValues.length
      ? (validValues.reduce((a, b) => a + b, 0) / validValues.length).toFixed(1)
      : '—';
    const highest = validValues.length ? Math.max(...validValues) : '—';
    const lowest = validValues.length ? Math.min(...validValues) : '—';

    return { total: rows.length, filledCount, invalidCount, avg, highest, lowest };
  }, [rows, marks, maxMarks]);

  const hasUnsavedChanges = useMemo(
    () => rows.some(r => (marks[r.studentId] ?? '') !== (savedMarks[r.studentId] ?? '')),
    [rows, marks, savedMarks]
  );

  const focusCellAt = (index: number) => {
    const target = visibleRows[index];
    if (!target) return;
    const el = inputRefs.current[target.studentId];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>, rowIndex: number) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      focusCellAt(rowIndex + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusCellAt(rowIndex - 1);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>, startIndex: number) => {
    if (locked) return;
    const text = e.clipboardData.getData('text');
    if (!/[\r\n]/.test(text)) return;

    e.preventDefault();
    const lines = text.split(/\r?\n/).map(line => line.split('\t')[0].trim());
    if (lines.length > 1 && lines[lines.length - 1] === '') {
      lines.pop();
    }

    setMarks(prev => {
      const next = { ...prev };
      lines.forEach((val, offset) => {
        const target = visibleRows[startIndex + offset];
        if (target) next[target.studentId] = val;
      });
      return next;
    });
    showToast(`Pasted ${Math.min(lines.length, visibleRows.length - startIndex)} rows`, 'success');
  };

  const save = async (submit: boolean) => {
    if (!current) return;
    if (stats.invalidCount > 0) {
      return showToast(`Fix ${stats.invalidCount} invalid mark(s) (0 – ${maxMarks}) first`, 'error');
    }

    const filled = rows
      .filter(s => (marks[s.studentId] ?? '').trim() !== '')
      .map(s => ({ studentId: s.studentId, marksObtained: Number(marks[s.studentId].trim()) }));

    if (!filled.length) return showToast('Enter marks first', 'error');
    if (submit && filled.length < rows.length) {
      return showToast('Enter marks for all students before submitting', 'error');
    }
    if (submit && !window.confirm('Submit marks? They cannot be edited after submission.')) {
      return;
    }

    setBusy(true);
    try {
      await api.put(`/teacher/assessments/${id}/marks`, { marks: filled });
      setSavedMarks({ ...marks });
      if (submit) {
        await api.post(`/teacher/assessments/${id}/submit`);
        await loadItems();
      }
      showToast(submit ? 'Submitted for HOD approval' : 'Draft marks saved', 'success');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Marks Entry"
        subtitle="Spreadsheet view — enter per-assessment marks or switch to University Proforma-C / Proforma-E"
      />

      <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setViewMode('SINGLE')}
          className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
            viewMode === 'SINGLE'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Assessment Sheet
        </button>
        <button
          type="button"
          onClick={() => setViewMode('UT')}
          className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
            viewMode === 'UT'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          PROFORMA-C (Unit Test)
        </button>
        <button
          type="button"
          onClick={() => setViewMode('CIE')}
          className={`rounded-md px-4 py-2 text-sm font-semibold transition ${
            viewMode === 'CIE'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          PROFORMA-E (CIE + Final)
        </button>
      </div>

      {viewMode !== 'SINGLE' ? (
        <ProformaSheet mode={viewMode} />
      ) : (
      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-[260px] flex-1">
              <Select
                label="Assessment"
                value={id}
                onChange={e => setParams(e.target.value ? { id: e.target.value } : {})}
              >
                <option value="">Select assessment</option>
                {items.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.status})
                  </option>
                ))}
              </Select>
            </div>

            {current && (
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded border px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE[current.status] ?? 'bg-slate-100 text-slate-700 border-slate-300'}`}>
                  {current.status}
                </span>
                <span className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                  Max Marks: <strong className="tabular-nums">{maxMarks}</strong>
                </span>
                {hasUnsavedChanges && (
                  <span className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                    Unsaved changes
                  </span>
                )}
              </div>
            )}
          </div>

          {current?.reviewRemark && (
            <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              <strong>HOD Remark:</strong> {current.reviewRemark}
            </div>
          )}

          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-t border border-b-0 border-slate-300 bg-slate-100 px-3 py-2">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  <span>
                    {locked
                      ? 'Read-only sheet (already submitted/approved)'
                      : 'Tip: Press Enter or ↑/↓ to move cells, or paste a column from Excel (Ctrl+V)'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filter roll no or name..."
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      className="h-8 w-48 rounded border border-slate-300 bg-white pl-8 pr-2.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="-mt-4 max-h-[520px] overflow-auto border border-slate-300 bg-white">
                <table className="w-full border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="w-12 border-b border-r border-slate-300 px-2 py-2 text-center">#</th>
                      <th className="w-24 border-b border-r border-slate-300 px-3 py-2 text-right">Roll No</th>
                      <th className="w-36 border-b border-r border-slate-300 px-3 py-2 text-left">Enrollment No</th>
                      <th className="border-b border-r border-slate-300 px-3 py-2 text-left">Student Name</th>
                      <th className="w-36 border-b border-r border-slate-300 px-3 py-2 text-right">
                        Marks / {maxMarks}
                      </th>
                      <th className="w-24 border-b border-r border-slate-300 px-3 py-2 text-right">%</th>
                      <th className="w-28 border-b border-slate-300 px-3 py-2 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((s, idx) => {
                      const raw = marks[s.studentId] ?? '';
                      const parsed = parseMark(raw, maxMarks);
                      const isActive = activeId === s.studentId;
                      const pct = parsed.valid && parsed.value !== null && maxMarks > 0
                        ? `${((parsed.value / maxMarks) * 100).toFixed(1)}%`
                        : '—';

                      return (
                        <tr
                          key={s.studentId}
                          className={
                            isActive
                              ? 'bg-blue-50/70'
                              : idx % 2 === 1
                                ? 'bg-slate-50/50 hover:bg-slate-100/60'
                                : 'bg-white hover:bg-slate-100/60'
                          }
                        >
                          <td className="border-b border-r border-slate-200 bg-slate-50 px-2 py-1.5 text-center text-xs tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="border-b border-r border-slate-200 px-3 py-1.5 text-right font-mono text-xs tabular-nums text-slate-700">
                            {s.rollNo ?? '—'}
                          </td>
                          <td className="border-b border-r border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-600">
                            {s.enrollmentNo}
                          </td>
                          <td className="border-b border-r border-slate-200 px-3 py-1.5 font-medium text-slate-900">
                            {s.name}
                          </td>
                          <td className="border-b border-r border-slate-200 p-0">
                            <input
                              ref={el => { inputRefs.current[s.studentId] = el; }}
                              type="number"
                              min={0}
                              max={maxMarks}
                              step="0.5"
                              disabled={locked}
                              placeholder="—"
                              value={raw}
                              onFocus={() => setActiveId(s.studentId)}
                              onBlur={() => setActiveId(prev => (prev === s.studentId ? null : prev))}
                              onKeyDown={e => handleKeyDown(e, idx)}
                              onPaste={e => handlePaste(e, idx)}
                              onChange={e => setMarks(prev => ({ ...prev, [s.studentId]: e.target.value }))}
                              className={`h-9 w-full px-3 text-right font-mono text-sm tabular-nums focus:outline-none ${
                                !parsed.valid
                                  ? 'bg-red-50 text-red-700 ring-2 ring-inset ring-red-500'
                                  : isActive
                                    ? 'bg-white text-slate-900 ring-2 ring-inset ring-blue-600'
                                    : locked
                                      ? 'bg-slate-50 text-slate-500'
                                      : 'bg-transparent text-slate-900'
                              }`}
                            />
                          </td>
                          <td className="border-b border-r border-slate-200 px-3 py-1.5 text-right font-mono text-xs tabular-nums text-slate-600">
                            {pct}
                          </td>
                          <td className="border-b border-slate-200 px-2 py-1.5 text-center text-xs">
                            {!parsed.valid ? (
                              <span className="font-semibold text-red-600">Invalid</span>
                            ) : parsed.value !== null ? (
                              <span className="font-medium text-emerald-700">Entered</span>
                            ) : (
                              <span className="text-slate-400">Pending</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {visibleRows.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-3 py-6 text-center text-sm text-slate-500">
                          No students match "{search}".
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-b border border-t-0 border-slate-300 bg-slate-50 px-3 py-2.5 -mt-4">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span>
                    Filled: <strong className="tabular-nums text-slate-900">{stats.filledCount} / {stats.total}</strong>
                  </span>
                  <span>
                    Avg: <strong className="tabular-nums text-slate-900">{stats.avg}</strong>
                  </span>
                  <span>
                    High: <strong className="tabular-nums text-slate-900">{stats.highest}</strong>
                  </span>
                  <span>
                    Low: <strong className="tabular-nums text-slate-900">{stats.lowest}</strong>
                  </span>
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" disabled={locked || busy || stats.invalidCount > 0} onClick={() => save(false)}>
                    Save Draft
                  </Button>
                  <Button disabled={locked || busy || stats.invalidCount > 0} onClick={() => save(true)}>
                    Submit
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardBody>
      </Card>
      )}
    </div>
  );
}
