import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';

export default function Register() {
  const [step, setStep] = useState(1); // 1=form, 2=email otp
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', role: 'user' });
  const [emailOtp, setEmailOtp] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg]     = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate  = useNavigate();

  const set = (field, val) => setForm(f => ({ ...f, [field]: val }));

  const handleSendEmailOtp = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await api.post('/auth/send-email-otp', { email: form.email });
      setMsg(`OTP sent to ${form.email}`);
      setStep(2);
    } catch (err) { setError(err.response?.data?.message || 'Failed to send OTP'); }
    finally { setLoading(false); }
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await api.post('/auth/verify-email-otp', { email: form.email, otp: emailOtp });
      const { data } = await api.post('/auth/register', form);
      login(data.user, data.token);
      navigate(data.user.role === 'driver' ? '/driver' : '/book');
    } catch (err) { setError(err.response?.data?.message || 'Invalid OTP'); }
    finally { setLoading(false); }
  };

  const stepLabels = ['Details', 'Verify Email'];

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center py-5"
      style={{ background: 'linear-gradient(135deg, #1a1a2e, #0f3460)' }}>
      <div className="card shadow-lg border-0 p-4" style={{ width: '100%', maxWidth: 460 }}>

        <div className="text-center mb-3">
          <div style={{ fontSize: '2.5rem' }}>🚕</div>
          <h3 className="fw-bold">Create Account</h3>
        </div>

        {/* Step indicator */}
        <div className="d-flex align-items-center mb-4">
          {stepLabels.map((label, i) => (
            <div key={i} className="d-flex align-items-center flex-grow-1">
              <div className="d-flex flex-column align-items-center">
                <div style={{
                  width: 32, height: 32, borderRadius: '50%', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '0.85rem',
                  background: step > i + 1 ? '#28a745' : step === i + 1 ? '#f5a623' : '#dee2e6',
                  color: step >= i + 1 ? '#fff' : '#999',
                }}>
                  {step > i + 1 ? '✓' : i + 1}
                </div>
                <small style={{ fontSize: '0.65rem', marginTop: 3, color: step === i + 1 ? '#f5a623' : '#999' }}>
                  {label}
                </small>
              </div>
              {i < stepLabels.length - 1 && (
                <div className="flex-grow-1 mx-1" style={{ height: 3, borderRadius: 2, background: step > i + 1 ? '#28a745' : '#dee2e6' }} />
              )}
            </div>
          ))}
        </div>

        {msg   && <div className="alert alert-success py-2 small">{msg}</div>}
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {/* Step 1 — Fill form */}
        {step === 1 && (
          <form onSubmit={handleSendEmailOtp}>
            <div className="mb-3">
              <label className="form-label fw-semibold">Full Name</label>
              <input className="form-control" placeholder="John Doe" required
                value={form.name} onChange={e => set('name', e.target.value)} />
            </div>
            <div className="mb-3">
              <label className="form-label fw-semibold">Email</label>
              <input type="email" className="form-control" placeholder="you@example.com" required
                value={form.email} onChange={e => set('email', e.target.value)} />
            </div>
            <div className="mb-3">
              <label className="form-label fw-semibold">Mobile Number</label>
              <div className="input-group">
                <span className="input-group-text">📱 +91</span>
                <input
                  type="tel"
                  className="form-control"
                  placeholder="10-digit mobile number"
                  required
                  maxLength={10}
                  pattern="[6-9][0-9]{9}"
                  title="Enter a valid 10-digit Indian mobile number"
                  value={form.phone}
                  onChange={e => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                />
              </div>
              <small className="text-muted">Used for ride updates and driver contact</small>
            </div>
            <PasswordInput label="Password" value={form.password}
              onChange={v => set('password', v)} showSuggest />
            <div className="mb-4">
              <label className="form-label fw-semibold">I am a</label>
              <select className="form-select" value={form.role} onChange={e => set('role', e.target.value)}>
                <option value="user">Passenger</option>
                <option value="driver">Driver</option>
              </select>
            </div>
            <button type="submit" className="btn btn-warning w-100 fw-bold" disabled={loading}>
              {loading ? '📨 Sending OTP...' : '📨 Verify Email & Continue'}
            </button>
          </form>
        )}

        {/* Step 2 — Verify Email OTP */}
        {step === 2 && (
          <form onSubmit={handleVerifyEmail}>
            <div className="alert border-0 text-center mb-3" style={{ background: '#fff8e1' }}>
              <div>📧 OTP sent to <strong>{form.email}</strong></div>
              <small className="text-muted">Check your Gmail inbox — valid for 10 minutes</small>
            </div>
            <div className="mb-4">
              <label className="form-label fw-semibold">Enter Email OTP</label>
              <input type="text" className="form-control form-control-lg text-center fw-bold"
                placeholder="Enter 6-digit OTP" maxLength={6}
                value={emailOtp} onChange={e => setEmailOtp(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-warning w-100 fw-bold" disabled={loading}>
              {loading ? 'Creating Account...' : '🚕 Create Account'}
            </button>
            <button type="button" className="btn btn-link w-100 mt-2 text-muted small"
              onClick={async () => {
                setLoading(true);
                await api.post('/auth/send-email-otp', { email: form.email }).catch(() => {});
                setMsg('OTP resent!'); setLoading(false);
              }}>
              Resend OTP
            </button>
            <button type="button" className="btn btn-link w-100 text-muted small"
              onClick={() => { setStep(1); setError(''); setMsg(''); }}>← Back</button>
          </form>
        )}

        {step === 1 && (
          <p className="text-center mt-3 mb-0">
            Already have an account? <Link to="/login" className="text-warning fw-semibold">Login</Link>
          </p>
        )}
      </div>
    </div>
  );
}
