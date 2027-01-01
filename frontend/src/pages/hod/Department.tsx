import { useEffect, useState } from 'react';
import { getMyDepartment, type DepartmentOverview } from '@/services/hodDepartment';
import { errorText } from '@/services/departmentApi';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardBody } from '@/components/ui/Card';
import { LoadingState } from '@/components/common/LoadingState';

export default function Department() {
    const [dept, setDept] = useState<DepartmentOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');

    useEffect(() => {
        getMyDepartment()
            .then(d => { setDept(d); setMessage(d ? '' : 'You are not assigned as HOD of any department.'); })
            .catch(e => setMessage(errorText(e)))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div>
            <PageHeader title="My Department" subtitle="Department overview" />
            {loading ? <LoadingState message="Loading department..." /> : (
                <>
                    {message && <p className="text-sm text-slate-500">{message}</p>}
            {dept && (
                <Card>
                    <CardBody className="space-y-1">
                        <p className="text-lg font-semibold">{dept.departmentName} ({dept.departmentCode})</p>
                        <p className="text-sm text-slate-500">HOD: {dept.hod?.name}</p>
                        <p className="text-sm text-slate-500">Teachers: {dept.teachers.length}</p>
                    </CardBody>
                </Card>
            )}
                </>
            )}
        </div>
    );
}
