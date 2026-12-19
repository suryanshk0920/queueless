import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api';

const POLL_INTERVAL = 5000;

function TokenPage() {
    const { tokenId } = useParams();

    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [connectionLost, setConnectionLost] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [cancelError, setCancelError] = useState('');

    useEffect(() => {
        let intervalId;

        const fetchToken = async () => {
            try {
                const response = await api.get(`/queue/token/${tokenId}`);
                const data = response.data.data;

                setToken(data);
                setError('');
                setConnectionLost(false);

                // Nothing more can change once the token is finished
                if (data.status === 'completed' || data.status === 'cancelled') {
                    clearInterval(intervalId);
                }
            } catch (err) {
                if (err.response) {
                    // Backend answered with an error: retrying will not help
                    setError(err.response.data?.message || 'Failed to load token');
                    clearInterval(intervalId);
                } else {
                    // No answer: probably temporary, keep trying
                    setConnectionLost(true);
                }
            } finally {
                setLoading(false);
            }
        };

        fetchToken();
        intervalId = setInterval(fetchToken, POLL_INTERVAL);

        // Cleanup: stop polling when leaving the page
        return () => clearInterval(intervalId);
    }, [tokenId]);

    const handleCancel = async () => {
        if (!window.confirm('Cancel your token?')) return;

        setCancelling(true);
        setCancelError('');

        try {
            const response = await api.patch(`/queue/${tokenId}/cancel`);

            // Update only the status; keep the rest of the token data
            setToken((previous) => ({
                ...previous,
                status: response.data.data.status
            }));
        } catch (err) {
            setCancelError(
                err.response?.data?.message || 'Failed to cancel token'
            );
        } finally {
            setCancelling(false);
        }
    };

        if (loading) return <p className="muted">Loading your token...</p>;
    if (error) return <div className="message message-error">{error}</div>;

    return (
        <div className="card token-card">
            <p className="muted">Your token</p>
            {token.serviceName && (
                <p className="token-service">{token.serviceName}</p>
            )}
            <div className="token-number">#{token.tokenNumber}</div>
            <span className={`badge badge-${token.status}`}>{token.status}</span>

            {token.status === 'waiting' && token.peopleAhead === 0 && (
                <p className="ahead">You're next in line. Please stay near the counter.</p>
            )}

            {token.status === 'waiting' && token.peopleAhead > 0 && (
                <p className="ahead">
                    People ahead of you: <strong>{token.peopleAhead}</strong>
                </p>
            )}

            {token.status === 'called' && (
                <div className="called-banner">
                    It's your turn! Please go to the counter.
                </div>
            )}

            {token.status === 'completed' && (
                <p className="ahead">Your token is completed.</p>
            )}

            {token.status === 'cancelled' && (
                <p className="ahead">This token was cancelled.</p>
            )}

            {token.status === 'waiting' && (
                <button
                    className="btn btn-danger"
                    onClick={handleCancel}
                    disabled={cancelling}
                >
                    {cancelling ? 'Cancelling...' : 'Cancel Token'}
                </button>
            )}

            {cancelError && (
                <div className="message message-error">{cancelError}</div>
            )}

            {connectionLost && (
                <div className="message message-info">
                    Connection lost. Retrying...
                </div>
            )}

            <p>
                <Link to="/">Back to services</Link>
            </p>
        </div>
    );
}

export default TokenPage;