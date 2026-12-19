import { createContext, useContext, useState } from 'react';
import api from '../api';

const AuthContext = createContext(null);

const loadUser = () => {
    try {
        return JSON.parse(localStorage.getItem('adminUser'));
    } catch {
        return null;
    }
};

export function AuthProvider({ children }) {
    const [token, setToken] = useState(localStorage.getItem('adminToken'));
    const [user, setUser] = useState(loadUser());

    const saveSession = (data) => {
        localStorage.setItem('adminToken', data.token);
        localStorage.setItem('adminUser', JSON.stringify(data.user));

        setToken(data.token);
        setUser(data.user);
    };

    const login = async (email, password) => {
        const response = await api.post('/auth/login', { email, password });
        const data = response.data.data;

        saveSession(data);
        return data.user;
    };

    const register = async (name, email, password) => {
        const response = await api.post('/auth/register', { name, email, password });
        const data = response.data.data;

        saveSession(data);
        return data.user;
    };

    const logout = () => {
        localStorage.removeItem('adminToken');
        localStorage.removeItem('adminUser');

        setToken(null);
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ token, user, login, register, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
