import AdminCrud, { from } from '@/components/common/AdminCrud';

export default function Programmes() {
  return <AdminCrud title="Programmes" url="/admin/programmes" editable
                    show={r => `${r.name} (${r.code}) · ${r.departmentName}`}
                    fields={[{ key: 'name', label: 'Name' }, { key: 'code', label: 'Code' },
                      { key: 'departmentId', label: 'Department', options: from('/departments') }]} />;
}
