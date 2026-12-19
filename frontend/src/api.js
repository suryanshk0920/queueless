import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
});

// Attach the token to every request, if we have one
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('adminToken');

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

// If the server rejects our token, log out and go to the login page
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const sentToken = error.config?.headers?.Authorization;

        if (
            error.response?.status === 401 &&
            sentToken &&
            window.location.pathname !== '/admin/login'
        ) {
            localStorage.removeItem('adminToken');
            localStorage.removeItem('adminUser');
            window.location.assign('/admin/login');
        }

        return Promise.reject(error);
    }
);

export default api;