import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api';

const POLL_INTERVAL = 5000;

function AdminQueue() {
    const { serviceId } = useParams();

    const [queue, setQueue] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [connectionLost, setConnectionLost] = useState(false);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState('');

    const fetchQueue = useCallback(async () => {
        try {
            const response = await api.get(`/admin/queue/${serviceId}`);
            setQueue(response.data.data);
            setError('');
            setConnectionLost(false);
        } catch (err) {
            if (err.response) {
                setError(err.response.data?.message || 'Failed to load queue');
            } else {
                setConnectionLost(true);
            }
        } finally {
            setLoading(false);
        }
    }, [serviceId]);

    useEffect(() => {
        fetchQueue();
        const intervalId = setInterval(fetchQueue, POLL_INTERVAL);

        return () => clearInterval(intervalId);
    }, [fetchQueue]);

    const handleCallNext = async () => {
        setBusy(true);
        setActionError('');

        try {
            await api.patch(`/admin/queue/${serviceId}/next`);
            await fetchQueue();
        } catch (err) {
            setActionError(err.response?.data?.message || 'Failed to call next');
        } finally {
            setBusy(false);
        }
    };

    const handleComplete = async () => {
        setBusy(true);
        setActionError('');

        try {
            await api.patch(
                `/admin/token/${queue.currentlyServing._id}/complete`
            );
            await fetchQueue();
        } catch (err) {
            setActionError(err.response?.data?.message || 'Failed to complete token');
        } finally {
            setBusy(false);
        }
    };

        if (loading) return <p className="muted">Loading queue...</p>;
    if (error) return <div className="message message-error">{error}</div>;

    const { service, currentlyServing, counts, tokens } = queue;

    const nextWaiting = tokens.find((token) => token.status === 'waiting');

    return (
        <div>
            <p>
                <Link to="/admin">← Back to services</Link>
            </p>

            <h2 className="page-title">{service.name}</h2>

            <div className="card serving">
                <p className="muted">Now serving</p>

                {currentlyServing ? (
                    <div className="serving-number">
                        #{currentlyServing.tokenNumber}
                    </div>
                ) : (
                    <p>Nobody is being served</p>
                )}

                {nextWaiting && (
                    <p className="muted">Next up: #{nextWaiting.tokenNumber}</p>
                )}

                <div className="actions">
                    <button
                        className="btn"
                        onClick={handleCallNext}
                        disabled={
                            busy || counts.waiting === 0 || currentlyServing !== null
                        }
                    >
                        Call Next ({counts.waiting} waiting)
                    </button>

                    <button
                        className="btn btn-success"
                        onClick={handleComplete}
                        disabled={busy || currentlyServing === null}
                    >
                        Complete Current
                    </button>
                </div>

                {actionError && (
                    <div className="message message-error">{actionError}</div>
                )}

                {connectionLost && (
                    <div className="message message-info">
                        Connection lost. Retrying...
                    </div>
                )}
            </div>

            <div className="stats">
                {Object.entries(counts).map(([status, count]) => (
                    <div className="stat" key={status}>
                        <div className="stat-value">{count}</div>
                        <div className="stat-label">{status}</div>
                    </div>
                ))}
            </div>

            <div className="card">
                <h3>Today's tokens</h3>

                {tokens.length === 0 && <p className="muted">No tokens yet</p>}

                <ul className="token-list">
                    {tokens.map((token) => (
                        <li key={token._id}>
                            <span>#{token.tokenNumber}</span>
                            <span className={`badge badge-${token.status}`}>
                                {token.status}
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

export default AdminQueue;