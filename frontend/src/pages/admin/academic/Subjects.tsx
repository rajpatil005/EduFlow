import AdminCrud, { from } from '@/components/common/AdminCrud';

export default function Subjects() {
  return <AdminCrud title="Subjects" url="/admin/subjects" editable
                    show={r => `${r.name} (${r.code}) · ${r.semesterName}`}
                    fields={[{ key: 'name', label: 'Name' }, { key: 'code', label: 'Code' }, { key: 'credits', label: 'Credits', type: 'number' },
                      { key: 'semesterId', label: 'Semester', options: from('/admin/semesters', s => `${s.programmeName} - ${s.name}`) }]} />;
}
