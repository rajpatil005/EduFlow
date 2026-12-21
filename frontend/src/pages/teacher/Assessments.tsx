import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import type { Assessment } from '@/services/teacherDashboardApi';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import CreateAssessment from '@/components/common/CreateAssessment';

export default function Assessments() {
    const navigate = useNavigate();
    const [items, setItems] = useState<(Assessment & { maxMarks: number })[]>([]);
    const [message, setMessage] = useState('Loading...');

    const load = () => {
        api.get('/teacher/assessments')
            .then(r => { setItems(r.data); setMessage(r.data.length ? '' : 'No assessments yet.'); })
            .catch(e => setMessage(errorText(e)));
    };
    useEffect(load, []);

    return (
        <div>
            <PageHeader title="Assessments" subtitle="Your assessments" />
            <CreateAssessment onCreated={load} />
            <Card>
                <CardBody className="space-y-3">
                    {message && <p className="text-sm text-slate-500">{message}</p>}
                    {items.map(a => (
                        <div key={a.id} className="flex items-center justify-between gap-3 border-b pb-2">
                            <div>
                                <p className="font-medium">{a.name}</p>
                                <p className="text-xs text-slate-500">{a.assessmentDate} · Max {a.maxMarks} · {a.status}</p>
                            </div>
                            <Button size="sm" variant="outline" onClick={() => navigate(`/teacher/marks-entry?id=${a.id}`)}>Open</Button>
                        </div>
                    ))}
                </CardBody>
            </Card>
        </div>
    );
}
