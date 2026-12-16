import React, { useEffect, useState } from 'react';
import { ChevronsUp, Eye, EyeOff, ArrowRight, X } from 'lucide-react';
import { useAdminAuth } from '../context/adminAuthState';
import adminApi from '../services/adminApi';
import './Login.css';

const REMEMBERED_EMAIL_KEY = 'eventus_admin_remember_email';

const Login = () => {
  const { isAuthenticated, authError, setAuthError, login } = useAdminAuth();
  const [heroStats, setHeroStats] = useState({ activeLoads: 0, drivers: 0, onTimeRate: 0 });

  useEffect(() => {
    let active = true;
    adminApi
      .getPublicStats()
      .then((res) => {
        if (active && res?.stats) {
          setHeroStats({
            activeLoads: Number(res.stats.activeLoads ?? 0),
            drivers: Number(res.stats.drivers ?? 0),
            onTimeRate: Number(res.stats.onTimeRate ?? 0),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBERED_EMAIL_KEY));
    } catch {
      return false;
    }
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetStep, setResetStep] = useState('email'); // 'email' | 'otp'
  const [resetMsg, setResetMsg] = useState('');
  const [resetErr, setResetErr] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  if (isAuthenticated) return null;

  const displayError = error || authError;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAuthError('');
    setLoading(true);
    try {
      const cleanEmail = email.trim();
      await login(cleanEmail, password, rememberMe);
      try {
        if (rememberMe && cleanEmail) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, cleanEmail);
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
      } catch {
        // Ignore storage errors
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const openForgotModal = () => {
    setResetEmail(email.trim());
    setResetOtp('');
    setResetPasswordVal('');
    setResetStep('email');
    setResetMsg('');
    setResetErr('');
    setForgotOpen(true);
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setResetErr('');
    setResetMsg('');
    setResetLoading(true);
    try {
      const res = await adminApi.forgotPassword(resetEmail.trim());
      setResetMsg(res.message || 'A 6-digit verification code has been sent to your email.');
      setResetStep('otp');
    } catch (err) {
      setResetErr(err.message || 'Unable to send reset code');
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setResetErr('');
    setResetMsg('');
    setResetLoading(true);
    try {
      const res = await adminApi.resetPassword({
        email: resetEmail.trim(),
        otp: resetOtp.trim(),
        newPassword: resetPasswordVal,
        confirmPassword: resetPasswordVal,
      });
      setResetMsg(res.message || 'Password updated. You can now sign in.');
      setTimeout(() => {
        setForgotOpen(false);
        setPassword('');
      }, 900);
    } catch (err) {
      setResetErr(err.message || 'Password reset failed');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="login-split-page">
      {/* Left Brand / Hero Panel */}
      <section className="login-hero-panel">
        <div className="login-circle-bg login-circle-top" aria-hidden="true" />
        <div className="login-circle-bg login-circle-bottom" aria-hidden="true" />

        <div className="login-hero-inner">
          <div className="login-brand-block">
            <div className="login-brand-logo">
              <ChevronsUp size={32} color="#C5973E" strokeWidth={2.5} />
              <div className="login-brand-titles">
                <span className="login-brand-name">EVENTUS</span>
                <span className="login-brand-inc">INC.</span>
              </div>
            </div>
            <p className="login-brand-tagline">Trucking Dispatch Platform</p>
          </div>

          <div className="login-hero-copy">
            <h1>
              Manage Your Fleet.
              <br />
              Maximize Your Profit.
            </h1>
            <p>
              The all-in-one dispatch platform for owner operators, drivers, and fleet managers.
            </p>
          </div>

          <div className="login-hero-stats">
            <div className="login-stat-item">
              <span className="login-stat-val">{heroStats.activeLoads}</span>
              <span className="login-stat-lbl">Active Loads</span>
            </div>
            <div className="login-stat-divider" />
            <div className="login-stat-item">
              <span className="login-stat-val">{heroStats.drivers}</span>
              <span className="login-stat-lbl">Drivers</span>
            </div>
            <div className="login-stat-divider" />
            <div className="login-stat-item">
              <span className="login-stat-val">{heroStats.onTimeRate}%</span>
              <span className="login-stat-lbl">On-Time Rate</span>
            </div>
          </div>
        </div>
      </section>

      {/* Right Sign-In Form Panel (Sign-In Only) */}
      <section className="login-form-panel">
        <div className="login-card">
          <div className="login-card-header">
            <h2>Welcome Back</h2>
            <p>Sign in to your dispatch portal</p>
          </div>

          {displayError && (
            <div className="login-error-alert" role="alert">
              {displayError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="login-field">
              <label htmlFor="admin-login-email">Email Address</label>
              <input
                id="admin-login-email"
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="admin-login-password">Password</label>
              <div className="login-password-wrap">
                <input
                  id="admin-login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="login-options-row">
              <label className="login-remember-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me</span>
              </label>

              <button type="button" className="login-forgot-btn" onClick={openForgotModal}>
                Forgot Password?
              </button>
            </div>

            <button type="submit" className="login-submit-btn" disabled={loading}>
              <span>{loading ? 'Signing In...' : 'Sign In'}</span>
              {!loading && <ArrowRight size={17} />}
            </button>
          </form>
        </div>
      </section>

      {forgotOpen && (
        <div className="login-forgot-overlay" onClick={() => setForgotOpen(false)}>
          <div className="login-forgot-modal" onClick={(e) => e.stopPropagation()}>
            <div className="login-forgot-header">
              <h3>Reset Admin Password</h3>
              <button type="button" className="login-forgot-close" onClick={() => setForgotOpen(false)}>
                <X size={16} />
              </button>
            </div>

            {resetErr && <div className="login-error-alert">{resetErr}</div>}
            {resetMsg && <div className="login-success-alert">{resetMsg}</div>}

            {resetStep === 'email' ? (
              <form onSubmit={handleRequestOtp} className="login-form">
                <div className="login-field">
                  <label htmlFor="reset-email">Admin Email</label>
                  <input
                    id="reset-email"
                    type="email"
                    placeholder="name@company.com"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="login-submit-btn" disabled={resetLoading}>
                  {resetLoading ? 'Sending Code...' : 'Send Reset Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetSubmit} className="login-form">
                <div className="login-field">
                  <label htmlFor="reset-otp">6-Digit OTP Code</label>
                  <input
                    id="reset-otp"
                    type="text"
                    placeholder="Enter 6-digit code"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    required
                  />
                </div>
                <div className="login-field">
                  <label htmlFor="reset-new-pw">New Password</label>
                  <input
                    id="reset-new-pw"
                    type="password"
                    placeholder="Minimum 6 characters"
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    minLength={6}
                    required
                  />
                </div>
                <button type="submit" className="login-submit-btn" disabled={resetLoading}>
                  {resetLoading ? 'Resetting...' : 'Reset Password'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
