import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../api';
import SOSButton from '../components/SOSButton';

// Fix leaflet default marker
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const driverIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
});

function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo(position, map.getZoom(), { duration: 1.5 });
  }, [position, map]);
  return null;
}

const STATUS_STEPS  = ['pending', 'accepted', 'in-progress', 'completed'];
const STATUS_LABELS = {
  pending:      { label: '🔍 Finding Driver...',     bg: '#fff8e1', msg: 'Looking for a nearby driver. Please wait.' },
  accepted:     { label: '✅ Driver Assigned',        bg: '#e3f2fd', msg: 'Your driver is on the way to pick you up!' },
  'in-progress':{ label: '🚗 Ride in Progress',      bg: '#e8f5e9', msg: 'You are on your way. Sit back and relax!' },
  completed:    { label: '🎉 Ride Completed',         bg: '#d4edda', msg: 'You have reached your destination. Thank you!' },
  cancelled:    { label: '❌ Ride Cancelled',         bg: '#f8d7da', msg: 'This ride has been cancelled.' },
};

export default function RideTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ride, setRide]           = useState(null);
  const [profile, setProfile]     = useState(null);
  const [loading, setLoading]     = useState(true);
  const [prevStatus, setPrevStatus] = useState(null); // eslint-disable-line no-unused-vars
  // Rating state
  const [showRating, setShowRating]   = useState(false);
  const [hoverStar, setHoverStar]     = useState(0);
  const [selectedStar, setSelectedStar] = useState(0);
  const [ratingNote, setRatingNote]   = useState('');
  const [ratingDone, setRatingDone]   = useState(false);
  const [ratingLoading, setRatingLoading] = useState(false);

  useEffect(() => {
    api.get('/auth/profile').then(({ data }) => setProfile(data)).catch(() => {});
  }, []);

  useEffect(() => {
    fetchRide();
    const interval = setInterval(fetchRide, 3000);
    return () => clearInterval(interval);
  }, [id]);

  const fetchRide = async () => {
    try {
      const { data } = await api.get(`/rides/${id}`);
      setRide(prev => {
        if (prev && prev.status !== data.status) setPrevStatus(prev.status);
        // Auto-show rating modal when ride just completed and not yet rated
        if (data.status === 'completed' && data.rating === null && !ratingDone) {
          setShowRating(true);
        }
        return data;
      });
    } catch {}
    setLoading(false);
  };

  const handleCancel = async () => {
    if (!window.confirm('Cancel this ride?')) return;
    await api.put(`/rides/${id}/cancel`);
    fetchRide();
  };

  const handleSubmitRating = async () => {
    if (!selectedStar) return;
    setRatingLoading(true);
    try {
      await api.post(`/rides/${id}/rate`, { rating: selectedStar, ratingNote });
      setRatingDone(true);
      setShowRating(false);
      fetchRide();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit rating');
    } finally {
      setRatingLoading(false);
    }
  };

  if (loading) return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center">
      <div className="spinner-border text-warning" style={{ width: 60, height: 60 }} />
    </div>
  );

  if (!ride) return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center">
      <h4>Ride not found</h4>
    </div>
  );

  const stepIndex  = STATUS_STEPS.indexOf(ride.status);
  const statusInfo = STATUS_LABELS[ride.status] || STATUS_LABELS.pending;

  return (
    <div className="min-vh-100 py-4" style={{ background: '#f0f2f5' }}>
      <div className="container" style={{ maxWidth: 720 }}>
        <h2 className="fw-bold mb-4">🚕 Ride Tracking</h2>

        {/* Status Banner */}
        <div className="card border-0 shadow-sm mb-4 p-4 text-center"
          style={{ background: statusInfo.bg }}>
          <h4 className="fw-bold mb-1">{statusInfo.label}</h4>
          <p className="text-muted mb-0">{statusInfo.msg}</p>
          {ride.status === 'pending' && (
            <div className="mt-3">
              <div className="spinner-border spinner-border-sm text-warning me-2" />
              <small className="text-muted">Auto-refreshing every 3 seconds...</small>
            </div>
          )}
        </div>

        {/* Progress Bar */}
        {ride.status !== 'cancelled' && (
          <div className="card border-0 shadow-sm mb-4 p-4">
            <div className="d-flex justify-content-between align-items-center">
              {STATUS_STEPS.map((step, i) => (
                <div key={step} className="d-flex align-items-center flex-grow-1">
                  <div className="d-flex flex-column align-items-center">
                    <div className="rounded-circle d-flex align-items-center justify-content-center fw-bold"
                      style={{
                        width: 38, height: 38,
                        background: i <= stepIndex ? '#f5a623' : '#dee2e6',
                        color: i <= stepIndex ? '#fff' : '#999',
                        fontSize: '0.85rem',
                        transition: 'background 0.5s',
                      }}>
                      {i < stepIndex ? '✓' : i + 1}
                    </div>
                    <small className="mt-1 text-center text-capitalize"
                      style={{ fontSize: '0.68rem', maxWidth: 64, color: i <= stepIndex ? '#f5a623' : '#999' }}>
                      {step.replace('-', ' ')}
                    </small>
                  </div>
                  {i < STATUS_STEPS.length - 1 && (
                    <div className="flex-grow-1 mx-1"
                      style={{ height: 4, borderRadius: 2, background: i < stepIndex ? '#f5a623' : '#dee2e6', transition: 'background 0.5s' }} />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="row g-4">
          {/* Trip Details */}
          <div className="col-md-6">
            <div className="card border-0 shadow-sm p-4 h-100">
              <h6 className="fw-bold mb-3">📋 Trip Details</h6>
              <div className="d-flex flex-column gap-2">
                <div className="p-2 rounded" style={{ background: '#e8f5e9' }}>
                  <small className="text-muted d-block">📍 Pickup</small>
                  <span className="fw-semibold">{ride.pickup}</span>
                </div>
                <div className="p-2 rounded" style={{ background: '#fce4ec' }}>
                  <small className="text-muted d-block">🏁 Drop-off</small>
                  <span className="fw-semibold">{ride.dropoff}</span>
                </div>
                <div className="row g-2 mt-1">
                  <div className="col-4 text-center p-2 rounded" style={{ background: '#f8f9fa' }}>
                    <small className="text-muted d-block">Cab</small>
                    <span className="fw-semibold text-capitalize">{ride.cabType}</span>
                  </div>
                  <div className="col-4 text-center p-2 rounded" style={{ background: '#f8f9fa' }}>
                    <small className="text-muted d-block">Distance</small>
                    <span className="fw-semibold">{ride.distance} km</span>
                  </div>
                  <div className="col-4 text-center p-2 rounded" style={{ background: '#fff8e1' }}>
                    <small className="text-muted d-block">Fare</small>
                    <span className="fw-bold" style={{ color: '#f5a623' }}>₹{ride.fare}</span>
                  </div>
                </div>
                <div className="text-center p-2 rounded mt-2" style={{ background: '#e3f2fd' }}>
                  <small className="text-muted d-block">👥 Passengers</small>
                  <span className="fw-bold" style={{ color: '#1976d2', fontSize: '1.1rem' }}>
                    {ride.passengers || 1} {(ride.passengers || 1) === 1 ? 'Passenger' : 'Passengers'}
                  </span>
                </div>

                {/* Passenger Contact */}
                {profile && (
                  <div className="p-2 rounded mt-1" style={{ background: '#f3e5f5' }}>
                    <small className="text-muted d-block mb-1">👤 Your Contact Info (shared with driver)</small>
                    <div className="fw-semibold">{profile.name}</div>
                    <div className="text-muted small">
                      📱 {profile.phone ? `+91 ${profile.phone}` : <span className="text-danger">No mobile saved</span>}
                    </div>
                    <div className="text-muted small">📧 {profile.email}</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Driver Info */}
          <div className="col-md-6">
            <div className="card border-0 shadow-sm p-4 h-100">
              <h6 className="fw-bold mb-3">🚗 Driver Info</h6>
              {ride.driver ? (
                <div>
                  <div className="d-flex align-items-center gap-3 mb-3">
                    <div className="rounded-circle bg-warning d-flex align-items-center justify-content-center fw-bold text-white"
                      style={{ width: 52, height: 52, fontSize: '1.3rem' }}>
                      {ride.driver.name?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <div className="fw-bold fs-6">{ride.driver.name}</div>
                      <div className="text-muted small">📧 {ride.driver.userId?.email || ride.driver.email}</div>
                      <div className="text-muted small">⭐ {ride.driver.rating} · <span className="text-capitalize">{ride.driver.cabType}</span></div>
                    </div>
                  </div>

                  {/* Driver phone — shown prominently once accepted */}
                  {(ride.status === 'accepted' || ride.status === 'in-progress') && (() => {
                    const phone = ride.driver.phone || ride.driver.userId?.phone;
                    return (
                      <a
                        href={phone ? `tel:${phone}` : undefined}
                        className="d-flex align-items-center gap-3 p-3 rounded mb-3 text-decoration-none"
                        style={{
                          background: phone ? '#e3f2fd' : '#f8f9fa',
                          border: `2px solid ${phone ? '#1976d2' : '#dee2e6'}`,
                          pointerEvents: phone ? 'auto' : 'none',
                        }}
                      >
                        <div className={`rounded-circle d-flex align-items-center justify-content-center ${phone ? 'bg-primary' : 'bg-secondary'}`}
                          style={{ width: 40, height: 40, flexShrink: 0 }}>
                          <span style={{ fontSize: '1.2rem' }}>📞</span>
                        </div>
                        <div>
                          <div className={`fw-bold ${phone ? 'text-primary' : 'text-muted'}`} style={{ fontSize: '1.05rem', letterSpacing: 1 }}>
                            {phone ? `+91 ${phone}` : 'Phone not available'}
                          </div>
                          {phone
                            ? <small className="text-muted">Tap to call your driver</small>
                            : <small className="text-danger">Driver hasn't added a phone number</small>
                          }
                        </div>
                      </a>
                    );
                  })()}

                  <div className="p-2 rounded text-center mb-3" style={{ background: '#e8f5e9' }}>
                    <small className="text-success fw-semibold">
                      {ride.status === 'accepted' && '🟡 Driver is coming to pick you up'}
                      {ride.status === 'in-progress' && '🟢 You are currently on the ride'}
                      {ride.status === 'completed' && '✅ Ride completed successfully'}
                    </small>
                  </div>

                  {/* Driver extra details */}
                  {(ride.status === 'accepted' || ride.status === 'in-progress') && (
                    <div className="d-flex gap-2 mb-3 flex-wrap">
                      <span className="badge bg-secondary text-capitalize" style={{ fontSize: '0.8rem' }}>
                        🚗 {ride.driver.cabType}
                      </span>
                      <span className="badge bg-warning text-dark" style={{ fontSize: '0.8rem' }}>
                        ⭐ {ride.driver.rating}
                      </span>
                      {(ride.driver.licenseNumber || ride.driver.userId?.licenseNumber) && (
                        <span className="badge bg-light text-dark border" style={{ fontSize: '0.8rem' }}>
                          🪪 {ride.driver.licenseNumber || ride.driver.userId?.licenseNumber}
                        </span>
                      )}
                      <span className={`badge ${ride.driver.isVerified ? 'bg-success' : 'bg-danger'}`} style={{ fontSize: '0.8rem' }}>
                        {ride.driver.isVerified ? '✅ Verified' : '⚠ Unverified'}
                      </span>
                    </div>
                  )}

                  {/* Driver live location map */}
                  {(ride.status === 'accepted' || ride.status === 'in-progress') &&
                    ride.driver.location?.lat && ride.driver.location?.lng &&
                    (ride.driver.location.lat !== 0 || ride.driver.location.lng !== 0) ? (
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <small className="fw-semibold">📡 Driver Live Location</small>
                        <span className="badge bg-success" style={{ fontSize: '0.7rem' }}>
                          <span className="me-1" style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#fff' }} />
                          Live
                        </span>
                      </div>
                      <div style={{ height: 200, borderRadius: 10, overflow: 'hidden' }}>
                        <MapContainer
                          center={[ride.driver.location.lat, ride.driver.location.lng]}
                          zoom={15}
                          style={{ height: '100%', width: '100%' }}
                          scrollWheelZoom={false}
                          zoomControl={false}
                        >
                          <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          />
                          <RecenterMap position={[ride.driver.location.lat, ride.driver.location.lng]} />
                          <Marker position={[ride.driver.location.lat, ride.driver.location.lng]} icon={driverIcon}>
                            <Popup>🚗 {ride.driver.name}</Popup>
                          </Marker>
                        </MapContainer>
                      </div>
                    </div>
                  ) : (ride.status === 'accepted' || ride.status === 'in-progress') ? (
                    <div className="rounded d-flex align-items-center justify-content-center text-muted small"
                      style={{ height: 60, background: '#f8f9fa', border: '1px dashed #dee2e6' }}>
                      <span>📡 Waiting for driver GPS signal...</span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="text-center py-4 text-muted">
                  <div style={{ fontSize: '2.5rem' }}>🔍</div>
                  <p className="mt-2 mb-0">Searching for a driver...</p>
                  <small>A driver will be assigned shortly</small>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SOS Button — visible during active ride */}
        {(ride.status === 'accepted' || ride.status === 'in-progress') && (
          <SOSButton rideId={ride._id} />
        )}

        {/* Actions */}
        <div className="d-flex gap-3 mt-4">
          {(ride.status === 'pending' || ride.status === 'accepted') && (
            <button className="btn btn-outline-danger flex-grow-1 fw-bold" onClick={handleCancel}>
              ❌ Cancel Ride
            </button>
          )}
          {(ride.status === 'completed' || ride.status === 'cancelled') && (
            <button className="btn btn-warning w-100 fw-bold btn-lg" onClick={() => navigate('/book')}>
              🚕 Book Another Ride
            </button>
          )}
          {ride.status === 'completed' && (
            <button className="btn btn-outline-success flex-grow-1 fw-bold" onClick={() => navigate('/payments')}>
              🧾 View Receipt
            </button>
          )}
        </div>

        {/* Rate Driver — shown after completion if not yet rated */}
        {ride.status === 'completed' && ride.driver && (
          <div className="card border-0 shadow-sm mt-4 p-4 text-center"
            style={{ background: ratingDone || ride.rating ? '#d4edda' : '#fff8e1' }}>
            {(ratingDone || ride.rating) ? (
              <div>
                <div style={{ fontSize: '2rem' }}>🌟</div>
                <div className="fw-bold mt-1">Thanks for rating!</div>
                <div className="text-muted small">
                  You gave {ride.rating || selectedStar} ⭐ to {ride.driver.name}
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '1.5rem' }}>⭐</div>
                <div className="fw-bold">How was your ride?</div>
                <small className="text-muted">Rate your driver {ride.driver.name}</small>
                <div className="mt-2">
                  <button className="btn btn-warning btn-sm fw-bold"
                    onClick={() => setShowRating(true)}>
                    Rate Driver
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Rating Modal */}
        {showRating && (
          <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 9999, padding: 16,
          }}>
            <div className="card border-0 shadow-lg p-4" style={{ width: '100%', maxWidth: 420 }}>
              {/* Header */}
              <div className="text-center mb-3">
                <div style={{ fontSize: '3rem' }}>🚗</div>
                <h5 className="fw-bold mb-0">Rate Your Driver</h5>
                <p className="text-muted small mb-0">
                  How was your ride with <strong>{ride.driver?.name}</strong>?
                </p>
              </div>

              {/* Stars */}
              <div className="d-flex justify-content-center gap-2 mb-3">
                {[1, 2, 3, 4, 5].map(star => (
                  <span
                    key={star}
                    style={{
                      fontSize: '2.5rem',
                      cursor: 'pointer',
                      color: star <= (hoverStar || selectedStar) ? '#f5a623' : '#dee2e6',
                      transition: 'color 0.15s, transform 0.1s',
                      transform: star <= (hoverStar || selectedStar) ? 'scale(1.2)' : 'scale(1)',
                      display: 'inline-block',
                    }}
                    onMouseEnter={() => setHoverStar(star)}
                    onMouseLeave={() => setHoverStar(0)}
                    onClick={() => setSelectedStar(star)}
                  >
                    ★
                  </span>
                ))}
              </div>

              {/* Star label */}
              {(hoverStar || selectedStar) > 0 && (
                <div className="text-center mb-3">
                  <span className="badge fs-6 px-3 py-2" style={{ background: '#fff8e1', color: '#1a1a2e' }}>
                    {['', '😞 Poor', '😐 Fair', '🙂 Good', '😊 Great', '🤩 Excellent!'][hoverStar || selectedStar]}
                  </span>
                </div>
              )}

              {/* Optional note */}
              <div className="mb-3">
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Add a comment (optional)..."
                  value={ratingNote}
                  onChange={e => setRatingNote(e.target.value)}
                  style={{ resize: 'none', fontSize: '0.9rem' }}
                />
              </div>

              {/* Buttons */}
              <div className="d-flex gap-2">
                <button
                  className="btn btn-warning fw-bold flex-grow-1"
                  disabled={!selectedStar || ratingLoading}
                  onClick={handleSubmitRating}
                >
                  {ratingLoading ? '⏳ Submitting...' : '⭐ Submit Rating'}
                </button>
                <button
                  className="btn btn-outline-secondary"
                  onClick={() => setShowRating(false)}
                  disabled={ratingLoading}
                >
                  Skip
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
