import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import ServiceCard from '../components/ServiceCard';

function Home() {
    const [services, setServices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const savedTokenId = localStorage.getItem('tokenId');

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

    const activeServices = services.filter((service) => service.isActive);

    return (
    <div>
        <h2 className="page-title">Choose a service</h2>
        <p className="page-subtitle">Join a queue without standing in line.</p>

        {savedTokenId && (
            <div className="message message-info">
                <Link to={`/token/${savedTokenId}`}>View my last token</Link>
            </div>
        )}

        {loading && <p className="muted">Loading services...</p>}
        {error && <div className="message message-error">{error}</div>}

        {!loading && !error && activeServices.length === 0 && (
            <p className="muted">No services available</p>
        )}

        <div className="grid">
            {activeServices.map((service) => (
                <ServiceCard
                    key={service._id}
                    id={service._id}
                    name={service.name}
                    description={service.description}
                    waitingCount={service.waitingCount}
                />
            ))}
        </div>
    </div>
);
}

export default Home;