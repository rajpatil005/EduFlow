import api from './api';

export interface Assessment {
    id: string;
    subjectId: string;
    divisionId: string;
    name: string;
    assessmentDate: string;
    status: 'DRAFT' | 'SUBMITTED' | 'RETURNED' | 'APPROVED';
    submittedAt: string | null;
    reviewedAt: string | null;
    reviewRemark: string | null;
}

interface MarksRow {
    studentId: string;
    marksObtained: number | null;
}

export async function getTeacherDashboard() {
    const { data: assessments } = await api.get<Assessment[]>('/teacher/assessments');
    if (!Array.isArray(assessments)) throw new Error('Unexpected response');

    const rosters = await Promise.all(
        assessments.map(a =>
            api.get<MarksRow[]>(`/teacher/assessments/${a.id}/students`).then(r => r.data))
    );

    const students = new Set<string>();
    let pendingMarks = 0;
    let completedMarks = 0;

    rosters.forEach((rows, i) => {
        const editable = ['DRAFT', 'RETURNED'].includes(assessments[i].status);
        rows.forEach(row => {
            students.add(row.studentId);
            if (row.marksObtained !== null) completedMarks++;
            else if (editable) pendingMarks++;
        });
    });

    const when = (a: Assessment) => a.reviewedAt ?? a.submittedAt ?? a.assessmentDate;
    const recent = [...assessments]
        .sort((a, b) => when(b).localeCompare(when(a)))
        .slice(0, 5)
        .map(a => ({ ...a, when: when(a) }));

    const classes = await api.get<{ id: string; divisionId: string }[]>('/teacher/subjects').then(r => r.data).catch(() => null);
    let subjectCount = new Set(assessments.map(a => a.subjectId)).size;
    let studentCount = students.size;
    if (classes) {
        subjectCount = new Set(classes.map(c => c.id)).size;
        const divisions = [...new Set(classes.map(c => c.divisionId))];
        const lists = await Promise.all(divisions.map(d =>
            api.get<{ id: string }[]>(`/teacher/students?divisionId=${d}`).then(r => r.data).catch(() => [])));
        studentCount = new Set(lists.flat().map(x => x.id)).size;
    }

    return {
        stats: { subjects: subjectCount, students: studentCount, pendingMarks, completedMarks },
        recent,
    };
}
