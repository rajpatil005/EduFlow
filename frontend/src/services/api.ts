import axios from 'axios';

const env = (import.meta as any).env || {};

const api = axios.create({
    baseURL: env.VITE_API_BASE_URL || 'http://localhost:8080/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

const isExpired = () => {
    try {
        const part = localStorage.getItem('token')!.split('.')[1];
        const { exp } = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
        return exp * 1000 < Date.now();
    } catch {
        return true;
    }
};

api.interceptors.response.use(
    (res) => res,
    (err) => {
        const status = err.response?.status;
        if (status === 401 || (status === 403 && isExpired())) {
            localStorage.removeItem('token');
            localStorage.removeItem('eduflow_user');
            window.location.href = '/login';
        }
        return Promise.reject(err);
    }
);

export { api };
export default api;