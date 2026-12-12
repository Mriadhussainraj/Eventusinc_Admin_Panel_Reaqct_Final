import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  Search, CheckCircle2, AlertCircle, AlertTriangle,
  MapPin, Mail, Phone, Calendar, User, 
  Briefcase, Truck, RotateCcw,
  UserCheck, FileText, Download
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Applications.css';

const Applications = () => {
  const { isAuthenticated } = useAdminAuth();
  const [apps, setApps] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [typeFilter, setTypeFilter] = useState('All Types');
  const [feedback, setFeedback] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const fetchApplications = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getApplications({ search, status: statusFilter, type: typeFilter })
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.applications)) setApps(res.applications);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, search, statusFilter, typeFilter, reloadTick]);

  const handleApprove = async (app) => {
    const key = app.applicationCode || app.id;
    if (isAuthenticated) {
      try {
        const res = await adminApi.approveApplication(key);
        setFeedback(res.message || `Application ${key} approved`);
        await fetchApplications();
        return;
      } catch (err) {
        setFeedback(err.message || 'Approval failed');
        return;
      }
    }
    setApps(prev => prev.map(a => a.id === app.id ? { ...a, status: 'Approved', rejectionReason: undefined } : a));
  };

  const handleReject = async (app) => {
    const key = app.applicationCode || app.id;
    if (isAuthenticated) {
      try {
        const res = await adminApi.rejectApplication(key, 'Incomplete or non-compliant documentation');
        setFeedback(res.message || `Application ${key} rejected`);
        await fetchApplications();
        return;
      } catch (err) {
        setFeedback(err.message || 'Rejection failed');
        return;
      }
    }
    setApps(prev => prev.map(a => a.id === app.id ? { ...a, status: 'Rejected', rejectionReason: 'Manually Rejected' } : a));
  };

  const handleRequestDocs = async (app) => {
    const key = app.applicationCode || app.id;
    const missing = (app.docs || []).filter(d => !d.verified).map(d => d.name);
    if (isAuthenticated) {
      try {
        const res = await adminApi.requestApplicationDocuments(key, {
          requestedDocuments: missing,
          message: missing.length ? `Please upload: ${missing.join(', ')}` : 'Please upload updated compliance files',
        });
        setFeedback(res.message || `Document request sent for ${key}`);
        await fetchApplications();
        return;
      } catch (err) {
        setFeedback(err.message || 'Request failed');
        return;
      }
    }
    setFeedback(`Document request queued for ${app.name}`);
  };

  const handleReevaluate = async (app) => {
    const key = app.applicationCode || app.id;
    if (isAuthenticated) {
      try {
        const res = await adminApi.reevaluateApplication(key);
        setFeedback(res.message || `Application ${key} moved to Pending Review`);
        await fetchApplications();
        return;
      } catch (err) {
        setFeedback(err.message || 'Re-evaluate failed');
        return;
      }
    }
    setApps(prev => prev.map(a => a.id === app.id ? { ...a, status: 'Pending Review', rejectionReason: undefined } : a));
  };

  const stats = useMemo(() => ({
    total: apps.length,
    pendingReview: apps.filter(a => a.status === 'Pending Review').length,
    pendingDocs: apps.filter(a => a.status === 'Pending Documents').length,
    approved: apps.filter(a => a.status === 'Approved').length
  }), [apps]);

  const filteredApps = apps.filter(app => {
    const matchesSearch = app.name.toLowerCase().includes(search.toLowerCase()) ||
      app.company.toLowerCase().includes(search.toLowerCase()) ||
      app.email.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'All Status' || app.status === statusFilter;
    const matchesType = typeFilter === 'All Types' || app.type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  return (
    <div className="applications-page fade-in">
      <div className="applications-header">
        <h2 className="applications-title">Onboarding Applications</h2>
        <p className="applications-subtitle">Review and approve new owner operator and driver applications</p>
      </div>

      {feedback && (
        <div className="admin-feedback-banner">
          <span>{feedback}</span>
          <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
        </div>
      )}

      {/* Alert Banner */}
      <div className="alert-banner">
        <div className="alert-icon-box"><AlertTriangle size={22} /></div>
        <div className="alert-content">
          <span className="alert-title">{stats.pendingReview} applications pending review</span>
          <span className="alert-text">Please review and take action on pending applications to keep the onboarding process moving.</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="applications-stats-grid">
        <div className="app-stat-card">
          <div className="app-stat-info">
            <span className="app-stat-label">Total Applications</span>
            <span className="app-stat-val">{stats.total}</span>
          </div>
          <div className="app-stat-icon-box icon-blue-app"><FileText size={22} /></div>
        </div>
        <div className="app-stat-card">
          <div className="app-stat-info">
            <span className="app-stat-label">Pending Review</span>
            <span className="app-stat-val">{stats.pendingReview}</span>
          </div>
          <div className="app-stat-icon-box icon-orange-app"><AlertCircle size={22} /></div>
        </div>
        <div className="app-stat-card">
          <div className="app-stat-info">
            <span className="app-stat-label">Pending Docs</span>
            <span className="app-stat-val">{stats.pendingDocs}</span>
          </div>
          <div className="app-stat-icon-box icon-cyan-app"><Download size={22} /></div>
        </div>
        <div className="app-stat-card">
          <div className="app-stat-info">
            <span className="app-stat-label">Approved</span>
            <span className="app-stat-val">{stats.approved}</span>
          </div>
          <div className="app-stat-icon-box icon-green-app"><UserCheck size={22} /></div>
        </div>
      </div>

      {/* Filters */}
      <div className="applications-filters">
        <div className="app-search-box">
          <Search size={18} color="#94A3B8" />
          <input type="text" placeholder="Search by name, company, or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="app-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option>All Status</option>
          <option>Pending Review</option>
          <option>Pending Documents</option>
          <option>Approved</option>
          <option>Rejected</option>
        </select>
        <select className="app-filter-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option>All Types</option>
          <option>Owner Operator</option>
          <option>Driver</option>
        </select>
      </div>

      {/* Application Cards */}
      <div className="applications-list">
        {filteredApps.length === 0 ? (
          <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.92rem', background: 'var(--surface)', border: '1px solid var(--border-subtle)', borderRadius: '16px' }}>
            No onboarding applications found
          </div>
        ) : (
          filteredApps.map(app => (
            <div className="application-card" key={app.id || app.applicationCode}>
              {/* Header */}
              <div className="app-card-header">
                <div className="app-profile-box">
                  <div className={`app-avatar ${app.cls}`}>{app.init}</div>
                  <div className="app-details-col">
                    <div className="app-name-row">
                      <span className="app-name">{app.name}</span>
                      <StatusBadge status={app.status}>{app.status}</StatusBadge>
                    </div>
                    <div className="app-meta-row">
                      <span className="app-meta-item"><Briefcase size={13} /> {app.type}</span>
                      <span className="app-meta-item"><Truck size={13} /> {app.company}</span>
                      <span className="app-meta-item"><Calendar size={13} /> Applied {app.date}</span>
                    </div>
                    <div className="app-meta-row">
                      <span className="app-meta-item"><MapPin size={13} /> {app.loc}</span>
                      <span className="app-meta-item"><Mail size={13} /> {app.email}</span>
                      <span className="app-meta-item"><Phone size={13} /> {app.phone}</span>
                    </div>
                  </div>
                </div>
                <div className="app-actions">
                  {app.status === 'Pending Review' && (
                    <>
                      <button className="btn-approve" onClick={() => handleApprove(app)}>Approve</button>
                      <button className="btn-reject" onClick={() => handleReject(app)}>Reject</button>
                    </>
                  )}
                  {app.status === 'Pending Documents' && (
                    <button className="btn-request" onClick={() => handleRequestDocs(app)}>
                      <FileText size={14} /> Request Documents
                    </button>
                  )}
                  {(app.status === 'Approved' || app.status === 'Rejected') && (
                    <button className="btn-outline" onClick={() => handleReevaluate(app)}>
                      <RotateCcw size={14} /> Re-evaluate
                    </button>
                  )}
                </div>
              </div>

              {/* Metrics */}
              <div className="app-metrics-grid">
                <div className="app-metric-item">
                  <span className="app-metric-label">Experience</span>
                  <span className="app-metric-val">{app.exp}</span>
                </div>
                {app.drivers !== null && (
                  <div className="app-metric-item">
                    <span className="app-metric-label">Drivers</span>
                    <span className="app-metric-val"><User size={14} color="#3B82F6" /> {app.drivers}</span>
                  </div>
                )}
                {app.trucks !== null && (
                  <div className="app-metric-item">
                    <span className="app-metric-label">Trucks</span>
                    <span className="app-metric-val"><Truck size={14} color="#F97316" /> {app.trucks}</span>
                  </div>
                )}
                <div className="app-metric-item">
                  <span className="app-metric-label">CDL Number</span>
                  <span className="app-metric-val">{app.cdl}</span>
                </div>
              </div>

              {/* Documents */}
              <div className="app-docs-section">
                <span className="app-section-label">Required Documents</span>
                <div className="app-docs-list">
                  {app.docs.map((doc, idx) => (
                    <div key={idx} className={`doc-pill ${doc.verified ? 'doc-verified' : 'doc-missing'}`}>
                      {doc.verified ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                      {doc.name}
                    </div>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div className="app-text-block">
                <span className="app-section-label">Notes</span>
                <div className="text-block-content">{app.notes}</div>
              </div>

              {/* Rejection */}
              {app.rejectionReason && (
                <div className="rejection-reason">
                  <div className="rejection-title">Rejection Reason</div>
                  <div className="rejection-text">{app.rejectionReason}</div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Applications;
