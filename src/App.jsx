import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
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
  const { showLoginModal, setShowLoginModal, login } = useAdminAuth();
  const [email, setEmail] = useState('admin@eventus.com');
  const [password, setPassword] = useState('Eventus@2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!showLoginModal) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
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
        {error && <div className="admin-error-banner">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="admin-modal-field">
            <label>Admin Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="admin-modal-field">
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <div className="admin-modal-footer">
            <button type="button" className="admin-btn-secondary" onClick={() => setShowLoginModal(false)}>
              Preview Mode
            </button>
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
  const { isAuthenticated } = useAdminAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <Router>
      <div className="app-container">
        <Sidebar isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
        <main className="main-content">
          <TopBar onMenuClick={() => setMobileMenuOpen((prev) => !prev)} />
          <div className="content-wrapper" key={isAuthenticated ? 'auth' : 'anon'}>
            <Routes>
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
            </Routes>
          </div>
        </main>
      </div>
      <AdminLoginModal />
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
