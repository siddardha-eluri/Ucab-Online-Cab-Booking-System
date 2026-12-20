import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';

export default function UserLogin() {
  const [form, setForm]   = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const { data } = await api.post('/auth/login', { emailOrPhone: form.email, password: form.password });
      if (data.user.role === 'driver') {
        setError('This is the passenger login. Please use Driver Login.');
        return;
      }
      login(data.user, data.token);
      navigate(data.user.role === 'admin' ? '/admin' : '/book');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center"
      style={{ background: 'linear-gradient(135deg, #1a1a2e, #0f3460)' }}>
      <div className="card shadow-lg border-0 p-4" style={{ width: '100%', maxWidth: 420 }}>

        <div className="d-flex rounded overflow-hidden mb-4 border">
          <div className="w-50 text-center py-2 fw-bold" style={{ background: '#f5a623', color: '#fff' }}>
            🧍 Passenger
          </div>
          <Link to="/driver-login" className="w-50 text-center py-2 fw-semibold text-decoration-none"
            style={{ background: '#f8f9fa', color: '#555' }}>
            🚗 Driver
          </Link>
        </div>

        <div className="text-center mb-4">
          <div style={{ fontSize: '3rem' }}>🧍</div>
          <h3 className="fw-bold">Passenger Login</h3>
          <p className="text-muted">Login to book your ride</p>
        </div>

        {error && <div className="alert alert-danger py-2">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold">Email</label>
            <input type="email" className="form-control" placeholder="you@example.com" required
              value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>
          <PasswordInput value={form.password} onChange={v => setForm({ ...form, password: v })} />
          <div className="text-end mb-4">
            <Link to="/forgot-password" className="text-warning fw-semibold" style={{ fontSize: '0.875rem' }}>
              Forgot Password?
            </Link>
          </div>
          <button type="submit" className="btn btn-warning w-100 fw-bold" disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <p className="text-center mt-3 mb-0">
          No account? <Link to="/register" className="text-warning fw-semibold">Sign Up</Link>
        </p>
      </div>
    </div>
  );
}
