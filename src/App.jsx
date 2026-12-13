import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import Dashboard from './pages/Dashboard';
import Dispatch from './pages/Dispatch';
import Fleet from './pages/Fleet';
import Owners from './pages/Owners';
import OwnerDetails from './pages/OwnerDetails';
import Drivers from './pages/Drivers';
import Applications from './pages/Applications';
import Compliance from './pages/Compliance';
import Roles from './pages/Roles';
import Settings from './pages/Settings';
import Payments from './pages/Payments';
import Reports from './pages/Reports';
import AdminAuthProvider from './context/AdminAuthProvider';
import { useAdminAuth } from './context/adminAuthState';
import './index.css';

function AdminLoginModal() {
  const { isAuthenticated, authError, setAuthError, login } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) return null;

  const displayError = error || authError;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAuthError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-modal-overlay">
      <div className="admin-modal-card" style={{ maxWidth: '420px' }}>
        <div className="admin-modal-header">
          <div>
            <h3>Eventus Admin Sign In</h3>
            <p className="admin-login-subtitle">
              Sign in with your Admin credentials to connect live data
            </p>
          </div>
        </div>
        {displayError && <div className="admin-error-banner">{displayError}</div>}
        <form onSubmit={handleSubmit}>
          <div className="admin-modal-field">
            <label>Admin Email</label>
            <input
              type="email"
              placeholder="admin@eventus.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div className="admin-modal-field">
            <label>Password</label>
            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <div className="admin-modal-footer">
            <button type="submit" className="admin-btn-primary" disabled={loading}>
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AdminShell() {
  const { authReady, isAuthenticated } = useAdminAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="admin-modal-overlay">
        <div className="admin-modal-card" style={{ maxWidth: '380px', textAlign: 'center' }}>
          <h3 style={{ marginBottom: '0.35rem' }}>Eventus Admin Portal</h3>
          <p className="admin-login-subtitle">Verifying session...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      {!isAuthenticated ? (
        <Routes>
          <Route path="/login" element={<AdminLoginModal />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : (
        <div className="app-container">
          <Sidebar isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
          <main className="main-content">
            <TopBar onMenuClick={() => setMobileMenuOpen((prev) => !prev)} />
            <div className="content-wrapper" key="auth">
              <Routes>
                <Route path="/login" element={<Navigate to="/" replace />} />
                <Route path="/" element={<Dashboard />} />
                <Route path="/dispatch" element={<Dispatch />} />
                <Route path="/fleet" element={<Fleet />} />
                <Route path="/owners" element={<Owners />} />
                <Route path="/owners/:id" element={<OwnerDetails />} />
                <Route path="/drivers" element={<Drivers />} />
                <Route path="/applications" element={<Applications />} />
                <Route path="/compliance" element={<Compliance />} />
                <Route path="/roles" element={<Roles />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/payments" element={<Payments />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </main>
        </div>
      )}
    </Router>
  );
}

function App() {
  return (
    <AdminAuthProvider>
      <AdminShell />
    </AdminAuthProvider>
  );
}

export default App;
