import {useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {PageHeader} from '@/components/layout/PageHeader';
import {Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card';
import {Button} from '@/components/ui/Button';
import {LoadingState} from '@/components/common/LoadingState';
import { getTeacherDashboard } from '@/services/teacherDashboardApi';
import { errorText } from '@/services/departmentApi';

type Dashboard = Awaited<ReturnType<typeof getTeacherDashboard>>;

export default function TeacherDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getTeacherDashboard().then(setData).catch(e => setError(errorText(e))).finally(() => setLoading(false));
  }, []);

  const value = (key: keyof Dashboard['stats']) => data?.stats[key] ?? (error ? '-' : '...');

  const cards = [
    { label: 'My Subjects', value: value('subjects'), link: '/teacher/subjects' },
    { label: 'Total Students', value: value('students'), link: '/teacher/students' },
    { label: 'Pending Marks', value: value('pendingMarks'), link: '/teacher/marks-entry' },
    { label: 'Completed Marks', value: value('completedMarks'), link: '/teacher/reports' },
  ];

  const actions = [
    { label: 'Enter Marks', link: '/teacher/marks-entry' },
    { label: 'Mark Attendance', link: '/teacher/attendance' },
    { label: 'Download Reports', link: '/teacher/reports' },
  ];

  return (
      <div>
        <PageHeader
            title="Teacher Dashboard"
            subtitle="Here's an overview of your teaching activities"
            actions={<Button onClick={() => navigate('/teacher/marks-entry')}>+ Enter New Marks</Button>}
        />

        {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}

        {loading ? <LoadingState message="Loading dashboard..." /> : (
        <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          {cards.map(c => (
              <div key={c.label} className="cursor-pointer" onClick={() => navigate(c.link)}>
                <Card hoverable>
                  <CardBody>
                    <p className="text-sm font-medium text-slate-500">{c.label}</p>
                    <p className="text-3xl font-bold text-slate-900 mt-2">{c.value}</p>
                  </CardBody>
                </Card>
              </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Quick Actions</CardTitle></CardHeader>
            <CardBody className="space-y-3">
              {actions.map(a => (
                  <div
                      key={a.label}
                      className="flex justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 cursor-pointer"
                      onClick={() => navigate(a.link)}
                  >
                    <p className="font-medium text-slate-700">{a.label}</p>
                    <span className="text-slate-400">→</span>
                  </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader><CardTitle>Recent Activity</CardTitle></CardHeader>
            <CardBody className="space-y-4">
              {data?.recent.length === 0 && <p className="text-sm text-slate-500">No assessments yet.</p>}
              {data?.recent.map(a => (
                  <div key={a.id}>
                    <p className="text-sm font-medium text-slate-800">{a.name}: {a.status}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(a.when).toLocaleDateString('en-IN')}
                      {a.status === 'RETURNED' && a.reviewRemark ? ` · ${a.reviewRemark}` : ''}
                    </p>
                  </div>
              ))}
            </CardBody>
          </Card>
        </div>
        </>
        )}
      </div>
  );
}
