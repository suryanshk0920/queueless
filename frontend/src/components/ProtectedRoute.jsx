import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function ProtectedRoute() {
    const { token, user } = useAuth();
    const location = useLocation();

    if (!token || user?.role !== 'admin') {
        return <Navigate to="/admin/login" replace state={{ from: location }} />;
    }

    return <Outlet />;
}

export default ProtectedRoute;