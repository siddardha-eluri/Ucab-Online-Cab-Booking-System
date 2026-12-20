import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../api';
import { useAuth } from '../context/AuthContext';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const pickupIcon = new L.Icon({
  iconUrl:    'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
  shadowUrl:  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
});
const dropoffIcon = new L.Icon({
  iconUrl:    'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl:  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
});

const CAB_ICONS  = { economy: '🚗', comfort: '🚙', premium: '🏎️' };
const CAB_COLORS = { economy: '#28a745', comfort: '#007bff', premium: '#f5a623' };
const CAB_DESC   = { economy: '₹6/km', comfort: '₹9/km', premium: '₹14/km' };
const AP_CENTER  = [16.5, 80.6];

// ── Nominatim live search ──────────────────────────────────────────────────────
async function searchPlaces(query) {
  if (!query || query.trim().length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query + ', India')}&limit=7&countrycodes=in&addressdetails=1`;
  try {
    const res  = await fetch(url, { headers: { 'Accept-Language': 'en' } });
    const data = await res.json();
    return data.map(d => {
      const a = d.address || {};
      const main = a.amenity || a.building || a.road || a.neighbourhood || a.suburb || a.village || a.town || a.city || d.display_name.split(',')[0];
      const sub  = [a.city || a.town || a.village, a.state_district, a.state].filter(Boolean).join(', ');
      return { main, sub, full: d.display_name, lat: parseFloat(d.lat), lon: parseFloat(d.lon) };
    });
  } catch { return []; }
}

// Highlight the typed query inside the suggestion text
function Highlight({ text, query }) {
  if (!query) return <span>{text}</span>;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return <span>{text}</span>;
  return (
    <span>
      {text.slice(0, idx)}
      <strong style={{ color: '#1a1a2e' }}>{text.slice(idx, idx + query.length)}</strong>
      {text.slice(idx + query.length)}
    </span>
  );
}

// Haversine straight-line distance
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, toRad = x => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return parseFloat((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

async function reverseGeocode(lat, lon) {
  const res  = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`, { headers: { 'Accept-Language': 'en' } });
  const data = await res.json();
  return data.display_name || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

// Auto-pan map to a coordinate
function MapFlyTo({ coord }) {
  const map = useMap();
  useEffect(() => {
    if (coord) map.flyTo([coord.lat, coord.lon], 14, { duration: 1 });
  }, [coord, map]);
  return null;
}

function MapClickHandler({ onPickup, onDropoff, selectingFor }) {
  useMapEvents({
    click: async (e) => {
      const { lat, lng } = e.latlng;
      const label = await reverseGeocode(lat, lng);
      if (selectingFor === 'pickup') onPickup({ lat, lon: lng, label });
      else onDropoff({ lat, lon: lng, label });
    },
  });
  return null;
}

