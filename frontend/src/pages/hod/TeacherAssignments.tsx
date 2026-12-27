import AdminCrud, { from } from '@/components/common/AdminCrud';
import api from '@/services/api';

const teachers = async () => {
  const { data } = await api.get<{ id: string }[]>('/departments');
  const views = await Promise.allSettled(data.map(d => api.get(`/departments/${d.id}/overview`)));
  return views.flatMap(v => v.status === 'fulfilled'
      ? v.value.data.teachers.map((t: any) => [t.teacherId, t.name] as [string, string])
      : []);
};

export default function TeacherAssignments() {
  return <AdminCrud title="Teacher Assignments" url="/admin/teacher-assignments" editable
                    show={r => `${r.subjectName} · ${r.divisionName} · ${r.academicYearName} · ${r.assignmentType}`}
                    fields={[{ key: 'teacherId', label: 'Teacher', options: teachers },
                      { key: 'subjectId', label: 'Subject', options: from('/admin/subjects') },
                      { key: 'divisionId', label: 'Division', options: from('/admin/divisions', d => `${d.semesterName} - ${d.name}`) },
                      { key: 'academicYearId', label: 'Academic year', options: from('/admin/academic-years') },
                      { key: 'assignmentType', label: 'Type (e.g. THEORY)' }]} />;
}
