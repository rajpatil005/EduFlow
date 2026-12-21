import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '@/services/api';
import type { Assessment } from '@/services/teacherDashboardApi';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';

type Item = Assessment & { maxMarks: number };
interface Row { studentId: string; name: string; rollNo: string | null; marksObtained: number | null }

export default function MarksEntry() {
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const id = params.get('id') ?? '';
  const [items, setItems] = useState<Item[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const fail = (e: unknown) => showToast(errorText(e), 'error');
  const current = items.find(a => a.id === id);
  const locked = !current || !['DRAFT', 'RETURNED'].includes(current.status);

  const loadItems = () => api.get<Item[]>('/teacher/assessments').then(r => setItems(r.data)).catch(fail);
  useEffect(() => { loadItems(); }, []);

  useEffect(() => {
    setRows([]);
    setMarks({});
    if (!id) return;
    let stale = false;
    api.get<Row[]>(`/teacher/assessments/${id}/students`).then(r => {
      if (stale) return;
      setRows(r.data);
      setMarks(Object.fromEntries(r.data.map(s => [s.studentId, s.marksObtained?.toString() ?? ''])));
    }).catch(fail);
    return () => { stale = true; };
  }, [id]);

  const save = async (submit: boolean) => {
    if (!current) return;
    const filled = rows
        .filter(s => marks[s.studentId] !== '')
        .map(s => ({ studentId: s.studentId, marksObtained: Number(marks[s.studentId]) }));
    if (!filled.length) return showToast('Enter marks first', 'error');
    if (filled.some(m => !(m.marksObtained >= 0 && m.marksObtained <= current.maxMarks)))
      return showToast(`Marks must be between 0 and ${current.maxMarks}`, 'error');
    if (submit && filled.length < rows.length) return showToast('Enter marks for all students', 'error');
    if (submit && !window.confirm('Submit? Marks cannot be edited after submit.')) return;

    setBusy(true);
    try {
      await api.put(`/teacher/assessments/${id}/marks`, { marks: filled });
      if (submit) {
        await api.post(`/teacher/assessments/${id}/submit`);
        await loadItems();
      }
      showToast(submit ? 'Submitted' : 'Marks saved', 'success');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  return (
      <div>
        <PageHeader title="Marks Entry" subtitle="Select an assessment and enter marks" />
        <Card>
          <CardBody className="space-y-4">
            <Select label="Assessment" value={id} onChange={e => setParams(e.target.value ? { id: e.target.value } : {})}>
              <option value="">Select assessment</option>
              {items.map(a => <option key={a.id} value={a.id}>{a.name} ({a.status})</option>)}
            </Select>

            {current?.reviewRemark && <p className="text-sm text-amber-600">Remark: {current.reviewRemark}</p>}

            {rows.map(s => (
                <div key={s.studentId} className="flex items-center justify-between gap-3 border-b pb-2">
                  <span>{s.rollNo} {s.name}</span>
                  <input
                      type="number" min={0} max={current?.maxMarks} step="0.5" disabled={locked}
                      className="w-24 rounded border px-2 py-1 text-slate-900"
                      value={marks[s.studentId] ?? ''}
                      onChange={e => setMarks({ ...marks, [s.studentId]: e.target.value })}
                  />
                </div>
            ))}

            {rows.length > 0 && (
                <div className="flex gap-2">
                  <Button variant="outline" disabled={locked || busy} onClick={() => save(false)}>Save Draft</Button>
                  <Button disabled={locked || busy} onClick={() => save(true)}>Submit</Button>
                </div>
            )}
          </CardBody>
        </Card>
      </div>
  );
}
