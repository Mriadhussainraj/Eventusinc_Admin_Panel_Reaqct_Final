import React, { useState, useEffect, useCallback } from 'react';
import {
  Search, Download, ShieldCheck, Clock, FileWarning, X, Upload, Lock, Trash2
} from 'lucide-react';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Compliance.css';

const Compliance = () => {
  const { isAuthenticated } = useAdminAuth();
  const [data, setData] = useState([]);
  const [expiryAlerts, setExpiryAlerts] = useState([]);
  const [stats, setStats] = useState({ fullyCompliant: 0, warnings: 0, nonCompliant: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [reviewModal, setReviewModal] = useState(null);
  const [expiryInput, setExpiryInput] = useState('');
  const [rejectionInput, setRejectionInput] = useState('');
  const [secureDocs, setSecureDocs] = useState([]);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('compliance');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadingVault, setUploadingVault] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const fetchCompliance = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getCompliance({ search: searchTerm, status: statusFilter })
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.compliance)) setData(res.compliance);
        if (Array.isArray(res.expiryAlerts)) setExpiryAlerts(res.expiryAlerts);
        if (res.stats) setStats(res.stats);
      })
      .catch(() => {});
    adminApi
      .getDocuments()
      .then((res) => {
        if (!cancelled && Array.isArray(res.documents)) setSecureDocs(res.documents);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, searchTerm, statusFilter, reloadTick]);

  const handleVaultUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      setFeedback('Please choose a PDF, JPG, PNG, or WEBP file (max 10MB).');
      return;
    }
    setUploadingVault(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('title', uploadTitle.trim() || uploadFile.name);
      formData.append('category', uploadCategory);
      const res = await adminApi.uploadDocument(formData);
      setFeedback(res.message || 'Private document uploaded securely');
      setUploadTitle('');
      setUploadFile(null);
      setVaultModalOpen(false);
      fetchCompliance();
    } catch (err) {
      setFeedback(err.message || 'Secure upload failed');
    } finally {
      setUploadingVault(false);
    }
  };

  const handleExport = async () => {
    if (isAuthenticated) {
      try {
        await adminApi.downloadFile(
          `/admin/compliance/export?search=${encodeURIComponent(searchTerm)}&status=${encodeURIComponent(statusFilter)}`,
          'compliance_report.csv'
        );
        setFeedback('Exported compliance_report.csv');
        return;
      } catch (err) {
        setFeedback(err.message || 'Export failed');
        return;
      }
    }
    const headers = 'Driver ID,Driver Name,CDL,Insurance,Medical,Drug Test,Overall';
    const lines = data.map((r) => [r.id, r.name, r.cdl, r.ins, r.med, r.drug, r.overall].join(','));
    const blob = new Blob([[headers, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'compliance_report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOpenReview = async (row, docKey, label, currentDot) => {
    const matchedDoc = (row.documents || []).find(
      (d) =>
        String(d.category || '').toLowerCase() === docKey.toLowerCase() ||
        String(d.type || '').toLowerCase() === label.toLowerCase()
    ) || null;
    setExpiryInput(matchedDoc?.expiryDate && matchedDoc.expiryDate !== 'N/A' ? matchedDoc.expiryDate : 'Dec 31, 2027');
    setRejectionInput(matchedDoc?.rejectionReason || '');
    setReviewModal({ driver: row, docKey, label, current: currentDot, doc: matchedDoc });
    if (!isAuthenticated) return;
    try {
      const res = await adminApi.getDriverComplianceDoc(row.driverCode || row.id, docKey);
      if (res.document) {
        setExpiryInput(res.document.expiryDate && res.document.expiryDate !== 'N/A' ? res.document.expiryDate : 'Dec 31, 2027');
        setRejectionInput(res.document.rejectionReason || '');
        setReviewModal((prev) => (prev ? { ...prev, doc: res.document } : prev));
      }
    } catch {
      // Optional detail fetch fallback
    }
  };

  const handleUpdateDoc = async (driverRow, docKey, nextAction) => {
    if (!isAuthenticated) return;
    if (nextAction === 'reject' && !rejectionInput.trim()) {
      setFeedback('Please enter a rejection reason before rejecting a document');
      return;
    }
    try {
      const res = await adminApi.updateDriverComplianceDoc(driverRow.driverCode || driverRow.id, docKey, {
        action: nextAction,
        expiryDate: expiryInput.trim() || undefined,
        rejectionReason: nextAction === 'reject' ? rejectionInput.trim() : undefined,
        note: rejectionInput.trim() || undefined,
      });
      setFeedback(res.message || 'Compliance document updated');
      setReviewModal(null);
      await fetchCompliance();
    } catch (err) {
      setFeedback(err.message || 'Update failed');
    }
  };

  const filteredData = data.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) || item.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All Status' || item.overall === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getDotClass = (status) => {
    if (status === 'Success') return 'dot-success';
    if (status === 'Warning') return 'dot-warning';
    return 'dot-danger';
  };

  const getPillClass = (status) => {
    if (status === 'Compliant') return 'pill-compliant';
    if (status === 'Warning') return 'pill-warning';
    return 'pill-danger';
  };

  return (
    <>
      <div className="compliance-page fade-in">
        <div className="compliance-header">
          <div className="compliance-title-group">
            <h2 className="compliance-title">Compliance Monitoring</h2>
            <p className="compliance-subtitle">Track driver and fleet compliance status</p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button className="btn-export" onClick={() => setVaultModalOpen(true)}>
              <Lock size={16} /> Secure Upload
            </button>
            <button className="btn-export" onClick={handleExport}>
              <Download size={18} /> Export Report
            </button>
          </div>
        </div>

        {feedback && (
          <div className="admin-feedback-banner">
            <span>{feedback}</span>
            <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
          </div>
        )}

        <div className="compliance-stats-grid">
          <div className="comp-stat-card">
            <div className="comp-stat-icon-box comp-icon-success">
              <ShieldCheck size={24} />
            </div>
            <div className="comp-stat-text-box">
              <span className="comp-stat-val">{stats.fullyCompliant ?? 0}</span>
              <span className="comp-stat-label">Fully Compliant</span>
            </div>
          </div>
          <div className="comp-stat-card">
            <div className="comp-stat-icon-box comp-icon-warning">
              <Clock size={24} />
            </div>
            <div className="comp-stat-text-box">
              <span className="comp-stat-val">{stats.warnings ?? 0}</span>
              <span className="comp-stat-label">Warnings</span>
            </div>
          </div>
          <div className="comp-stat-card">
            <div className="comp-stat-icon-box comp-icon-danger">
              <FileWarning size={24} />
            </div>
            <div className="comp-stat-text-box">
              <span className="comp-stat-val">{stats.nonCompliant ?? 0}</span>
              <span className="comp-stat-label">Non-Compliant</span>
            </div>
          </div>
        </div>

        <div className="compliance-filters">
          <div className="comp-search-box">
            <Search size={18} color="#94A3B8" />
            <input 
              type="text" 
              placeholder="Search drivers..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select 
            className="comp-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option>All Status</option>
            <option>Compliant</option>
            <option>Warning</option>
            <option>Non-Compliant</option>
          </select>
        </div>

        {expiryAlerts.length > 0 && (
          <div className="admin-error-banner" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
            <strong>Document Expiry &amp; Verification Alerts ({expiryAlerts.length})</strong>
            <span style={{ fontSize: '0.82rem' }}>
              {expiryAlerts.slice(0, 3).map((a) => `${a.driverName}: ${a.type} (${a.status}${a.expiryDate ? ` — ${a.expiryDate}` : ''})`).join(' • ')}
            </span>
          </div>
        )}

        <div className="compliance-table-wrapper">
          <div className="comp-grid comp-header">
            <div>Driver</div>
            <div style={{ textAlign: 'center' }}>CDL</div>
            <div style={{ textAlign: 'center' }}>Insurance</div>
            <div style={{ textAlign: 'center' }}>Medical</div>
            <div style={{ textAlign: 'center' }}>Drug Test</div>
            <div style={{ textAlign: 'center' }}>Overall</div>
          </div>
          
          <div className="comp-rows">
            {filteredData.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.92rem' }}>
                No driver compliance records found
              </div>
            ) : (
              filteredData.map((row, i) => (
                <div key={row.id || i} className="comp-grid comp-row">
                  <div className="comp-driver-info">
                    <div className="comp-avatar">{row.init}</div>
                    <div className="comp-name-box">
                      <span className="comp-name">{row.name}</span>
                      <span className="comp-id">{row.id}</span>
                    </div>
                  </div>
                  
                  <div className="status-dot-cell" style={{ cursor: isAuthenticated ? 'pointer' : 'default' }} onClick={() => isAuthenticated && handleOpenReview(row, 'CDL', 'CDL License', row.cdl)}>
                    <div className={`compliance-dot ${getDotClass(row.cdl)}`}></div>
                  </div>
                  <div className="status-dot-cell" style={{ cursor: isAuthenticated ? 'pointer' : 'default' }} onClick={() => isAuthenticated && handleOpenReview(row, 'Insurance', 'Liability Insurance', row.ins)}>
                    <div className={`compliance-dot ${getDotClass(row.ins)}`}></div>
                  </div>
                  <div className="status-dot-cell" style={{ cursor: isAuthenticated ? 'pointer' : 'default' }} onClick={() => isAuthenticated && handleOpenReview(row, 'Medical', 'Medical Certificate', row.med)}>
                    <div className={`compliance-dot ${getDotClass(row.med)}`}></div>
                  </div>
                  <div className="status-dot-cell" style={{ cursor: isAuthenticated ? 'pointer' : 'default' }} onClick={() => isAuthenticated && handleOpenReview(row, 'Drug Test', 'Drug Test Results', row.drug)}>
                    <div className={`compliance-dot ${getDotClass(row.drug)}`}></div>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <div className={`status-pill ${getPillClass(row.overall)}`}>
                      {row.overall}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="compliance-table-wrapper" style={{ marginTop: '1rem', padding: '1rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.95rem' }}>
              <Lock size={16} /> Private Document Vault ({secureDocs.length})
            </div>
            <button className="admin-btn-secondary" onClick={() => setVaultModalOpen(true)}>
              <Upload size={14} /> Upload Document
            </button>
          </div>
          {secureDocs.length === 0 ? (
            <div style={{ color: '#94A3B8', fontSize: '0.86rem', padding: '0.75rem 0' }}>
              No private documents uploaded yet. Private documents require authenticated RBAC permission to download.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {secureDocs.slice(0, 8).map((doc) => (
                <div
                  key={doc.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    fontSize: '0.84rem',
                    gap: '0.5rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{doc.title}</strong>{' '}
                    <span style={{ opacity: 0.7 }}>
                      ({doc.category} · {doc.fileSize} · {doc.uploadedByRole})
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      onClick={() => adminApi.downloadFile(`/documents/${encodeURIComponent(doc.id)}/download`, doc.fileName)}
                    >
                      <Download size={13} /> Download
                    </button>
                    <button
                      type="button"
                      className="admin-btn-danger"
                      onClick={async () => {
                        try {
                          await adminApi.deleteDocument(doc.id);
                          setFeedback(`Deleted ${doc.title}`);
                          fetchCompliance();
                        } catch (err) {
                          setFeedback(err.message || 'Delete failed');
                        }
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {reviewModal && (
        <div className="admin-modal-overlay" onClick={() => setReviewModal(null)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Review {reviewModal.label}</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>{reviewModal.driver.name} ({reviewModal.driver.id})</p>
              </div>
              <button className="admin-modal-close" onClick={() => setReviewModal(null)}><X size={16} /></button>
            </div>
            {reviewModal.doc && (
              <div style={{ padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '10px', marginBottom: '0.9rem', fontSize: '0.84rem', display: 'grid', gap: '0.35rem' }}>
                <div><strong>Document Status:</strong> {reviewModal.doc.status} ({reviewModal.doc.verificationStatus || reviewModal.doc.status})</div>
                <div><strong>Document #:</strong> {reviewModal.doc.number || 'N/A'}</div>
                <div><strong>Current Expiry:</strong> {reviewModal.doc.expiryDate || 'N/A'}</div>
                <div>
                  <strong>File:</strong> {reviewModal.doc.fileName || 'No file uploaded yet'}
                  {(reviewModal.doc.fileUrl || reviewModal.doc.fileName) && (
                    <button
                      type="button"
                      onClick={() =>
                        adminApi.downloadFile(
                          `/admin/compliance/${encodeURIComponent(reviewModal.driver.driverCode || reviewModal.driver.id)}/documents/${encodeURIComponent(reviewModal.docKey)}?download=true`,
                          reviewModal.doc.fileName || `${reviewModal.docKey}.pdf`
                        )
                      }
                      style={{
                        marginLeft: '0.5rem',
                        color: '#C5973E',
                        fontWeight: 600,
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      Download Private File
                    </button>
                  )}
                </div>
                {reviewModal.doc.rejectionReason && (
                  <div style={{ color: '#EF4444' }}><strong>Rejection Reason:</strong> {reviewModal.doc.rejectionReason}</div>
                )}
              </div>
            )}
            <div className="admin-modal-field">
              <label>Expiry Date</label>
              <input
                type="text"
                placeholder="e.g. Dec 31, 2027"
                value={expiryInput}
                onChange={(e) => setExpiryInput(e.target.value)}
              />
            </div>
            <div className="admin-modal-field">
              <label>Rejection Reason / Note</label>
              <input
                type="text"
                placeholder="Required when rejecting document..."
                value={rejectionInput}
                onChange={(e) => setRejectionInput(e.target.value)}
              />
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-body)', marginBottom: '1rem' }}>
              Update verification status (syncs directly with Driver Mobile App):
            </p>
            <div className="admin-modal-footer" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
              <button className="admin-btn-primary" onClick={() => handleUpdateDoc(reviewModal.driver, reviewModal.docKey, 'approve')}>
                Verify Active
              </button>
              <button className="admin-btn-secondary" onClick={() => handleUpdateDoc(reviewModal.driver, reviewModal.docKey, 'request_renewal')}>
                Flag Expiring / Request Renewal
              </button>
              <button className="admin-btn-danger" onClick={() => handleUpdateDoc(reviewModal.driver, reviewModal.docKey, 'reject')}>
                Reject Document
              </button>
              <button className="admin-btn-secondary" onClick={() => handleUpdateDoc(reviewModal.driver, reviewModal.docKey, 'expire')}>
                Mark Expired
              </button>
            </div>
          </div>
        </div>
      )}

      {vaultModalOpen && (
        <div className="admin-modal-overlay" onClick={() => setVaultModalOpen(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Secure Private Document Upload</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>Allowed formats: PDF, JPG, PNG, WEBP (max 10MB)</p>
              </div>
              <button className="admin-modal-close" onClick={() => setVaultModalOpen(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleVaultUpload} style={{ display: 'grid', gap: '0.75rem' }}>
              <div className="admin-modal-field">
                <label>Document Title</label>
                <input
                  type="text"
                  placeholder="e.g. Carrier Liability Certificate"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                />
              </div>
              <div className="admin-modal-field">
                <label>Category</label>
                <select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)}>
                  <option value="compliance">Compliance</option>
                  <option value="bol">Bill of Lading (BOL)</option>
                  <option value="pod">Proof of Delivery (POD)</option>
                  <option value="contract">Contract / Agreement</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="admin-modal-field">
                <label>Document File</label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="admin-btn-secondary" onClick={() => setVaultModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn-primary" disabled={uploadingVault}>
                  {uploadingVault ? 'Uploading...' : 'Upload Securely'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Compliance;
