import { useEffect, useState } from 'react';
import api from '@/services/api';
import { subjectApi, subjectError, type TeacherSubject } from '@/services/subjectApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

interface Component { id: string; name: string; code: string; maxMarks: number; weightage?: number }
const empty = { code: '', name: '', maxMarks: '', weightage: '', displayOrder: '' };

export default function Components() {
    const { showToast } = useToast();
    const [subjects, setSubjects] = useState<TeacherSubject[]>([]);
    const [subjectId, setSubjectId] = useState('');
    const [items, setItems] = useState<Component[]>([]);
    const [form, setForm] = useState(empty);
    const [message, setMessage] = useState('');
    const [version, setVersion] = useState(0);

    useEffect(() => {
        subjectApi.mine().then(setSubjects).catch(e => setMessage(subjectError(e)));
    }, []);

    useEffect(() => {
        setItems([]);
        if (!subjectId) return;
        let stale = false;
        api.get<Component[]>(`/teacher/assessment-components?subjectId=${subjectId}`)
            .then(r => { if (!stale) setItems(r.data); })
            .catch(e => showToast(subjectError(e), 'error'));
        return () => { stale = true; };
    }, [subjectId, version]);

    const unique = [...new Map(subjects.map(s => [s.id, s])).values()];
    const total = items.reduce((sum, c) => sum + (c.weightage ?? 0), 0);

    const create = async () => {
        if (!subjectId || Object.values(form).some(v => !v.trim())) return showToast('Fill all fields', 'error');
        if (total + Number(form.weightage) > 100) return showToast(`Total weightage cannot exceed 100 (now ${total})`, 'error');
        try {
            await api.post('/teacher/assessment-components', {
                subjectId, code: form.code, name: form.name,
                maxMarks: Number(form.maxMarks), weightage: Number(form.weightage), displayOrder: Number(form.displayOrder),
            });
            showToast('Component added', 'success');
            setForm(empty);
            setVersion(v => v + 1);
        } catch (e) {
            showToast(subjectError(e), 'error');
        }
    };

    const box = 'rounded border px-3 py-2 text-slate-900';
    const field = (key: keyof typeof empty, placeholder: string, type = 'text') => (
        <input className={box} type={type} placeholder={placeholder} value={form[key]}
               onChange={e => setForm({ ...form, [key]: e.target.value })} />
    );

    return (
        <div>
            <PageHeader title="Weightage / Components" subtitle="Set up assessments for your subjects" />
            {message && <p className="mb-3 text-sm text-amber-600">{message}</p>}
            <Card className="mb-5">
                <CardBody className="grid gap-3 sm:grid-cols-3">
                    <select className={box} value={subjectId} onChange={e => setSubjectId(e.target.value)}>
                        <option value="">Select subject</option>
                        {unique.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    {field('code', 'Code (e.g. INT1)')}
                    {field('name', 'Name')}
                    {field('maxMarks', 'Max marks', 'number')}
                    {field('weightage', 'Weightage %', 'number')}
                    {field('displayOrder', 'Order (1, 2...)', 'number')}
                    <Button onClick={create}>Add Component</Button>
                </CardBody>
            </Card>
            {subjectId && (
                <Card>
                    <CardBody className="space-y-2">
                        <p className="text-sm text-slate-500">Total weightage: {total}/100</p>
                        {items.length === 0 && <p className="text-sm text-slate-500">No components yet.</p>}
                        {items.map(c => (
                            <p key={c.id} className="border-b pb-2">{c.name} ({c.code}) · max {c.maxMarks} · {c.weightage}%</p>
                        ))}
                    </CardBody>
                </Card>
            )}
        </div>
    );
}
