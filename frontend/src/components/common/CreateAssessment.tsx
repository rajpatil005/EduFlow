import { useEffect, useState } from 'react';
import api from '@/services/api';
import { subjectError } from '@/services/subjectApi';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

interface Assignment { id: string; subjectId: string; subjectName: string; divisionName: string }
interface Component { id: string; name: string; maxMarks: number }

export default function CreateAssessment({ onCreated }: { onCreated: () => void }) {
    const { showToast } = useToast();
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [components, setComponents] = useState<Component[]>([]);
    const [assignmentId, setAssignmentId] = useState('');
    const [componentId, setComponentId] = useState('');
    const [name, setName] = useState('');
    const [date, setDate] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        api.get<Assignment[]>('/teacher/assignments')
            .then(r => setAssignments(r.data))
            .catch(e => setMessage(subjectError(e)));
    }, []);

    const subjectId = assignments.find(a => a.id === assignmentId)?.subjectId;

    useEffect(() => {
        setComponents([]);
        setComponentId('');
        if (!subjectId) return;
        let stale = false;
        api.get<Component[]>(`/teacher/assessment-components?subjectId=${subjectId}`)
            .then(r => { if (!stale) setComponents(r.data); })
            .catch(e => setMessage(subjectError(e)));
        return () => { stale = true; };
    }, [subjectId]);

    const component = components.find(c => c.id === componentId);

    const create = async () => {
        if (!assignmentId || !component || !name.trim() || !date) return showToast('Fill all fields', 'error');
        setBusy(true);
        try {
            await api.post('/teacher/assessments', {
                teacherAssignmentId: assignmentId,
                assessmentComponentId: component.id,
                name,
                maxMarks: component.maxMarks,
                assessmentDate: date,
            });
            showToast('Assessment created', 'success');
            setName('');
            onCreated();
        } catch (e) {
            showToast(subjectError(e), 'error');
        } finally {
            setBusy(false);
        }
    };

    const box = 'rounded border px-3 py-2 text-slate-900';

    return (
        <Card className="mb-5">
            <CardBody className="grid gap-3 sm:grid-cols-3">
                {message && <p className="text-sm text-amber-600 sm:col-span-3">Create assessment: {message}</p>}
                <select className={box} value={assignmentId} onChange={e => setAssignmentId(e.target.value)}>
                    <option value="">Subject / Division</option>
                    {assignments.map(a => <option key={a.id} value={a.id}>{a.subjectName} - {a.divisionName}</option>)}
                </select>
                <select className={box} value={componentId} onChange={e => setComponentId(e.target.value)}>
                    <option value="">Component</option>
                    {components.map(c => <option key={c.id} value={c.id}>{c.name} ({c.maxMarks})</option>)}
                </select>
                <input className={box} placeholder="Name" value={name} onChange={e => setName(e.target.value)} />
                <input className={box} type="date" value={date} onChange={e => setDate(e.target.value)} />
                <Button disabled={busy} onClick={create}>Create</Button>
            </CardBody>
        </Card>
    );
}
