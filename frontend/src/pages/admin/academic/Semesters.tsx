import AdminCrud, { from } from '@/components/common/AdminCrud';

export default function Semesters() {
  return <AdminCrud title="Semesters" url="/admin/semesters" editable
                    show={r => `${r.name} · ${r.programmeName}`}
                    fields={[{ key: 'name', label: 'Name' }, { key: 'number', label: 'Number', type: 'number' },
                      { key: 'programmeId', label: 'Programme', options: from('/admin/programmes') }]} />;
}
