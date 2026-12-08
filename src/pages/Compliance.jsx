import React, { useState, useEffect, useCallback } from 'react';
import {
  Search, Download, ShieldCheck, Clock, FileWarning, X
} from 'lucide-react';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Compliance.css';

const initialComplianceData = [
  { id: 'DRV-001', init: 'MJ', name: 'Marcus Johnson', cdl: 'Success', ins: 'Warning', med: 'Success', drug: 'Success', overall: 'Warning' },
  { id: 'DRV-002', init: 'DK', name: 'David Kim', cdl: 'Success', ins: 'Success', med: 'Success', drug: 'Success', overall: 'Compliant' },
  { id: 'DRV-003', init: 'CR', name: 'Carlos Rivera', cdl: 'Success', ins: 'Success', med: 'Warning', drug: 'Success', overall: 'Warning' },
  { id: 'DRV-004', init: 'JW', name: 'James Wilson', cdl: 'Danger', ins: 'Success', med: 'Success', drug: 'Danger', overall: 'Non-Compliant' },
  { id: 'DRV-005', init: 'AT', name: 'Alex Thompson', cdl: 'Success', ins: 'Success', med: 'Success', drug: 'Success', overall: 'Compliant' }
];

const Compliance = () => {
  const { isAuthenticated } = useAdminAuth();
  const [data, setData] = useState(initialComplianceData);
  const [stats, setStats] = useState({ fullyCompliant: 2, warnings: 2, nonCompliant: 1 });
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [reviewModal, setReviewModal] = useState(null);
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
        if (res.stats) setStats(res.stats);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, searchTerm, statusFilter, reloadTick]);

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

  const handleUpdateDoc = async (driverRow, docKey, nextAction) => {
    if (!isAuthenticated) return;
    try {
      const res = await adminApi.updateDriverComplianceDoc(driverRow.driverCode || driverRow.id, docKey, {
        action: nextAction,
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
          <button className="btn-export" onClick={handleExport}>
            <Download size={18} /> Export Report
          </button>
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
              <span className="comp-stat-val">{stats.fullyCompliant ?? 2}</span>
              <span className="comp-stat-label">Fully Compliant</span>
            </div>
          </div>
          <div className="comp-stat-card">
            <div className="comp-stat-icon-box comp-icon-warning">
              <Clock size={24} />
            </div>
            <div className="comp-stat-text-box">
              <span className="comp-stat-val">{stats.warnings ?? 2}</span>
              <span className="comp-stat-label">Warnings</span>
            </div>
          </div>
          <div className="comp-stat-card">
            <div className="comp-stat-icon-box comp-icon-danger">
              <FileWarning size={24} />
            </div>
            <div className="comp-stat-text-box">
              <span className="comp-stat-val">{stats.nonCompliant ?? 1}</span>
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
            {filteredData.map((row, i) => (
              <div key={row.id || i} className="comp-grid comp-row">
                <div className="comp-driver-info">
                  <div className="comp-avatar">{row.init}</div>
                  <div className="comp-name-box">
                    <span className="comp-name">{row.name}</span>
                    <span className="comp-id">{row.id}</span>
                  </div>
                </div>
                
                <div className="status-dot-cell" style={{ cursor: isAuthenticated ? 'pointer' : 'default' }} onClick={() => isAuthenticated && setReviewModal({ driver: row, docKey: 'CDL', label: 'CDL License', current: row.cdl })}>
                  <div className={`compliance-dot ${getDotClass(row.cdl)}`}></div>
                </div>
                <div className="status-dot-cell" style={{ cursor: isAuthenticated ? 'pointer' : 'default' }} onClick={() => isAuthenticated && setReviewModal({ driver: row, docKey: 'Insurance', label: 'Liability Insurance', current: row.ins })}>
                  <div className={`compliance-dot ${getDotClass(row.ins)}`}></div>
                </div>
                <div className="status-dot-cell" style={{ cursor: isAuthenticated ? 'pointer' : 'default' }} onClick={() => isAuthenticated && setReviewModal({ driver: row, docKey: 'Medical', label: 'Medical Certificate', current: row.med })}>
                  <div className={`compliance-dot ${getDotClass(row.med)}`}></div>
                </div>
                <div className="status-dot-cell" style={{ cursor: isAuthenticated ? 'pointer' : 'default' }} onClick={() => isAuthenticated && setReviewModal({ driver: row, docKey: 'Drug Test', label: 'Drug Test Results', current: row.drug })}>
                  <div className={`compliance-dot ${getDotClass(row.drug)}`}></div>
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <div className={`status-pill ${getPillClass(row.overall)}`}>
                    {row.overall}
                  </div>
                </div>
              </div>
            ))}
          </div>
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
            <p style={{ fontSize: '0.9rem', color: '#334155', marginBottom: '1rem' }}>
              Update verification status (syncs directly with Driver Mobile App):
            </p>
            <div className="admin-modal-footer" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
              <button className="admin-btn-primary" onClick={() => handleUpdateDoc(reviewModal.driver, reviewModal.docKey, 'approve')}>
                Verify Active
              </button>
              <button className="admin-btn-secondary" onClick={() => handleUpdateDoc(reviewModal.driver, reviewModal.docKey, 'request_renewal')}>
                Flag Expiring / Request Renewal
              </button>
              <button className="admin-btn-danger" onClick={() => handleUpdateDoc(reviewModal.driver, reviewModal.docKey, 'expire')}>
                Mark Expired
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Compliance;
