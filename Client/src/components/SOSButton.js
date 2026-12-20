import { useState } from 'react';
import api from '../api';

export default function SOSButton({ rideId }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent]       = useState(false);
  const [error, setError]     = useState('');

  const handleSOS = async () => {
    if (!window.confirm('🚨 Send SOS alert to your emergency contacts and safety officer?')) return;
    setSending(true); setError('');

    // Try to get current GPS location
    let location = 'Location not shared';
    try {
      const pos = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 })
      );
      location = `https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`;
    } catch {}

    try {
      const { data } = await api.post('/sos/alert', { rideId, location });
      setSent(true);
      alert(`✅ SOS sent to ${data.recipients.length} contact(s)! Help is on the way.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send SOS. Add emergency contacts first.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="my-3">
      {error && <div className="alert alert-danger py-2 small mb-2">{error}</div>}
      <button
        className="btn btn-danger btn-lg w-100 fw-bold"
        style={{
          background: sent ? '#28a745' : 'linear-gradient(135deg,#c0392b,#e74c3c)',
          border: 'none',
          fontSize: '1.1rem',
          letterSpacing: 1,
          boxShadow: '0 4px 15px rgba(192,57,43,0.4)',
          animation: sent ? 'none' : 'sosPulse 1.5s infinite',
        }}
        onClick={handleSOS}
        disabled={sending || sent}
      >
        {sending ? '⏳ Sending Alert...' : sent ? '✅ SOS Sent — Help is Coming' : '🚨 SOS — Send Emergency Alert'}
      </button>
      <small className="text-muted d-block text-center mt-1">
        Alerts your family contacts & nearest safety officer
      </small>
      <style>{`
        @keyframes sosPulse {
          0%,100% { box-shadow: 0 4px 15px rgba(192,57,43,0.4); }
          50%      { box-shadow: 0 4px 30px rgba(192,57,43,0.9); }
        }
      `}</style>
    </div>
  );
}
