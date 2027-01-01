import { useEffect, useState } from 'react';
import api from '@/services/api';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { TableSkeleton } from '@/components/common/LoadingState';

interface Staff { teacherId: string; name: string; employeeId: string; isActive: boolean }
interface Overview {
  departmentId: string;
  departmentName: string;
  departmentCode: string;
  hod: Staff | null;
  teachers: Staff[];
}

export default function HodManagement() {
  const { showToast } = useToast();
  const [rows, setRows] = useState<Overview[]>([]);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const fail = (e: unknown) =>
      showToast(errorText(e).replace('(409)', '(already HOD / conflict)').replace('(400)', '(inactive teacher / invalid)'), 'error');

  const load = async () => {
    try {
      const { data } = await api.get<{ id: string }[]>('/departments');
      const views = await Promise.all(data.map(d => api.get<Overview>(`/departments/${d.id}/overview`)));
      setRows(views.map(v => v.data));
    } catch (e) {
      fail(e);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const assign = async (departmentId: string) => {
    const teacherId = pick[departmentId];
    if (!teacherId) return showToast('Select a teacher', 'error');
    setBusy(departmentId);
    try {
      await api.post(`/admin/departments/${departmentId}/hod`, { teacherId });
      showToast('HOD assigned. The teacher must log in again.', 'success');
      setPick({ ...pick, [departmentId]: '' });
      await load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  return (
      <div>
        <PageHeader title="HOD Management" subtitle="Assign a teacher as Head of Department" />
        {loading ? <TableSkeleton rows={4} /> : (
            <>
              {rows.length === 0 && <p className="text-sm text-slate-500">No departments.</p>}
        <div className="space-y-4">
          {rows.map(d => {
            const candidates = d.teachers.filter(t => t.isActive && t.teacherId !== d.hod?.teacherId);
            return (
                <Card key={d.departmentId}>
                  <CardBody className="space-y-3">
                    <div>
                      <p className="font-semibold">{d.departmentName} ({d.departmentCode})</p>
                      <p className="text-sm text-slate-500">
                        Current HOD: {d.hod ? <b className="text-indigo-700">{d.hod.name}</b> : 'Not assigned'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <select
                          className="rounded border px-3 py-2 text-slate-900"
                          value={pick[d.departmentId] ?? ''}
                          onChange={e => setPick({ ...pick, [d.departmentId]: e.target.value })}
                      >
                        <option value="">{candidates.length ? 'Select teacher' : 'No teachers in this department'}</option>
                        {candidates.map(t => <option key={t.teacherId} value={t.teacherId}>{t.name} ({t.employeeId})</option>)}
                      </select>
                      <Button disabled={busy === d.departmentId} onClick={() => assign(d.departmentId)}>
                        {d.hod ? 'Change HOD' : 'Assign HOD'}
                      </Button>
                    </div>
                  </CardBody>
                </Card>
            );
          })}
        </div>
            </>
        )}
      </div>
  );
}
