import { useState } from 'react';

function generatePassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const special = '@#$!%&';
  const all = upper + lower + digits + special;
  let pwd = upper[Math.floor(Math.random() * upper.length)]
    + lower[Math.floor(Math.random() * lower.length)]
    + digits[Math.floor(Math.random() * digits.length)]
    + special[Math.floor(Math.random() * special.length)];
  for (let i = 0; i < 8; i++) pwd += all[Math.floor(Math.random() * all.length)];
  return pwd.split('').sort(() => Math.random() - 0.5).join('');
}

function strengthInfo(pwd) {
  if (!pwd) return null;
  let score = 0;
  if (pwd.length >= 8)  score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { label: 'Weak',   color: '#dc3545', width: '25%' };
  if (score === 2) return { label: 'Fair',   color: '#fd7e14', width: '50%' };
  if (score === 3) return { label: 'Good',   color: '#f5a623', width: '75%' };
  return              { label: 'Strong', color: '#28a745', width: '100%' };
}

export default function PasswordInput({ value, onChange, placeholder = '••••••••', showSuggest = false, label = 'Password' }) {
  const [visible, setVisible]     = useState(false);
  const [showTip, setShowTip]     = useState(false);
  const strength = strengthInfo(value);

  const handleSuggest = () => {
    const pwd = generatePassword();
    onChange(pwd);
    setVisible(true);
    setShowTip(true);
    setTimeout(() => setShowTip(false), 3000);
  };

  return (
    <div className="mb-3">
      <label className="form-label fw-semibold d-flex justify-content-between align-items-center">
        <span>{label}</span>
        {showSuggest && (
          <button type="button" onClick={handleSuggest}
            style={{ fontSize: '0.72rem', background: '#f0f4ff', border: '1px solid #c5d0f5', borderRadius: 6, padding: '2px 8px', color: '#3b5bdb', cursor: 'pointer' }}>
            🔑 Suggest password
          </button>
        )}
      </label>

      {/* Input + toggle */}
      <div style={{ position: 'relative' }}>
        <input
          type={visible ? 'text' : 'password'}
          className="form-control pe-5"
          placeholder={placeholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          required
          style={{ paddingRight: 42 }}
        />
        <button
          type="button"
          onClick={() => setVisible(v => !v)}
          style={{
            position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
            background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.1rem',
            color: '#888', padding: 0, lineHeight: 1,
          }}
          title={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? '🙈' : '👁️'}
        </button>
      </div>

      {/* Strength bar */}
      {value && strength && (
        <div className="mt-1">
          <div style={{ height: 4, background: '#e9ecef', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: strength.width, background: strength.color, borderRadius: 4, transition: 'width 0.3s, background 0.3s' }} />
          </div>
          <small style={{ color: strength.color, fontSize: '0.75rem' }}>{strength.label} password</small>
        </div>
      )}

      {/* Copied tip */}
      {showTip && (
        <div style={{ fontSize: '0.78rem', color: '#3b5bdb', marginTop: 4 }}>
          ✅ Password suggested — make sure to save it!
        </div>
      )}
    </div>
  );
}
