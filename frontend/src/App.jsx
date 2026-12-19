import { Routes, Route, Link, useNavigate } from 'react-router-dom';
import Home from './pages/Home';
import TokenPage from './pages/TokenPage';
import AdminLogin from './pages/AdminLogin';
import AdminHome from './pages/AdminHome';
import AdminQueue from './pages/AdminQueue';
import Register from './pages/Register';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';

function App() {
    const { token, user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    return (
        <>
            <header className="navbar">
                <div className="navbar-inner">
                    <Link to="/" className="brand">QueueLess</Link>

                    <nav className="nav-links">
                        <Link to="/">Home</Link>
                        {user?.role !== 'customer' && (
                            <Link to="/admin">Admin</Link>
                        )}

                        {token && (
                            <>
                                <span className="nav-user">
                                    Logged in as {user?.name}
                                </span>
                                <button
                                    className="btn btn-secondary"
                                    onClick={handleLogout}
                                >
                                    Logout
                                </button>
                            </>
                        )}
                    </nav>
                </div>
            </header>

            <main className="container">
                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/token/:tokenId" element={<TokenPage />} />
                    <Route path="/admin/login" element={<AdminLogin />} />
                    <Route path="/register" element={<Register />} />

                    <Route element={<ProtectedRoute />}>
                        <Route path="/admin" element={<AdminHome />} />
                        <Route path="/admin/:serviceId" element={<AdminQueue />} />
                    </Route>
                </Routes>
            </main>
        </>
    );
}

export default App;