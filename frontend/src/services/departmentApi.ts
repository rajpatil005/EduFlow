import axios from 'axios';
import api from './api';

export interface Department {
    id: string;
    name: string;
    code: string;
    active: boolean;
}

export const departmentApi = {
    list: () => api.get<Department[]>('/departments').then(r => r.data),
    create: (body: { name: string; code: string }) => api.post('/admin/departments', body),
    setActive: (id: string, active: boolean) =>
        api.patch(`/admin/departments/${id}/${active ? 'activate' : 'deactivate'}`),
    remove: (id: string) => api.delete(`/admin/departments/${id}`),
};

export const errorText = (e: unknown) => {
    const status = axios.isAxiosError(e) ? e.response?.status : undefined;
    if (status === 403) return 'Not allowed, or session expired. Login again.';
    if (status === 409) return 'Conflict: duplicate entry or linked records exist.';
    if (status === 400) return 'Invalid input.';
    const message = axios.isAxiosError(e) ? e.response?.data?.message : undefined;
    return status
        ? `Request failed (${status})${message ? `: ${message}` : ''}`
        : 'Request failed. Is the backend running?';
};
