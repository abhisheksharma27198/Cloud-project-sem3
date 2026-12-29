import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, Lock, User, Eye, EyeOff, Sun, Moon,
  AlertCircle, CheckCircle2, Loader2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

function getPasswordStrength(pw = '') {
  if (!pw) return { score: 0, label: '', cls: '' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', cls: 'weak' };
  if (score === 2) return { score: 2, label: 'Fair', cls: 'fair' };
  if (score === 3) return { score: 3, label: 'Good', cls: 'good' };
  return { score: 4, label: 'Strong', cls: 'strong' };
}

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user, login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validate = () => {
    const email = form.email.trim();
    const name = form.name.trim();
    if (mode === 'register' && name.length < 2) return 'Name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address.';
    if (form.password.length < 6) return 'Password must be at least 6 characters.';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    try {
      const email = form.email.trim().toLowerCase();
      if (mode === 'login') {
        await login(email, form.password);
      } else {
        await register(form.name.trim(), email, form.password);
        setSuccess('Account created successfully.');
      }
      navigate('/dashboard');
    } catch (err) {
      const msg = err.response?.data?.message
        || (err.request ? 'Cannot connect to server. Please make sure the backend is running.' : 'Something went wrong. Please try again.');
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const strength = getPasswordStrength(form.password);

  return (
    <div className="auth-page simple">
      <button
        type="button"
        className="icon-btn bordered auth-theme-toggle"
        onClick={toggleTheme}
        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
      </button>

      <div className="auth-single">
        <div className="auth-brand-center">
          <div className="brand-mark">NC</div>
          <div>
            <h1>NEXCHAT</h1>
            <p className="muted small" style={{ margin: 0 }}>Real-time team messaging</p>
          </div>
        </div>

        <div className="auth-card">
          {user && (
            <div className="alert success" style={{ marginTop: 0, marginBottom: 16 }}>
              <CheckCircle2 size={16} className="alert-icon" />
              <span>
                Signed in as <strong>{user.name}</strong>.{' '}
                <button type="button" className="link-btn" onClick={() => navigate('/dashboard')}>Go to Dashboard</button>
              </span>
            </div>
          )}

          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => { setMode('login'); setError(''); setSuccess(''); }}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={mode === 'register' ? 'active' : ''}
              onClick={() => { setMode('register'); setError(''); setSuccess(''); }}
            >
              Register
            </button>
          </div>

          <h2>{mode === 'login' ? 'Welcome back' : 'Create account'}</h2>
          <p className="auth-sub">
            {mode === 'login' ? 'Sign in to continue to NEXCHAT.' : 'Get started with your workspace.'}
          </p>

          {error && (
            <div className="alert error" role="alert">
              <AlertCircle size={16} className="alert-icon" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="alert success">
              <CheckCircle2 size={16} className="alert-icon" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            {mode === 'register' && (
              <div className="input-group">
                <label htmlFor="auth-name">Full name</label>
                <div className="input-wrap">
                  <span className="input-lead-icon"><User size={16} /></span>
                  <input
                    id="auth-name"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your name"
                    autoComplete="name"
                    required
                    minLength={2}
                  />
                </div>
              </div>
            )}

            <div className="input-group">
              <label htmlFor="auth-email">Email</label>
              <div className="input-wrap">
                <span className="input-lead-icon"><Mail size={16} /></span>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="auth-password">Password</label>
              <div className="input-wrap has-trail">
                <span className="input-lead-icon"><Lock size={16} /></span>
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Min 6 characters"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  className="input-trail-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {mode === 'register' && form.password.length > 0 && (
                <div className="pw-strength">
                  <div className="pw-bars">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className={`pw-bar ${n <= strength.score ? strength.cls : ''}`} />
                    ))}
                  </div>
                  <span className="pw-label">{strength.label}</span>
                </div>
              )}
            </div>

            <button type="submit" className="btn primary lg full" disabled={submitting} style={{ marginTop: 4 }}>
              {submitting ? <><Loader2 size={16} className="spin" /> Please wait...</> : (mode === 'login' ? 'Sign in' : 'Create account')}
            </button>
          </form>

          <p className="auth-switch">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              className="link-btn"
              onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setSuccess(''); }}
            >
              {mode === 'login' ? 'Register' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
