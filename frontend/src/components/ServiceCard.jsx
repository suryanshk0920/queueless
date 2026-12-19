import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

function ServiceCard({ id, name, description, waitingCount }) {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleJoin = async () => {
        setLoading(true);
        setError('');

        try {
            const response = await api.post('/queue/join', {
                serviceId: id,
                existingTokenId: localStorage.getItem('tokenId') || undefined
            });
            const tokenId = response.data.data._id;

            localStorage.setItem('tokenId', tokenId);
            navigate(`/token/${tokenId}`);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to join queue');
            setLoading(false);
        }
    };

   return (
    <div className="card">
        <h3>{name}</h3>
        <p className="card-description">{description}</p>

        <p className="muted waiting-count">
            {waitingCount > 0 ? `${waitingCount} waiting` : 'No one waiting'}
        </p>

        <button
            className="btn btn-block"
            onClick={handleJoin}
            disabled={loading}
        >
            {loading ? 'Joining...' : 'Join Queue'}
        </button>

        {error && <div className="message message-error">{error}</div>}
    </div>
);
}

export default ServiceCard;