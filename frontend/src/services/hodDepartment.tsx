import api from './api';

export interface  Staff { teacherId: string; name: string; email: string; employeeId: string; isActive: boolean }
export interface DepartmentOverview {
    departmentId: string;
    departmentName: string;
    departmentCode: string;
    hod: Staff | null;
    teachers: Staff[];
}

export async function getMyDepartment(): Promise<DepartmentOverview | null> {
    const { data } = await api.get<{ id: string }[]>('/departments');
    const views = await Promise.allSettled(data.map(d => api.get<DepartmentOverview>(`/departments/${d.id}/overview`)));
    const mine = views.find(v => v.status === 'fulfilled');
    return mine && mine.status === 'fulfilled' ? mine.value.data : null;
}
