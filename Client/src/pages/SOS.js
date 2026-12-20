import { useState, useEffect } from 'react';
import api from '../api';

export default function SOS() {
  const [contacts, setContacts] = useState([]);
  const [form, setForm]         = useState({ name: '', phone: '', email: '' });
  const [msg, setMsg]           = useState('');
  const [error, setError]       = useState('');

  useEffect(() => { fetchContacts(); }, []);

  const fetchContacts = async () => {
    try { const { data } = await api.get('/sos/contacts'); setContacts(data); }
    catch {}
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setMsg(''); setError('');
    try {
      await api.post('/sos/contacts', form);
      setForm({ name: '', phone: '', email: '' });
      setMsg('Contact added successfully!');
      fetchContacts();
    } catch (err) { setError(err.response?.data?.message || 'Failed to add contact'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this contact?')) return;
    await api.delete(`/sos/contacts/${id}`);
    fetchContacts();
  };

  return (
    <div className="min-vh-100 py-4" style={{ background: '#f8f9fa' }}>
      <div className="container" style={{ maxWidth: 640 }}>

        {/* Header */}
        <div className="card border-0 shadow-sm p-4 mb-4 text-center"
          style={{ background: 'linear-gradient(135deg,#c0392b,#e74c3c)', color: '#fff' }}>
          <h2 className="fw-bold mb-1">🚨 Emergency SOS</h2>
          <p className="mb-0 opacity-75">
            Add family contacts. During a ride, press SOS to instantly alert them with your location and ride details.
          </p>
        </div>

        {/* How it works */}
        <div className="card border-0 shadow-sm p-3 mb-4" style={{ background: '#fff8e1' }}>
          <h6 className="fw-bold mb-2">ℹ️ How it works</h6>
          <ul className="mb-0 small text-muted ps-3">
            <li>Add your family members' email addresses below</li>
            <li>During any active ride, a red <strong>SOS</strong> button appears on the tracking page</li>
            <li>Pressing SOS sends an instant email alert with your name, ride details, driver info and location</li>
            <li>A safety officer is also notified automatically</li>
          </ul>
        </div>

        {/* Add Contact Form */}
        <div className="card border-0 shadow-sm p-4 mb-4">
          <h5 className="fw-bold mb-3">➕ Add Emergency Contact</h5>
          {msg   && <div className="alert alert-success py-2">{msg}</div>}
          {error && <div className="alert alert-danger py-2">{error}</div>}
          <form onSubmit={handleAdd}>
            <div className="row g-2">
              <div className="col-md-4">
                <input className="form-control" placeholder="Name *" required
                  value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="col-md-4">
                <input className="form-control" placeholder="Phone *" required
                  value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="col-md-4">
                <input className="form-control" type="email" placeholder="Email (for alerts) *" required
                  value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>
            <button type="submit" className="btn btn-danger mt-3 fw-bold w-100">
              ➕ Add Contact
            </button>
          </form>
        </div>

        {/* Contacts List */}
        <div className="card border-0 shadow-sm p-4">
          <h5 className="fw-bold mb-3">👨‍👩‍👧 Emergency Contacts ({contacts.length})</h5>
          {contacts.length === 0 ? (
            <div className="text-center py-4 text-muted">
              <div style={{ fontSize: '2.5rem' }}>👥</div>
              <p className="mt-2 mb-0">No contacts added yet</p>
              <small>Add at least one contact to use SOS alerts</small>
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {contacts.map(c => (
                <div key={c._id} className="d-flex align-items-center gap-3 p-3 rounded"
                  style={{ background: '#f8f9fa', border: '1px solid #dee2e6' }}>
                  <div className="rounded-circle bg-danger d-flex align-items-center justify-content-center text-white fw-bold"
                    style={{ width: 42, height: 42, fontSize: '1.1rem', flexShrink: 0 }}>
                    {c.name[0].toUpperCase()}
                  </div>
                  <div className="flex-grow-1">
                    <div className="fw-semibold">{c.name}</div>
                    <small className="text-muted">📞 {c.phone}</small>
                    {c.email && <small className="text-muted d-block">✉️ {c.email}</small>}
                  </div>
                  <button className="btn btn-sm btn-outline-danger"
                    onClick={() => handleDelete(c._id)}>🗑</button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
