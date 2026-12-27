import AdminCrud, { from } from '@/components/common/AdminCrud';

export default function HodStudents() {
  return <AdminCrud title="Students" url="/admin/students"
                    show={r => `${r.rollNo} · ${r.name} · ${r.divisionName}`}
                    fields={[{ key: 'name', label: 'Name' }, { key: 'email', label: 'Email' },
                      { key: 'password', label: 'Password', type: 'password' }, { key: 'enrollmentNo', label: 'Enrollment No' },
                      { key: 'rollNo', label: 'Roll No' },
                      { key: 'divisionId', label: 'Division', options: from('/admin/divisions', d => `${d.programmeName} - ${d.semesterName} - ${d.name}`) }]} />;
}
