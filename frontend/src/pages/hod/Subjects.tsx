import { useEffect, useState } from 'react';
import api from '@/services/api';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { LoadingState } from '@/components/common/LoadingState';

interface Subject { id: string; name: string; code: string; credits: number; semesterName: string }

export default function Subjects() {
  const [items, setItems] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get<Subject[]>('/admin/subjects')
        .then(r => { setItems(r.data); setMessage(r.data.length ? '' : 'No subjects.'); })
        .catch(e => setMessage(errorText(e)))
        .finally(() => setLoading(false));
  }, []);

  return (
      <div>
        <PageHeader title="Subjects" subtitle="Subjects (set up by Admin)" />
        <Card>
          <CardBody className="space-y-2">
            {loading ? <LoadingState message="Loading subjects..." /> : (
                <>
                  {message && <p className="text-sm text-slate-500">{message}</p>}
                  {items.map(s => <p key={s.id} className="border-b pb-2">{s.name} ({s.code}) · {s.semesterName} · {s.credits} credits</p>)}
                </>
            )}
          </CardBody>
        </Card>
      </div>
  );
}
