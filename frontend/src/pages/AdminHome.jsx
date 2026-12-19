import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

function AdminHome() {
    const [services, setServices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState('');

    useEffect(() => {
        const fetchServices = async () => {
            try {
                const response = await api.get('/services');
                setServices(response.data.data);
            } catch (err) {
                setError('Failed to load services');
            } finally {
                setLoading(false);
            }
        };

        fetchServices();
    }, []);

    const handleCreate = async (event) => {
        event.preventDefault();
        setCreating(true);
        setCreateError('');

        try {
            const response = await api.post('/services', {
                name: name.trim(),
                description: description.trim()
            });

            // Add the new service to the list and clear the form
            setServices((previous) => [...previous, response.data.data]);
            setName('');
            setDescription('');
        } catch (err) {
            setCreateError(
                err.response?.data?.message || 'Failed to create service'
            );
        } finally {
            setCreating(false);
        }
    };

    if (loading) return <p className="muted">Loading services...</p>;
    if (error) return <div className="message message-error">{error}</div>;

    return (
        <div>
            <h2 className="page-title">Admin dashboard</h2>
            <p className="page-subtitle">Choose a service to manage its queue.</p>

            {services.length === 0 && <p className="muted">No services found</p>}

            <div className="grid">
                {services.map((service) => (
                    <Link
                        key={service._id}
                        to={`/admin/${service._id}`}
                        className="card service-link"
                    >
                        {service.name}
                        {!service.isActive && (
                            <span className="muted"> (inactive)</span>
                        )}
                    </Link>
                ))}
            </div>

            <div className="card create-card">
                <h3>Add a new service</h3>

                <form onSubmit={handleCreate}>
                    <div className="field">
                        <label htmlFor="service-name">Name</label>
                        <input
                            id="service-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Exam Cell"
                            required
                        />
                    </div>

                    <div className="field">
                        <label htmlFor="service-description">Description</label>
                        <input
                            id="service-description"
                            type="text"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="e.g. Exam related queries"
                            required
                        />
                    </div>

                    <button type="submit" className="btn" disabled={creating}>
                        {creating ? 'Adding...' : 'Add service'}
                    </button>
                </form>

                {createError && (
                    <div className="message message-error">{createError}</div>
                )}
            </div>
        </div>
    );
}

export default AdminHome;