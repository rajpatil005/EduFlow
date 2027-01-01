import { useEffect, useState } from 'react';
import { subjectApi, subjectError, type TeacherSubject } from '@/services/subjectApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { LoadingState } from '@/components/common/LoadingState';

export default function MySubjects() {
    const [items, setItems] = useState<TeacherSubject[]>([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');

    useEffect(() => {
        subjectApi.mine()
            .then(d => { setItems(d); setMessage(d.length ? '' : 'No subjects assigned.'); })
            .catch(e => setMessage(subjectError(e)))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div>
            <PageHeader title="My Subjects" subtitle="Subjects assigned to you" />
            {loading ? <LoadingState message="Loading subjects..." /> : (
                <>
                    {message && <p className="text-sm text-slate-500">{message}</p>}
                    <div className="grid gap-4 sm:grid-cols-2">
                {items.map(s => (
                    <Card key={`${s.id}-${s.divisionName}`}>
                        <CardBody>
                            <p className="font-semibold">{s.name} ({s.code})</p>
                            <p className="text-sm text-slate-500">{s.semesterName} · {s.divisionName} · {s.credits} credits</p>
                        </CardBody>
                    </Card>
                ))}
                    </div>
                </>
            )}
        </div>
    );
}
