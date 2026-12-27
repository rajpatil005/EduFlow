import AdminCrud, { from } from '@/components/common/AdminCrud';

export default function Divisions() {
  return <AdminCrud title="Divisions" url="/admin/divisions" editable
                    show={r => `${r.name} · ${r.programmeName} · ${r.semesterName}`}
                    fields={[{ key: 'name', label: 'Name' }, { key: 'semesterId', label: 'Semester', options: from('/admin/semesters', s => `${s.programmeName} - ${s.name}`) }]} />;
}
