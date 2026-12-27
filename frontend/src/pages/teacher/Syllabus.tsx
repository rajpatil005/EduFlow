import { useEffect, useState } from 'react';
import { subjectApi, subjectError, type TeacherSubject, type SyllabusUnit } from '@/services/subjectApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';

export default function Syllabus() {
    const [subjects, setSubjects] = useState<TeacherSubject[]>([]);
    const [subjectId, setSubjectId] = useState('');
    const [units, setUnits] = useState<SyllabusUnit[]>([]);
    const [message, setMessage] = useState('');

    useEffect(() => {
        subjectApi.mine().then(setSubjects).catch(e => setMessage(subjectError(e)));
    }, []);

    useEffect(() => {
        setUnits([]);
        if (!subjectId) return;
        setMessage('Loading...');
        let stale = false;
        subjectApi.syllabus(subjectId)
            .then(d => { if (!stale) { setUnits(d); setMessage(d.length ? '' : 'No syllabus added.'); } })
            .catch(e => { if (!stale) setMessage(subjectError(e)); });
        return () => { stale = true; };
    }, [subjectId]);

    // एकाच subject च्या अनेक divisions असल्या तरी एकदाच दाखव
    const unique = [...new Map(subjects.map(s => [s.id, s])).values()];

    return (
        <div>
            <PageHeader title="Syllabus" subtitle="View subject syllabus" />
            <Card>
                <CardBody className="space-y-4">
                    <Select label="Subject" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
                        <option value="">Select subject</option>
                        {unique.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </Select>
                    {message && <p className="text-sm text-slate-500">{message}</p>}
                    {units.map(u => (
                        <p key={u.unitNumber} className="border-b pb-2">Unit {u.unitNumber}: {u.title}</p>
                    ))}
                </CardBody>
            </Card>
        </div>
    );
}
