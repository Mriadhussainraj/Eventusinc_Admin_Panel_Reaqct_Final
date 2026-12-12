import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield, ChevronRight, Bell, Users, LogOut, Sun, Save, X
} from 'lucide-react';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Settings.css';

const Toggle = ({ checked, onChange }) => (
  <label className="toggle-switch">
    <input type="checkbox" checked={checked} onChange={onChange} />
    <span className="slider"></span>
  </label>
);

const ClickableRow = ({ label, desc, onClick }) => (
  <div className="setting-row clickable-row" onClick={onClick}>
    <div className="setting-info">
      <span className="setting-label">{label}</span>
      {desc && <span className="setting-desc">{desc}</span>}
    </div>
    <ChevronRight size={18} className="chevron-icon" />
  </div>
);

const SettingsPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAdminAuth();

  const [darkMode, setDarkMode] = useState(false);
  const [loadAlerts, setLoadAlerts] = useState(true);
  const [paymentNotif, setPaymentNotif] = useState(true);
  const [complianceNotif, setComplianceNotif] = useState(true);
  const [onboardingNotif, setOnboardingNotif] = useState(true);
  const [twoFactorAuth, setTwoFactorAuth] = useState(true);
  const [lastChangedLabel, setLastChangedLabel] = useState('Not changed yet');
  const [activeSessionsCount, setActiveSessionsCount] = useState(0);

  const [paymentConfig, setPaymentConfig] = useState({ platformFeePercent: 5.0, instantPayoutFeePercent: 1.5, minPayoutAmount: 50, payoutSchedule: 'Weekly' });
  const [fleetConfig, setFleetConfig] = useState({ maxTruckAgeYears: 12, serviceIntervalMiles: 15000, minFuelAlertPercent: 25, requireDailyInspection: true });
  const [integrations, setIntegrations] = useState({ loadBoardSync: true, eldProvider: 'KeepTruckin / Motive', stripeWebhookActive: true, gpsTrackingEnabled: true });
  const [complianceRules, setComplianceRules] = useState({ cdlExpiryWarningDays: 30, insuranceExpiryWarningDays: 30, requireW9: true, requireMcAuthority: true });

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwError, setPwError] = useState('');

  const [showSessionsModal, setShowSessionsModal] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [businessModal, setBusinessModal] = useState(null); // 'paymentConfig' | 'fleetConfig' | 'integrations' | 'complianceRules'
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getSettings()
      .then((res) => {
        if (cancelled) return;
        const s = res.settings || res;
        if (s.appearance) {
          const dm = Boolean(s.appearance.darkMode);
          setDarkMode(dm);
          document.body.classList.toggle('dark-theme', dm);
          try {
            localStorage.setItem('eventus_admin_dark_mode', String(dm));
          } catch {
            // Ignore storage errors
          }
        }
        if (s.notifications) {
          setLoadAlerts(Boolean(s.notifications.loadAlerts));
          setPaymentNotif(Boolean(s.notifications.paymentNotif));
          setComplianceNotif(Boolean(s.notifications.complianceNotif));
          setOnboardingNotif(Boolean(s.notifications.onboardingNotif));
        }
        if (s.security) {
          setTwoFactorAuth(Boolean(s.security.twoFactorAuth));
          if (s.security.lastChangedLabel) setLastChangedLabel(s.security.lastChangedLabel);
          if (typeof s.security.activeSessionsCount === 'number') setActiveSessionsCount(s.security.activeSessionsCount);
        }
        if (s.paymentConfig) setPaymentConfig(s.paymentConfig);
        if (s.fleetConfig) setFleetConfig(s.fleetConfig);
        if (s.integrations) setIntegrations(s.integrations);
        if (s.complianceRules) setComplianceRules(s.complianceRules);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const persistSettingPatch = async (patch, label) => {
    if (!isAuthenticated) return;
    try {
      await adminApi.updateSettings(patch);
      if (label) setFeedback(`${label} saved`);
    } catch (err) {
      setFeedback(err.message || 'Failed to update settings');
    }
  };

  const handleToggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.body.classList.toggle('dark-theme', next);
    try {
      localStorage.setItem('eventus_admin_dark_mode', String(next));
    } catch {
      // Ignore storage errors
    }
    persistSettingPatch({ darkMode: next }, 'Appearance');
  };

  const handleOpenSessions = async () => {
    setShowSessionsModal(true);
    if (!isAuthenticated) return;
    try {
      const res = await adminApi.getSessions();
      setSessions(res.sessions || []);
      setActiveSessionsCount((res.sessions || []).length);
    } catch {
      // Ignore
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      const res = await adminApi.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
      setActiveSessionsCount(res.remainingSessions ?? Math.max(0, activeSessionsCount - 1));
      setFeedback(res.message || 'Session revoked');
    } catch (err) {
      setFeedback(err.message || 'Failed to revoke session');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('New password and confirmation do not match');
      return;
    }
    try {
      await adminApi.changePassword(pwForm.currentPassword, pwForm.newPassword);
      setShowPasswordModal(false);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setLastChangedLabel('Changed today');
      setFeedback('Password updated successfully');
    } catch (err) {
      setPwError(err.message || 'Password update failed');
    }
  };

  const handleSaveBusinessSection = async (e) => {
    e.preventDefault();
    if (!businessModal) return;
    const sectionMap = {
      paymentConfig: { paymentConfig },
      fleetConfig: { fleetConfig },
      integrations: { integrations },
      complianceRules: { complianceRules },
    };
    await persistSettingPatch(sectionMap[businessModal], 'Business configuration');
    setBusinessModal(null);
  };

  return (
    <>
      <div className="settings-page fade-in">
        <div className="settings-header">
          <h2 className="settings-title">System Settings</h2>
          <p className="settings-subtitle">Manage system preferences and configurations</p>
        </div>

        {feedback && (
          <div className="admin-feedback-banner">
            <span>{feedback}</span>
            <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
          </div>
        )}

        <div className="settings-section">
          <div className="section-header">
            <Sun size={20} className="section-icon" />
            <h3 className="section-title">Appearance</h3>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <span className="setting-label">Dark Mode</span>
              <span className="setting-desc">Switch between light and dark theme</span>
            </div>
            <Toggle checked={darkMode} onChange={handleToggleDarkMode} />
          </div>
        </div>

        <div className="settings-section">
          <div className="section-header">
            <Bell size={20} className="section-icon" />
            <h3 className="section-title">Notification Preferences</h3>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <span className="setting-label">Load Alerts</span>
              <span className="setting-desc">New loads, status changes, issues</span>
            </div>
            <Toggle checked={loadAlerts} onChange={() => { const n = !loadAlerts; setLoadAlerts(n); persistSettingPatch({ loadAlerts: n }, 'Load alerts'); }} />
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <span className="setting-label">Payment Notifications</span>
              <span className="setting-desc">Payouts, invoices, disputes</span>
            </div>
            <Toggle checked={paymentNotif} onChange={() => { const n = !paymentNotif; setPaymentNotif(n); persistSettingPatch({ paymentNotif: n }, 'Payment notifications'); }} />
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <span className="setting-label">Compliance Alerts</span>
              <span className="setting-desc">Expirations, violations, renewals</span>
            </div>
            <Toggle checked={complianceNotif} onChange={() => { const n = !complianceNotif; setComplianceNotif(n); persistSettingPatch({ complianceNotif: n }, 'Compliance alerts'); }} />
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <span className="setting-label">Onboarding Applications</span>
              <span className="setting-desc">New applications, status changes</span>
            </div>
            <Toggle checked={onboardingNotif} onChange={() => { const n = !onboardingNotif; setOnboardingNotif(n); persistSettingPatch({ onboardingNotif: n }, 'Onboarding notifications'); }} />
          </div>
        </div>

        <div className="settings-section">
          <div className="section-header">
            <Shield size={20} className="section-icon" />
            <h3 className="section-title">Security Settings</h3>
          </div>
          <ClickableRow label="Change Password" desc={lastChangedLabel} onClick={() => { setPwError(''); setShowPasswordModal(true); }} />
          <div className="setting-row">
            <div className="setting-info">
              <span className="setting-label">Two-Factor Authentication</span>
              <span className="setting-desc">Extra security for admin accounts</span>
            </div>
            <Toggle checked={twoFactorAuth} onChange={() => { const n = !twoFactorAuth; setTwoFactorAuth(n); persistSettingPatch({ twoFactorAuth: n }, 'Two-factor authentication'); }} />
          </div>
          <ClickableRow label="Session Management" desc={`${activeSessionsCount} active sessions`} onClick={handleOpenSessions} />
        </div>

        <div className="settings-section">
          <div className="section-header">
            <Users size={20} className="section-icon" />
            <h3 className="section-title">Role Permissions</h3>
          </div>
          <ClickableRow label="Manage User Roles" desc="Assign and modify user permissions" onClick={() => navigate('/roles')} />
        </div>

        <h4 className="business-group-label">Business</h4>
        <div className="settings-section">
          <ClickableRow label="Payment Settings" desc={`Platform fee ${paymentConfig.platformFeePercent}% • Instant ${paymentConfig.instantPayoutFeePercent}%`} onClick={() => setBusinessModal('paymentConfig')} />
          <ClickableRow label="Fleet Configuration" desc={`Service every ${fleetConfig.serviceIntervalMiles.toLocaleString()} mi`} onClick={() => setBusinessModal('fleetConfig')} />
          <ClickableRow label="Integrations" desc={`ELD: ${integrations.eldProvider}`} onClick={() => setBusinessModal('integrations')} />
          <ClickableRow label="Compliance Rules" desc={`CDL warning: ${complianceRules.cdlExpiryWarningDays} days prior`} onClick={() => setBusinessModal('complianceRules')} />
        </div>

        <button className="btn-signout-large" onClick={logout}>
          <LogOut size={20} /> Sign Out
        </button>
      </div>

      {showPasswordModal && (
        <div className="modal-overlay" onClick={() => setShowPasswordModal(false)}>
          <div className="edit-modal password-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Change Password</h2>
            </div>
            {pwError && <div className="admin-error-banner">{pwError}</div>}
            <form className="modal-form" onSubmit={handleChangePassword}>
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>New Password</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Confirm Password</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  required
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-modal-cancel" onClick={() => setShowPasswordModal(false)}>Cancel</button>
                <button type="submit" className="btn-modal-save btn-modal-update">
                  <Save size={18} /> Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSessionsModal && (
        <div className="admin-modal-overlay" onClick={() => setShowSessionsModal(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Active Admin Sessions ({sessions.length})</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>Revoke any unrecognized browser or device session</p>
              </div>
              <button className="admin-modal-close" onClick={() => setShowSessionsModal(false)}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {sessions.length === 0 ? (
                <p style={{ color: '#64748B', fontSize: '0.9rem' }}>No active sessions retrieved.</p>
              ) : (
                sessions.map((s) => (
                  <div key={s.sessionId} className="session-list-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '10px' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                        {s.deviceName} {s.isCurrent ? '(Current)' : ''}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Session: {s.sessionId}</div>
                    </div>
                    {!s.isCurrent && (
                      <button className="admin-btn-danger" onClick={() => handleRevokeSession(s.sessionId)}>
                        Revoke
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {businessModal && (
        <div className="admin-modal-overlay" onClick={() => setBusinessModal(null)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>
                {businessModal === 'paymentConfig' && 'Payment Settings'}
                {businessModal === 'fleetConfig' && 'Fleet Configuration'}
                {businessModal === 'integrations' && 'Integrations'}
                {businessModal === 'complianceRules' && 'Compliance Rules'}
              </h3>
              <button className="admin-modal-close" onClick={() => setBusinessModal(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveBusinessSection}>
              {businessModal === 'paymentConfig' && (
                <>
                  <div className="admin-modal-field">
                    <label>Platform Fee (%)</label>
                    <input type="number" step="0.1" value={paymentConfig.platformFeePercent} onChange={(e) => setPaymentConfig({ ...paymentConfig, platformFeePercent: Number(e.target.value) })} />
                  </div>
                  <div className="admin-modal-field">
                    <label>Instant Payout Fee (%)</label>
                    <input type="number" step="0.1" value={paymentConfig.instantPayoutFeePercent} onChange={(e) => setPaymentConfig({ ...paymentConfig, instantPayoutFeePercent: Number(e.target.value) })} />
                  </div>
                  <div className="admin-modal-field">
                    <label>Payout Schedule</label>
                    <select value={paymentConfig.payoutSchedule} onChange={(e) => setPaymentConfig({ ...paymentConfig, payoutSchedule: e.target.value })}>
                      <option value="Daily">Daily</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Bi-weekly">Bi-weekly</option>
                    </select>
                  </div>
                </>
              )}
              {businessModal === 'fleetConfig' && (
                <>
                  <div className="admin-modal-field">
                    <label>Service Interval (miles)</label>
                    <input type="number" value={fleetConfig.serviceIntervalMiles} onChange={(e) => setFleetConfig({ ...fleetConfig, serviceIntervalMiles: Number(e.target.value) })} />
                  </div>
                  <div className="admin-modal-field">
                    <label>Low Fuel Alert Threshold (%)</label>
                    <input type="number" min="5" max="90" value={fleetConfig.minFuelAlertPercent} onChange={(e) => setFleetConfig({ ...fleetConfig, minFuelAlertPercent: Number(e.target.value) })} />
                  </div>
                </>
              )}
              {businessModal === 'integrations' && (
                <>
                  <div className="admin-modal-field">
                    <label>ELD Provider</label>
                    <input type="text" value={integrations.eldProvider} onChange={(e) => setIntegrations({ ...integrations, eldProvider: e.target.value })} />
                  </div>
                  <div className="admin-modal-field">
                    <label>GPS Tracking Enabled</label>
                    <select value={String(integrations.gpsTrackingEnabled)} onChange={(e) => setIntegrations({ ...integrations, gpsTrackingEnabled: e.target.value === 'true' })}>
                      <option value="true">Enabled</option>
                      <option value="false">Disabled</option>
                    </select>
                  </div>
                </>
              )}
              {businessModal === 'complianceRules' && (
                <>
                  <div className="admin-modal-field">
                    <label>CDL Expiry Warning Window (days)</label>
                    <input type="number" value={complianceRules.cdlExpiryWarningDays} onChange={(e) => setComplianceRules({ ...complianceRules, cdlExpiryWarningDays: Number(e.target.value) })} />
                  </div>
                  <div className="admin-modal-field">
                    <label>Insurance Expiry Warning Window (days)</label>
                    <input type="number" value={complianceRules.insuranceExpiryWarningDays} onChange={(e) => setComplianceRules({ ...complianceRules, insuranceExpiryWarningDays: Number(e.target.value) })} />
                  </div>
                </>
              )}
              <div className="admin-modal-footer">
                <button type="button" className="admin-btn-secondary" onClick={() => setBusinessModal(null)}>Cancel</button>
                <button type="submit" className="admin-btn-primary">Save Configuration</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default SettingsPage;