// ── Reusable Google-Maps-style search input ────────────────────────────────────
function PlaceSearchInput({ value, onChange, onSelect, onEnter, placeholder, accentColor, icon, query }) {
  const [results, setResults]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [focused, setFocused]   = useState(false);
  const [hovered, setHovered]   = useState(-1);
  const debounce = useRef(null);

  const handleChange = (val) => {
    onChange(val);
    setHovered(-1);
    clearTimeout(debounce.current);
    if (val.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    debounce.current = setTimeout(async () => {
      const r = await searchPlaces(val);
      setResults(r);
      setLoading(false);
    }, 350);
  };

  const handleSelect = (item) => {
    setResults([]);
    setFocused(false);
    onSelect(item);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHovered(h => Math.min(h + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHovered(h => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (hovered >= 0 && results[hovered]) handleSelect(results[hovered]);
      else onEnter();
    }
    else if (e.key === 'Escape') { setResults([]); setFocused(false); }
  };

  const showDropdown = focused && (loading || results.length > 0);

  return (
    <div style={{ position: 'relative' }}>
      {/* Input with icon */}
      <div style={{
        display: 'flex', alignItems: 'center',
        border: `2px solid ${focused ? accentColor : '#dee2e6'}`,
        borderRadius: 10, background: '#fff',
        boxShadow: focused ? `0 0 0 3px ${accentColor}22` : 'none',
        transition: 'all 0.2s',
      }}>
        <span style={{ padding: '0 10px', fontSize: '1.1rem', color: accentColor }}>{icon}</span>
        <input
          type="text"
          value={value}
          onChange={e => handleChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => { setFocused(false); setResults([]); }, 180)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          style={{
            flex: 1, border: 'none', outline: 'none', padding: '10px 0',
            fontSize: '0.92rem', background: 'transparent',
          }}
        />
        {loading && (
          <span style={{ padding: '0 10px' }}>
            <span className="spinner-border spinner-border-sm text-secondary" style={{ width: 14, height: 14, borderWidth: 2 }} />
          </span>
        )}
        {value && !loading && (
          <span
            style={{ padding: '0 10px', cursor: 'pointer', color: '#aaa', fontSize: '1rem' }}
            onMouseDown={() => { onChange(''); setResults([]); }}
          >✕</span>
        )}
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0,
          background: '#fff', borderRadius: 10, zIndex: 9999,
          boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
          overflow: 'hidden', border: '1px solid #e9ecef',
        }}>
          {loading && results.length === 0 && (
            <div style={{ padding: '12px 16px', color: '#888', fontSize: '0.85rem' }}>🔍 Searching places...</div>
          )}
          {results.map((r, i) => (
            <div
              key={i}
              onMouseDown={() => handleSelect(r)}
              onMouseEnter={() => setHovered(i)}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: 12,
                padding: '10px 14px', cursor: 'pointer',
                background: hovered === i ? '#f0f4ff' : '#fff',
                borderBottom: i < results.length - 1 ? '1px solid #f1f3f5' : 'none',
                transition: 'background 0.15s',
              }}
            >
              {/* Pin icon */}
              <div style={{
                width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                background: hovered === i ? accentColor : '#f1f3f5',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.85rem', transition: 'background 0.15s',
              }}>
                <span style={{ color: hovered === i ? '#fff' : '#666' }}>📍</span>
              </div>
              {/* Text */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '0.88rem', color: '#1a1a2e', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <Highlight text={r.main} query={query || value} />
                </div>
                <div style={{ fontSize: '0.76rem', color: '#888', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {r.sub || r.full.split(',').slice(1, 4).join(',')}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function BookRide() {
  const [form, setForm] = useState({ pickup: '', dropoff: '', cabType: 'economy', passengers: 1 });
  const [pickupCoord, setPickupCoord] = useState(null);
  const [dropoffCoord, setDropoffCoord] = useState(null);
  const [flyTo, setFlyTo]             = useState(null);
  const [distance, setDistance]       = useState(null);
  const [estimate, setEstimate]       = useState(null);
  const [drivers, setDrivers]         = useState([]);
  const [selectingFor, setSelectingFor] = useState('pickup');
  const [geoError, setGeoError]       = useState('');
  const [booking, setBooking]         = useState(false);
  const [profile, setProfile]         = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  // Fetch logged-in user's profile to display mobile number
  useEffect(() => {
    api.get('/auth/profile').then(({ data }) => setProfile(data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (pickupCoord && dropoffCoord) {
      const dist = haversine(pickupCoord.lat, pickupCoord.lon, dropoffCoord.lat, dropoffCoord.lon);
      setDistance(dist);
    }
  }, [pickupCoord, dropoffCoord]);

  useEffect(() => { if (distance) fetchEstimate(distance, form.cabType); }, [distance, form.cabType]);
  useEffect(() => { fetchDrivers(); }, [form.cabType]); // eslint-disable-line

  const fetchEstimate = async (dist, cabType) => {
    try { const { data } = await api.get('/rides/estimate', { params: { distance: dist, cabType } }); setEstimate(data); }
    catch {}
  };
  const fetchDrivers = async () => {
    try { const { data } = await api.get('/rides/nearby', { params: { cabType: form.cabType } }); setDrivers(data); }
    catch {}
  };

  const handlePickupSet = useCallback((coord) => {
    setPickupCoord(coord);
    setForm(f => ({ ...f, pickup: coord.label.split(',').slice(0, 2).join(',').trim() }));
    setSelectingFor('dropoff');
    setFlyTo(coord);
    setGeoError('');
  }, []);

  const handleDropoffSet = useCallback((coord) => {
    setDropoffCoord(coord);
    setForm(f => ({ ...f, dropoff: coord.label.split(',').slice(0, 2).join(',').trim() }));
    setFlyTo(coord);
    setGeoError('');
  }, []);

  const handlePickupSelect = (item) => {
    const coord = { lat: item.lat, lon: item.lon, label: item.full };
    setForm(f => ({ ...f, pickup: item.main + (item.sub ? ', ' + item.sub.split(',')[0] : '') }));
    setPickupCoord(coord);
    setSelectingFor('dropoff');
    setFlyTo(coord);
    setGeoError('');
  };

  const handleDropoffSelect = (item) => {
    const coord = { lat: item.lat, lon: item.lon, label: item.full };
    setForm(f => ({ ...f, dropoff: item.main + (item.sub ? ', ' + item.sub.split(',')[0] : '') }));
    setDropoffCoord(coord);
    setFlyTo(coord);
    setGeoError('');
  };

  const handleBook = async (e) => {
    e.preventDefault();
    if (!pickupCoord || !dropoffCoord) { setGeoError('Please select both pickup and drop-off.'); return; }
    setBooking(true);
    try {
      const { data } = await api.post('/rides/book', { pickup: form.pickup, dropoff: form.dropoff, cabType: form.cabType, distance, passengers: form.passengers });
      navigate(`/ride/${data._id}`);
    } catch (err) { alert(err.response?.data?.message || 'Booking failed'); }
    finally { setBooking(false); }
  };

  const polyline = pickupCoord && dropoffCoord
    ? [[pickupCoord.lat, pickupCoord.lon], [dropoffCoord.lat, dropoffCoord.lon]] : null;

  return (
    <div className="min-vh-100 py-4" style={{ background: '#f8f9fa' }}>
      <div className="container-fluid px-4">
        <h2 className="fw-bold mb-4">🚕 Book Your Ride</h2>
        <div className="row g-4">

          {/* LEFT — Form */}
          <div className="col-lg-4">
            <div className="card border-0 shadow-sm p-4">
              <h5 className="fw-bold mb-3">Trip Details</h5>

              {/* Passenger Info */}
              {profile && (
                <div className="d-flex align-items-center gap-3 p-3 rounded mb-3" style={{ background: '#e8f5e9' }}>
                  <div className="rounded-circle bg-success d-flex align-items-center justify-content-center fw-bold text-white"
                    style={{ width: 40, height: 40, flexShrink: 0 }}>
                    {profile.name?.[0]?.toUpperCase()}
                  </div>
                  <div>
                    <div className="fw-semibold">{profile.name}</div>
                    <div className="text-muted small">
                      📱 {profile.phone ? `+91 ${profile.phone}` : <span className="text-danger">No mobile — update profile</span>}
                    </div>
                  </div>
                  <span className="badge bg-success ms-auto">Passenger</span>
                </div>
              )}

              <div className="alert py-2 mb-3 text-center fw-semibold"
                style={{ background: selectingFor === 'pickup' ? '#e8f5e9' : '#fce4ec', fontSize: '0.85rem' }}>
                {selectingFor === 'pickup' ? '📍 Click map or type to set Pickup' : '🏁 Click map or type to set Drop-off'}
              </div>

              <form onSubmit={handleBook}>
                {/* Pickup */}
                <div className="mb-3">
                  <label className="form-label fw-semibold d-flex justify-content-between align-items-center mb-1">
                    <span>📍 Pickup</span>
                    <button type="button" className="btn btn-sm py-0 px-2"
                      style={{ fontSize: '0.75rem', background: selectingFor === 'pickup' ? '#28a745' : '#f1f3f5', color: selectingFor === 'pickup' ? '#fff' : '#555', borderRadius: 6 }}
                      onClick={() => setSelectingFor('pickup')}>
                      {selectingFor === 'pickup' ? '✅ Selecting on map' : 'Pick on map'}
                    </button>
                  </label>
                  <PlaceSearchInput
                    value={form.pickup}
                    onChange={v => setForm(f => ({ ...f, pickup: v }))}
                    onSelect={handlePickupSelect}
                    onEnter={() => {}}
                    placeholder="Search pickup — area, landmark, city..."
                    accentColor="#28a745"
                    icon="📍"
                    query={form.pickup}
                  />
                  {pickupCoord && (
                    <small className="text-success d-block mt-1">✅ Pinned on map</small>
                  )}
                </div>

                {/* Dropoff */}
                <div className="mb-3">
                  <label className="form-label fw-semibold d-flex justify-content-between align-items-center mb-1">
                    <span>🏁 Drop-off</span>
                    <button type="button" className="btn btn-sm py-0 px-2"
                      style={{ fontSize: '0.75rem', background: selectingFor === 'dropoff' ? '#dc3545' : '#f1f3f5', color: selectingFor === 'dropoff' ? '#fff' : '#555', borderRadius: 6 }}
                      onClick={() => setSelectingFor('dropoff')}>
                      {selectingFor === 'dropoff' ? '✅ Selecting on map' : 'Pick on map'}
                    </button>
                  </label>
                  <PlaceSearchInput
                    value={form.dropoff}
                    onChange={v => setForm(f => ({ ...f, dropoff: v }))}
                    onSelect={handleDropoffSelect}
                    onEnter={() => {}}
                    placeholder="Search drop-off — area, landmark, city..."
                    accentColor="#dc3545"
                    icon="🏁"
                    query={form.dropoff}
                  />
                  {dropoffCoord && (
                    <small className="text-danger d-block mt-1">✅ Pinned on map</small>
                  )}
                </div>

                {geoError && <div className="alert alert-danger py-2 small">{geoError}</div>}

                {distance && (
                  <div className="alert py-2 mb-3 text-center" style={{ background: '#e8f5e9' }}>
                    <strong className="text-success">📏 {distance} km (straight line)</strong>
                  </div>
                )}

                {/* Cab Type */}
                <div className="mb-3">
                  <label className="form-label fw-semibold">Cab Type</label>
                  <div className="row g-2">
                    {['economy', 'comfort', 'premium'].map(type => (
                      <div key={type} className="col-4">
                        <div className="card text-center p-2"
                          style={{ cursor: 'pointer', border: `2px solid ${form.cabType === type ? CAB_COLORS[type] : '#dee2e6'}`, background: form.cabType === type ? '#fffbf0' : '#fff' }}
                          onClick={() => setForm(f => ({ ...f, cabType: type }))}>
                          <div style={{ fontSize: '1.5rem' }}>{CAB_ICONS[type]}</div>
                          <small className="fw-semibold text-capitalize d-block" style={{ fontSize: '0.75rem' }}>{type}</small>
                          <small className="text-muted" style={{ fontSize: '0.65rem' }}>{CAB_DESC[type]}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Passenger Count */}
                <div className="mb-3">
                  <label className="form-label fw-semibold">👥 Number of Passengers</label>
                  <div className="d-flex align-items-center gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-secondary fw-bold"
                      style={{ width: 40, height: 40, padding: 0, fontSize: '1.2rem' }}
                      disabled={form.passengers <= 1}
                      onClick={() => setForm(f => ({ ...f, passengers: Math.max(1, f.passengers - 1) }))}>
                      −
                    </button>
                    <div className="flex-grow-1 text-center py-2 rounded fw-bold"
                      style={{ background: '#fff8e1', border: '2px solid #f5a623', fontSize: '1.1rem' }}>
                      {form.passengers} {form.passengers === 1 ? 'Passenger' : 'Passengers'}
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-secondary fw-bold"
                      style={{ width: 40, height: 40, padding: 0, fontSize: '1.2rem' }}
                      disabled={form.passengers >= 8}
                      onClick={() => setForm(f => ({ ...f, passengers: Math.min(8, f.passengers + 1) }))}>
                      +
                    </button>
                  </div>
                  <small className="text-muted d-block mt-1">Max 8 passengers per ride</small>
                </div>

                {/* Fare Estimate */}                {estimate && (
                  <div className="p-3 rounded mb-3" style={{ background: '#fff8e1' }}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="fw-bold">Fare Estimate</span>
                      <span className="fs-5 fw-bold" style={{ color: '#f5a623' }}>₹{estimate.fare}</span>
                    </div>
                    <div className="border-top pt-2 d-flex flex-column gap-1">
                      <div className="d-flex justify-content-between">
                        <small className="text-muted">Road Distance ({estimate.breakdown.roadDistance} km)</small>
                        <small>₹{estimate.breakdown.distanceCharge}</small>
                      </div>
                      <div className="d-flex justify-content-between border-top pt-1">
                        <small className="text-muted">⏱ ETA</small>
                        <small>~{estimate.eta} mins</small>
                      </div>
                    </div>
                  </div>
                )}

                <button type="submit" className="btn btn-warning btn-lg w-100 fw-bold"
                  disabled={booking || !pickupCoord || !dropoffCoord}>
                  {booking ? '⏳ Booking...' : '🚕 Book Now'}
                </button>
                {(!pickupCoord || !dropoffCoord) && (
                  <small className="text-muted d-block text-center mt-2">
                    Search or click map to set pickup & drop-off
                  </small>
                )}
              </form>
            </div>

            {/* Nearby Drivers */}
            {drivers.length > 0 && (
              <div className="card border-0 shadow-sm p-3 mt-3">
                <h6 className="fw-bold mb-3">🚗 Nearby Drivers</h6>
                <div className="d-flex flex-column gap-2">
                  {drivers.map(driver => (
                    <div key={driver._id} className="d-flex align-items-center gap-2 p-2 rounded" style={{ background: '#f8f9fa' }}>
                      <span style={{ fontSize: '1.5rem' }}>{CAB_ICONS[driver.cabType]}</span>
                      <div className="flex-grow-1">
                        <div className="fw-semibold" style={{ fontSize: '0.85rem' }}>{driver.name}</div>
                        <small className="text-muted">⭐ {driver.rating}</small>
                      </div>
                      <span className="badge bg-success">Available</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT — Map */}
          <div className="col-lg-8">
            <div className="card border-0 shadow-sm overflow-hidden">
              <div className="p-2 d-flex gap-2 align-items-center" style={{ background: '#1a1a2e' }}>
                <span className="text-white fw-semibold ms-2">🗺 Map</span>
                <span className="badge ms-auto" style={{ background: '#28a745' }}>📍 Green = Pickup</span>
                <span className="badge" style={{ background: '#dc3545' }}>🏁 Red = Drop-off</span>
              </div>
              <MapContainer center={AP_CENTER} zoom={8} style={{ height: '75vh', width: '100%' }} scrollWheelZoom>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapClickHandler onPickup={handlePickupSet} onDropoff={handleDropoffSet} selectingFor={selectingFor} />
                {flyTo && <MapFlyTo coord={flyTo} />}
                {pickupCoord && (
                  <Marker position={[pickupCoord.lat, pickupCoord.lon]} icon={pickupIcon}>
                    <Popup>📍 Pickup<br /><small>{form.pickup}</small></Popup>
                  </Marker>
                )}
                {dropoffCoord && (
                  <Marker position={[dropoffCoord.lat, dropoffCoord.lon]} icon={dropoffIcon}>
                    <Popup>🏁 Drop-off<br /><small>{form.dropoff}</small></Popup>
                  </Marker>
                )}
                {polyline && <Polyline positions={polyline} color="#f5a623" weight={3} dashArray="8,6" />}
              </MapContainer>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
