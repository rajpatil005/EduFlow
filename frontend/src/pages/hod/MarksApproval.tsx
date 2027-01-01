import { useEffect, useState } from 'react';
import api from '@/services/api';
import { errorText } from '@/services/departmentApi';
import type { Assessment } from '@/services/teacherDashboardApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { LoadingState } from '@/components/common/LoadingState';

interface Row { studentId: string; name: string; rollNo: string | null; marksObtained: number | null }

export default function MarksApproval() {
  const { showToast } = useToast();
  const [items, setItems] = useState<(Assessment & { maxMarks: number })[]>([]);
  const [openId, setOpenId] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const fail = (e: unknown) => showToast(errorText(e), 'error');
  const load = () => {
    setLoading(true);
    api.get('/hod/assessments')
        .then(r => { setItems(r.data); setMessage(r.data.length ? '' : 'No submitted marks to review.'); })
        .catch(e => setMessage(errorText(e)))
        .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  useEffect(() => {
    setRows([]);
    setRemark('');
    if (!openId) return;
    let stale = false;
    api.get<Row[]>(`/hod/assessments/${openId}/marks`)
        .then(r => { if (!stale) setRows(r.data); })
        .catch(fail);
    return () => { stale = true; };
  }, [openId]);

  const act = async (kind: 'approve' | 'return') => {
    if (kind === 'return' && !remark.trim()) return showToast('Write a correction remark', 'error');
    setBusy(true);
    try {
      await api.post(`/hod/assessments/${openId}/${kind}`, kind === 'return' ? { remark } : undefined);
      showToast(kind === 'approve' ? 'Approved' : 'Returned to teacher', 'success');
      setOpenId('');
      await load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  return (
      <div>
        <PageHeader title="Marks Approval" subtitle="Review marks submitted by teachers" />
        {loading ? <LoadingState message="Loading submissions..." /> : (
            <>
              {message && <p className="mb-3 text-sm text-slate-500">{message}</p>}
              <div className="space-y-3">
          {items.map(a => (
              <Card key={a.id}>
                <CardBody className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{a.name}</p>
                      <p className="text-xs text-slate-500">{a.assessmentDate} · Max {a.maxMarks} · {a.status}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setOpenId(openId === a.id ? '' : a.id)}>
                      {openId === a.id ? 'Close' : 'Review'}
                    </Button>
                  </div>
                  {openId === a.id && (
                      <>
                        {rows.map(r => (
                            <p key={r.studentId} className="flex justify-between border-b pb-1 text-sm">
                              <span>{r.rollNo} {r.name}</span><span>{r.marksObtained ?? '-'}</span>
                            </p>
                        ))}
                        <textarea className="w-full rounded border p-2 text-slate-900" placeholder="Correction remark (needed to return)"
                                  value={remark} onChange={e => setRemark(e.target.value)} />
                        <div className="flex gap-2">
                          <Button disabled={busy} onClick={() => act('approve')}>Approve</Button>
                          <Button variant="outline" disabled={busy} onClick={() => act('return')}>Return</Button>
                        </div>
                      </>
                  )}
                </CardBody>
              </Card>
          ))}
              </div>
            </>
        )}
      </div>
  );
}
