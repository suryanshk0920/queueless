import { useState } from 'react';
import { Navigate, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function AdminLogin() {
    const { token, user, login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Where to go after login (the page they tried to open, or /admin)
    const redirectTo = location.state?.from?.pathname || '/admin';

    // Already logged in: no need to see the form
    if (token) {
        return <Navigate to={user?.role === 'admin' ? redirectTo : '/'} replace />;
    }

    const handleSubmit = async (event) => {
        event.preventDefault();
        setLoading(true);
        setError('');

        try {
            const loggedInUser = await login(email, password);
            navigate(loggedInUser.role === 'admin' ? redirectTo : '/', { replace: true });
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to log in');
            setLoading(false);
        }
    };

    return (
        <div className="card form-card">
            <h2>Login</h2>

            <form onSubmit={handleSubmit}>
                <div className="field">
                    <label htmlFor="email">Email</label>
                    <input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                </div>

                <div className="field">
                    <label htmlFor="password">Password</label>
                    <input
                        id="password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                </div>

                <button type="submit" className="btn btn-block" disabled={loading}>
                    {loading ? 'Logging in...' : 'Log in'}
                </button>
            </form>

            {error && <div className="message message-error">{error}</div>}

            <p className="form-links">
                New user? <Link to="/register">Create an account</Link>
            </p>
        </div>
    );
}

export default AdminLogin;
