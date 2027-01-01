import { useEffect, useState } from 'react';
import api from '@/services/api';
import { errorText } from '@/services/departmentApi';
import type { Assessment } from '@/services/teacherDashboardApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { LoadingState } from '@/components/common/LoadingState';

type Item = Assessment & { maxMarks: number };
interface Row { name: string; rollNo: string | null; enrollmentNo: string | null; marksObtained: number | null }

const cell = (v: unknown) => {
  const t = String(v ?? '');
   return `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
};

export default function Reports() {
  const { showToast } = useToast();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get<Item[]>('/hod/assessments')
        .then(r => { setItems(r.data); setMessage(r.data.length ? '' : 'No assessments to report.'); })
        .catch(e => setMessage(errorText(e)))
        .finally(() => setLoading(false));
  }, []);

  const download = async (a: Item) => {
    try {
      const { data } = await api.get<Row[]>(`/hod/assessments/${a.id}/marks`);
      const lines = [['Roll No', 'Enrollment No', 'Name', `Marks (/${a.maxMarks})`],
        ...data.map(r => [r.rollNo, r.enrollmentNo, r.name, r.marksObtained])];
      const url = URL.createObjectURL(new Blob([lines.map(l => l.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${a.name}-marks.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      showToast(errorText(e), 'error');
    }
  };

  return (
      <div>
        <PageHeader title="Reports" subtitle="Download marks reports" />
        <Card>
           <CardBody className="space-y-3">
             {loading ? <LoadingState message="Loading reports..." /> : (
                 <>
                   {message && <p className="text-sm text-slate-500">{message}</p>}
                   {items.map(a => (
                       <div key={a.id} className="flex items-center justify-between border-b pb-2">
                          <span>{a.name} · {a.assessmentDate} · {a.status}</span>
                         <Button size="sm" variant="outline" onClick={() => download(a)}>Download CSV</Button>
                       </div>
                   ))}
                 </>
             )}
          </CardBody>
        </Card>
      </div>
  );
}
