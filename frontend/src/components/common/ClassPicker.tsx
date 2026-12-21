import { useEffect, useState } from 'react';
import { teacherApi, type TeacherAssessment, type Student } from '@/services/teacherApi';
import { errorText } from '@/services/departmentApi';
import { Select } from '@/components/ui/Select';

export function useClass() {
    const [items, setItems] = useState<TeacherAssessment[]>([]);
    const [id, setId] = useState('');
    const [students, setStudents] = useState<Student[]>([]);
    const [error, setError] = useState('');

    useEffect(() => {
        teacherApi.assessments().then(setItems).catch(e => setError(errorText(e)));
    }, []);

    useEffect(() => {
        setStudents([]);
        if (!id) return;
        let stale = false;
        teacherApi.students(id)
            .then(s => { if (!stale) setStudents(s); })
            .catch(e => setError(errorText(e)));
        return () => { stale = true; };
    }, [id]);

    const picker = (
        <>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Select label="Class (assessment)" value={id} onChange={e => setId(e.target.value)}>
                <option value="">Select</option>
                {items.map(a => <option key={a.id} value={a.id}>{a.name} · {a.assessmentDate}</option>)}
            </Select>
        </>
    );

    return { picker, students, current: items.find(a => a.id === id) };
}
