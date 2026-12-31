import api from './api';

export interface User {
    id: string;
    name: string;
    email: string;
    role: 'ADMIN' | 'HOD' | 'TEACHER' | 'STUDENT';
    active: boolean;
}

export const userAdminApi = {
    // backend paginated response देतो: data.content
    list: () => api.get<{ content: User[] }>('/users?size=200').then(r => {
        if (!Array.isArray(r.data?.content)) throw new Error('Unexpected /users response');
        return r.data.content;
    }),
    createTeacher: (body: { name: string; email: string; password: string; employeeId: string; departmentId: string }) =>
        api.post('/admin/teachers', body),
    update: (id: string, body: { name: string; email: string }) => api.put(`/users/${id}`, body),
    deactivate: (id: string) => api.patch<User>(`/users/${id}/deactivate`),
    activate: (id: string) => api.patch<User>(`/users/${id}/activate`),
    remove: (id: string) => api.delete(`/users/${id}`),
};
