import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, BadgeCheck, MessageSquare, Ban, CheckCircle,
  Truck, Package, CheckCircle2, DollarSign,
  FileText, Download, MapPin, X
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './OwnerDetails.css';

const OwnerDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAdminAuth();

  const [owner, setOwner] = useState(null);
  const [docs, setDocs] = useState([]);
  const [loadedId, setLoadedId] = useState(null);
  const [showMsgModal, setShowMsgModal] = useState(false);
  const [msgText, setMsgText] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !id) return;
    let cancelled = false;
    adminApi
      .getOwnerDetails(id)
      .then((res) => {
        if (cancelled) return;
        if (res.owner) {
          const o = res.owner;
          setOwner({
            ...o,
            company: o.company || o.details?.companyName,
            drivers: o.activeDrivers || [],
            earnings: o.earningsOverview || [],
          });
          setDocs(Array.isArray(o.uploadedDocuments) ? o.uploadedDocuments : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOwner(null);
          setDocs([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedId(id);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, id]);

  const loading = Boolean(isAuthenticated && id && loadedId !== id);

  const handleToggleStatus = async () => {
    if (!owner) return;
    const nextStatus = owner.status === 'Suspended' ? 'Active' : 'Suspended';
    try {
      const res = await adminApi.updateOwnerStatus(owner.slug || id, nextStatus);
      setOwner((prev) => (prev ? { ...prev, status: res.owner?.status || nextStatus } : prev));
      setFeedback(res.message || `Account updated to ${nextStatus}`);
    } catch (err) {
      setFeedback(err.message || 'Failed to update status');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!msgText.trim() || !owner) return;
    try {
      const res = await adminApi.messageOwner(owner.slug || id, msgText.trim());
      setFeedback(res.message || `Message sent to ${owner.name}`);
      setMsgText('');
      setShowMsgModal(false);
    } catch (err) {
      setFeedback(err.message || 'Failed to send message');
    }
  };

  const handleDownloadDoc = async (doc) => {
    if (!owner) return;
    const ownerRef = owner.slug || id;
    const docRef = doc.docCode || doc.id;
    try {
      await adminApi.downloadFile(
        `/admin/owners/${encodeURIComponent(ownerRef)}/documents/${encodeURIComponent(docRef)}/download`,
        `${docRef}-${ownerRef}.txt`
      );
      setFeedback(`Downloaded ${doc.name}`);
    } catch (err) {
      setFeedback(err.message || 'Download failed');
    }
  };

  if (loading) {
    return (
      <div className="fade-in" style={{ padding: '2rem', color: '#64748B' }}>
        Loading operator details...
      </div>
    );
  }

  if (!owner) {
    return (
      <div className="fade-in" style={{ padding: '2rem' }}>
        <h2>Operator not found</h2>
        <button onClick={() => navigate('/owners')} className="btn-outline">Go Back</button>
      </div>
    );
  }

  return (
    <>
      <div className="owner-details-page fade-in">
        <button onClick={() => navigate('/owners')} className="back-link">
          <ArrowLeft size={16} /> Back to Owner Operators
        </button>

        {feedback && (
          <div className="admin-feedback-banner">
            <span>{feedback}</span>
            <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
          </div>
        )}

        {/* Hero Profile */}
        <div className="profile-card">
          <div className="profile-left">
            <div className="profile-avatar-large">{owner.init}</div>
            <div className="profile-info">
              <div className="profile-name-row">
                <span className="profile-name">{owner.name}</span>
                {owner.status === 'Active' && <BadgeCheck size={18} color="#10B981" />}
              </div>
              <span className="profile-company">{owner.company}</span>
              <div className="profile-meta-row">
                <span className="profile-meta-item"><MapPin size={12} /> {owner.loc}</span>
                <span className="profile-meta-item">Joined {owner.join}</span>
                <span className="profile-rating">★ {owner.rating}</span>
              </div>
            </div>
          </div>
          <div className="profile-right">
            <StatusBadge status={owner.status}>{owner.status}</StatusBadge>
            <button className="btn-outline" onClick={() => setShowMsgModal(true)}>
              <MessageSquare size={16} /> Message Owner
            </button>
            <button
              className={owner.status === 'Suspended' ? 'btn-outline' : 'btn-danger'}
              onClick={handleToggleStatus}
            >
              {owner.status === 'Suspended' ? (
                <><CheckCircle size={16} /> Activate Account</>
              ) : (
                <><Ban size={16} /> Suspend Account</>
              )}
            </button>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="od-stats-grid">
          <div className="od-stat-card">
            <div className="od-stat-header"><div className="icon-blue" style={{padding: '4px', borderRadius: '6px'}}><Truck size={14}/></div> Active Drivers</div>
            <div className="od-stat-val">{owner.kpi.drivers}</div>
          </div>
          <div className="od-stat-card">
            <div className="od-stat-header"><div className="icon-green" style={{padding: '4px', borderRadius: '6px'}}><Package size={14}/></div> Active Loads</div>
            <div className="od-stat-val">{owner.kpi.loads}</div>
          </div>
          <div className="od-stat-card">
            <div className="od-stat-header"><div className="icon-gold" style={{padding: '4px', borderRadius: '6px'}}><CheckCircle2 size={14}/></div> Completed</div>
            <div className="od-stat-val">{owner.kpi.completed}</div>
          </div>
          <div className="od-stat-card">
            <div className="od-stat-header"><div className="icon-purple" style={{padding: '4px', borderRadius: '6px'}}><DollarSign size={14}/></div> Total Revenue</div>
            <div className="od-stat-val">{owner.kpi.rev}</div>
          </div>
        </div>

        {/* 2-Column Info Data */}
        <div className="info-2col-grid">
          <div className="section-card">
            <div className="section-title">Company Information</div>
            <div className="data-row"><span className="data-label">Company Name</span><span className="data-val">{owner.company || '-'}</span></div>
            <div className="data-row"><span className="data-label">MC Number</span><span className="data-val">{owner.details?.mc || '-'}</span></div>
            <div className="data-row"><span className="data-label">DOT Number</span><span className="data-val">{owner.details?.dot || '-'}</span></div>
            <div className="data-row"><span className="data-label">EIN</span><span className="data-val">{owner.details?.ein || '-'}</span></div>
            <div className="data-row"><span className="data-label">Email</span><span className="data-val">{owner.details?.email || '-'}</span></div>
            <div className="data-row"><span className="data-label">Phone</span><span className="data-val">{owner.details?.phone || '-'}</span></div>
          </div>
          
          <div className="section-card">
            <div className="section-title">Compliance &amp; Insurance</div>
            <div className="data-row"><span className="data-label">Compliance Status</span><span className="data-val val-green">{owner.compliance.status}</span></div>
            <div className="data-row"><span className="data-label">Insurance Status</span><span className="data-val val-green">{owner.compliance.ins}</span></div>
            <div className="data-row"><span className="data-label">Insurance Expiry</span><span className="data-val">{owner.compliance.exp}</span></div>
            <div className="data-row"><span className="data-label">Last Active</span><span className="data-val">{owner.compliance.last}</span></div>
          </div>
        </div>

        {/* Active Drivers Table */}
        <div className="section-card" style={{ marginBottom: '2rem' }}>
          <div className="section-title">Active Drivers ({owner.drivers.length})</div>
          <div className="dr-table-header">
            <div>Driver</div>
            <div>Status</div>
            <div>Completed Loads</div>
          </div>
          <div>
            {owner.drivers.length === 0 ? (
              <div style={{ padding: '1.5rem 0', textAlign: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
                No drivers assigned yet
              </div>
            ) : (
              owner.drivers.map((dr, i) => (
                <div key={dr.id || i} className="dr-row">
                  <div className="dr-identity">
                    <div className="dr-avatar">{dr.init}</div>
                    <span className="dr-name">{dr.name}</span>
                  </div>
                  <div><StatusBadge status={dr.status}>{dr.status}</StatusBadge></div>
                  <div className="dr-num">{dr.completed}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Earnings Overview */}
        <div className="section-card" style={{ marginBottom: '2rem' }}>
          <div className="section-title">Earnings Overview</div>
          <div className="earn-block-flex">
            {owner.earnings.length === 0 ? (
              <div style={{ width: '100%', padding: '1.5rem 0', textAlign: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
                No earnings recorded yet
              </div>
            ) : (
              owner.earnings.map((e, i) => (
                <div key={i} className="earn-box">
                  <span className="earn-month">{e.m}</span>
                  <span className="earn-val">{e.v}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Uploaded Documents */}
        <div className="section-card">
          <div className="section-title">Uploaded Documents</div>
          <div>
            {docs.length === 0 ? (
              <div style={{ padding: '1.5rem 0', textAlign: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
                No uploaded documents
              </div>
            ) : (
              docs.map((doc, i) => (
                <div key={doc.id || doc.docCode || i} className="doc-row">
                  <div className="doc-left">
                    <div className="doc-icon-box"><FileText size={20} /></div>
                    <div className="doc-info">
                      <span className="doc-title">{doc.name}</span>
                      <span className="doc-date">Uploaded: {doc.date}</span>
                    </div>
                  </div>
                  <div className="doc-right">
                    <span className="doc-status">{doc.status}</span>
                    <button className="doc-dl-btn" onClick={() => handleDownloadDoc(doc)} title="Download document">
                      <Download size={18} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {showMsgModal && (
        <div className="admin-modal-overlay" onClick={() => setShowMsgModal(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Message {owner.name}</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>Delivers directly to Owner Mobile App inbox</p>
              </div>
              <button className="admin-modal-close" onClick={() => setShowMsgModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSendMessage}>
              <div className="admin-modal-field">
                <label>Message</label>
                <textarea
                  rows="4"
                  placeholder="Write message to owner operator..."
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  required
                />
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="admin-btn-secondary" onClick={() => setShowMsgModal(false)}>Cancel</button>
                <button type="submit" className="admin-btn-primary">Send Message</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default OwnerDetails;
