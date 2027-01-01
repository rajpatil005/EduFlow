import { useEffect, useState } from 'react';
import api from '@/services/api';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { LoadingState } from '@/components/common/LoadingState';

interface Subject { id: string; name: string; code: string }
interface Student { id: string; name: string; rollNo: string }
interface Record { studentId: string; status: string }

export default function Attendance() {
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [records, setRecords] = useState<Record[]>([]);
    const [subjectId, setSubjectId] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        Promise.all([api.get<Subject[]>('/admin/subjects'), api.get<Student[]>('/admin/students')])
            .then(([s, st]) => { setSubjects(s.data); setStudents(st.data); })
            .catch(e => setMessage(errorText(e)));
    }, []);

    useEffect(() => {
        setRecords([]);
        setMessage('');
        if (!subjectId) return;
        setLoading(true);
        let stale = false;
        api.get<Record[]>(`/attendance-records/subject/${subjectId}`)
            .then(r => { if (!stale) { setRecords(r.data); setMessage(r.data.length ? '' : 'No attendance marked yet.'); } })
            .catch(e => { if (!stale) setMessage(errorText(e)); })
            .finally(() => { if (!stale) setLoading(false); });
        return () => { stale = true; };
    }, [subjectId]);

    const rows = students
        .map(s => {
            const mine = records.filter(r => r.studentId === s.id);
            const present = mine.filter(r => r.status === 'PRESENT' || r.status === 'LATE').length;
            return { ...s, total: mine.length, present };
        })
        .filter(s => s.total > 0);

    return (
        <div>
            <PageHeader title="Attendance" subtitle="Attendance summary by subject" />
            <Card>
                <CardBody className="space-y-3">
                    <select className="rounded border px-3 py-2 text-slate-900" value={subjectId} onChange={e => setSubjectId(e.target.value)}>
                        <option value="">Select subject</option>
                        {subjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                    </select>
                    {loading ? <LoadingState message="Loading attendance..." /> : (
                        <>
                            {message && <p className="text-sm text-slate-500">{message}</p>}
                            {rows.map(s => (
                                <p key={s.id} className="flex justify-between border-b pb-2">
                                    <span>{s.rollNo} {s.name}</span>
                                    <span>{s.present}/{s.total} ({Math.round((s.present / s.total) * 100)}%)</span>
                                </p>
                            ))}
                        </>
                    )}
                </CardBody>
            </Card>
        </div>
    );
}
