import AdminCrud from '@/components/common/AdminCrud';

export default function AcademicYears() {
  return <AdminCrud title="Academic Years" url="/admin/academic-years" activatable
                    show={r => `${r.name}${r.isActive ? ' (Active)' : ''}`}
                    fields={[{ key: 'startYear', label: 'Start year', type: 'number' }, { key: 'endYear', label: 'End year', type: 'number' }]} />;
}
