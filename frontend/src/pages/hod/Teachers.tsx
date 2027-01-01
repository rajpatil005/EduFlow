import { useEffect, useState } from 'react';
import api from '@/services/api';
import { getMyDepartment, type DepartmentOverview } from '@/services/hodDepartment';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { LoadingState } from '@/components/common/LoadingState';

const empty = { name: '', email: '', password: '', employeeId: '' };

export default function Teachers() {
  const { showToast } = useToast();
  const [dept, setDept] = useState<DepartmentOverview | null>(null);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => getMyDepartment()
      .then(d => { setDept(d); setMessage(d ? '' : 'You are not assigned as HOD of any department.'); })
      .catch(e => setMessage(errorText(e)))
      .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!dept) return;
    if (Object.values(form).some(v => !v.trim())) return showToast('Fill all fields', 'error');
    if (form.password.length < 8) return showToast('Password must be at least 8 characters', 'error');
    setBusy(true);
    try {
      await api.post('/hod/teachers', { ...form, departmentId: dept.departmentId });
      showToast('Teacher added', 'success');
      setForm(empty);
      await load();
    } catch (e) {
      showToast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const box = 'rounded border px-3 py-2 text-slate-900';
  const field = (key: keyof typeof empty, placeholder: string, type = 'text') => (
      <input className={box} type={type} placeholder={placeholder} value={form[key]}
             onChange={e => setForm({ ...form, [key]: e.target.value })} />
  );

  return (
      <div>
        <PageHeader title="Teachers" subtitle={dept ? `Teachers of ${dept.departmentName}` : 'Teachers of your department'} />
        {loading ? <LoadingState message="Loading teachers..." /> : (
            <>
              {message && <p className="mb-3 text-sm text-slate-500">{message}</p>}
        {dept && (
            <>
              <Card className="mb-5">
                <CardBody className="grid gap-3 sm:grid-cols-3">
                  {field('name', 'Name')}
                  {field('email', 'Email', 'email')}
                  {field('password', 'Password (min 8)', 'password')}
                  {field('employeeId', 'Employee ID')}
                  <Button disabled={busy} onClick={add}>Add Teacher</Button>
                </CardBody>
              </Card>
              <Card>
                <CardBody className="space-y-2">
                  {dept.teachers.map(t => (
                      <p key={t.teacherId} className="border-b pb-2">
                        {t.name} · {t.employeeId} · {t.email}{t.isActive ? '' : ' (inactive)'}
                      </p>
                  ))}
                </CardBody>
              </Card>
            </>
        )}
            </>
        )}
      </div>
  );
}
