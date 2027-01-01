import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { getMyDepartment } from '@/services/hodDepartment';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { LoadingState } from '@/components/common/LoadingState';

export default function  Dashboard() {
  const navigate  = useNavigate();
  const [ counts , setCounts] = useState<{ teachers? : number; pending?: number ; students?: number}>( {} );
  const [loading, setLoading] = useState(true);

  useEffect( () => {
    Promise.allSettled([
      getMyDepartment().then(d => setCounts(c => ({ ...c, teachers:d?.teachers.length ?? 0}))).catch( () => {}),
      api.get('/hod/assessments').then( r => setCounts( c => ({...c, pending: r.data.length }))).catch(() => {}),
      api.get('/admin/students').then( r => setCounts( c => ({...c, students: r.data.length }))).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  const cards = [
    {label : 'Teachers', value: counts.teachers, link: '/hod/teachers'},
    {label : 'Pending marks Approval ', value: counts.pending, link: '/hod/marks-approval'},
    {label : 'students', value:counts.students, link:'/hod/students'},
  ];

  return (
      <div>
        <PageHeader title="HOD Dashboard" subtitle="Department overview" />
        {loading ? <LoadingState message="Loading dashboard..." /> : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          {cards.map(c => (
              <div key={c.label} className="cursor-pointer" onClick={() => navigate(c.link)}>
                <Card hoverable>
                  <CardBody>
                    <p className="text-sm font-medium text-slate-500">{c.label}</p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{c.value ?? '...'}</p>
                  </CardBody>
                </Card>
              </div>
          ))}
        </div>
        )}
      </div>
  );
}