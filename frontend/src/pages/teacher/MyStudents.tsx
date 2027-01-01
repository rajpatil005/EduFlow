import { useEffect, useState } from 'react';
import api from '@/services/api';
import { subjectApi, subjectError, type TeacherSubject } from '@/services/subjectApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { LoadingState } from '@/components/common/LoadingState';

interface Student { id: string; name: string; email: string; enrollmentNo: string; rollNo: string }

export default function MyStudents() {
    const [classes, setClasses] = useState<TeacherSubject[]>([]);
    const [divisionId, setDivisionId] = useState('');
    const [students, setStudents] = useState<Student[]>([]);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        subjectApi.mine().then(setClasses).catch(e => setMessage(subjectError(e)));
    }, []);

    useEffect(() => {
        setStudents([]);
        setMessage('');
        if (!divisionId) return;
        setLoading(true);
        let stale = false;
        api.get<Student[]>(`/teacher/students?divisionId=${divisionId}`)
            .then(r => { if (!stale) { setStudents(r.data); setMessage(r.data.length ? '' : 'No students in this division.'); } })
            .catch(e => { if (!stale) setMessage(subjectError(e)); })
            .finally(() => { if (!stale) setLoading(false); });
        return () => { stale = true; };
    }, [divisionId]);

    // एकाच division चे अनेक subjects असले तरी division एकदाच
    const divisions = [...new Map(classes.map(c => [c.divisionId, c])).values()];

    return (
        <div>
            <PageHeader title="My Students" subtitle="Students of your divisions" />
            <Card>
                <CardBody className="space-y-3">
                    <select className="rounded border px-3 py-2 text-slate-900" value={divisionId} onChange={e => setDivisionId(e.target.value)}>
                        <option value="">Select division</option>
                        {divisions.map(c => <option key={c.divisionId} value={c.divisionId}>{c.semesterName} - {c.divisionName}</option>)}
                    </select>
                    {loading ? <LoadingState message="Loading students..." /> : (
                        <>
                            {message && <p className="text-sm text-slate-500">{message}</p>}
                            {students.map(s => (
                                <p key={s.id} className="border-b pb-2">{s.rollNo} · {s.name} · {s.enrollmentNo}</p>
                            ))}
                        </>
                    )}
                </CardBody>
            </Card>
        </div>
    );
}
