import { useEffect, useState } from 'react';
import api from '@/services/api';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';

interface Subject { id: string; name: string; code: string; credits: number; semesterName: string }

export default function Subjects() {
  const [items, setItems] = useState<Subject[]>([]);
  const [message, setMessage] = useState('Loading...');

  useEffect(() => {
    api.get<Subject[]>('/admin/subjects')
        .then(r => { setItems(r.data); setMessage(r.data.length ? '' : 'No subjects.'); })
        .catch(e => setMessage(errorText(e)));
  }, []);

  return (
      <div>
        <PageHeader title="Subjects" subtitle="Subjects (set up by Admin)" />
        <Card>
          <CardBody className="space-y-2">
            {message && <p className="text-sm text-slate-500">{message}</p>}
            {items.map(s => <p key={s.id} className="border-b pb-2">{s.name} ({s.code}) · {s.semesterName} · {s.credits} credits</p>)}
          </CardBody>
        </Card>
      </div>
  );
}
