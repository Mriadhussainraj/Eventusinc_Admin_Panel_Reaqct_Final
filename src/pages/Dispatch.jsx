import React, { useState, useEffect, useCallback } from 'react';
import { Search, ChevronDown, Check, Eye, UserPlus, ArrowRight, X } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Dispatch.css';

const DEFAULT_LOADS = [
  { id: 'LD-001', origin: 'Dallas, TX', dest: 'Denver, CO', rate: '$2,075', distance: '847 mi', equip: 'Dry Van', driver: 'Marcus Johnson', status: 'In Transit', driverInitial: 'MJ' },
  { id: 'LD-002', origin: 'Houston, TX', dest: 'Phoenix, AZ', rate: '$3,250', distance: '1170 mi', equip: 'Flatbed', driver: 'David Kim', status: 'Assigned', driverInitial: 'DK' },
  { id: 'LD-003', origin: 'Los Angeles, CA', dest: 'Salt Lake City, UT', rate: '$2,890', distance: '1133 mi', equip: 'Reefer', driver: null, status: 'Available' },
  { id: 'LD-004', origin: 'Chicago, IL', dest: 'Nashville, TN', rate: '$1,450', distance: '491 mi', equip: 'Dry Van', driver: null, status: 'Available' },
  { id: 'LD-005', origin: 'Atlanta, GA', dest: 'Miami, FL', rate: '$1,680', distance: '667 mi', equip: 'Flatbed', driver: null, status: 'Available' },
  { id: 'LD-006', origin: 'Memphis, TN', dest: 'St. Louis, MO', rate: '$950', distance: '306 mi', equip: 'Dry Van', driver: 'Marcus Johnson', status: 'Delivered', driverInitial: 'MJ' },
  { id: 'LD-007', origin: 'San Antonio, TX', dest: 'Oklahoma City, OK', rate: '$1,200', distance: '448 mi', equip: 'Reefer', driver: 'Carlos Rivera', status: 'Delivered', driverInitial: 'CR' },
  { id: 'LD-008', origin: 'Seattle, WA', dest: 'Portland, OR', rate: '$580', distance: '176 mi', equip: 'Dry Van', driver: null, status: 'Pending' }
];

const STATUSES = ['All Status', 'Available', 'Assigned', 'In Transit', 'Delivered', 'Pending'];

const Dispatch = () => {
  const { isAuthenticated } = useAdminAuth();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('All Status');
  const [searchQuery, setSearchQuery] = useState('');
  const [loads, setLoads] = useState(DEFAULT_LOADS);
  const [assignableDrivers, setAssignableDrivers] = useState([]);
  const [assignModalLoad, setAssignModalLoad] = useState(null);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [detailLoad, setDetailLoad] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const fetchLoads = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getLoads({ status: selectedStatus, search: searchQuery })
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.loads)) setLoads(res.loads);
        if (Array.isArray(res.assignableDrivers)) setAssignableDrivers(res.assignableDrivers);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, selectedStatus, searchQuery, reloadTick]);

  const handleOpenAssign = (load) => {
    setAssignModalLoad(load);
    setSelectedDriverId(assignableDrivers[0]?.id || assignableDrivers[0]?.driverCode || '');
  };

  const handleConfirmAssign = async (e) => {
    e.preventDefault();
    if (!assignModalLoad || !selectedDriverId) return;
    try {
      const res = await adminApi.assignLoadDriver(assignModalLoad.loadId || assignModalLoad.id, selectedDriverId);
      setFeedback(res.message || 'Driver assigned successfully');
      setAssignModalLoad(null);
      await fetchLoads();
    } catch (err) {
      setFeedback(err.message || 'Failed to assign driver');
    }
  };

  const handleOpenDetails = async (load) => {
    setDetailLoad(load);
    if (!isAuthenticated) return;
    try {
      const res = await adminApi.getLoadDetail(load.loadId || load.id);
      if (res.load) setDetailLoad(res.load);
      if (Array.isArray(res.assignableDrivers)) setAssignableDrivers(res.assignableDrivers);
    } catch {
      // Show row data
    }
  };

  const handleChangeDetailStatus = async (newStatus) => {
    if (!detailLoad) return;
    try {
      const res = await adminApi.updateLoadStatus(detailLoad.loadId || detailLoad.id, newStatus);
      setDetailLoad((prev) => (prev ? { ...prev, status: res.load?.status || newStatus } : prev));
      setFeedback(res.message || `Updated status to ${newStatus}`);
      await fetchLoads();
    } catch (err) {
      setFeedback(err.message || 'Failed to update status');
    }
  };

  const filteredLoads = loads.filter((load) => {
    const matchesStatus = selectedStatus === 'All Status' || load.status === selectedStatus;
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      String(load.id).toLowerCase().includes(query) ||
      String(load.origin).toLowerCase().includes(query) ||
      String(load.dest).toLowerCase().includes(query) ||
      (load.driver && String(load.driver).toLowerCase().includes(query));
    return matchesStatus && matchesSearch;
  });

  return (
    <>
      <div className="dispatch-page fade-in">
        <div className="page-header">
          <h2 className="dashboard-title">Dispatch Management</h2>
          <p className="dashboard-subtitle">Manage and assign loads to drivers</p>
        </div>

        {feedback && (
          <div className="admin-feedback-banner">
            <span>{feedback}</span>
            <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
          </div>
        )}

        <div className="dispatch-actions">
          <div className="search-container">
            <Search size={18} className="search-icon" />
            <input 
              type="text" 
              placeholder="Search loads..." 
              className="search-input" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="status-dropdown-wrapper">
            <button 
              className="status-btn" 
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            >
              {selectedStatus} <ChevronDown size={16} />
            </button>
            
            {isDropdownOpen && (
              <div className="status-menu fade-in">
                {STATUSES.map(status => (
                  <button 
                    key={status}
                    className={`status-menu-btn ${selectedStatus === status ? 'selected' : ''}`}
                    onClick={() => {
                      setSelectedStatus(status);
                      setIsDropdownOpen(false);
                    }}
                  >
                    <Check size={16} className="check-icon" />
                    {status}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="dispatch-table-container">
          <div className="dispatch-grid dispatch-header">
            <div>Load ID</div>
            <div>Route</div>
            <div>Rate</div>
            <div>Distance</div>
            <div>Equipment</div>
            <div>Driver</div>
            <div>Status</div>
            <div>Actions</div>
          </div>

          <div className="dispatch-rows">
            {filteredLoads.map((load, i) => (
              <div key={load._id || load.id || i} className="dispatch-grid dispatch-row">
                <div className="load-id">{load.id}</div>
                <div className="route-cell">
                  <span className="route-origin">{load.origin}</span>
                  <span className="route-destination">
                    <ArrowRight size={12} /> {load.dest}
                  </span>
                </div>
                <div className="rate-cell">{load.rate}</div>
                <div className="text-gray distance-cell">{load.distance}</div>
                <div className="text-gray equipment-cell">{load.equip}</div>
                
                <div className="driver-cell">
                  {load.driver ? (
                    <>
                      <div className="driver-avatar">{load.driverInitial || load.driver[0]}</div>
                      <span className="driver-name">{load.driver}</span>
                    </>
                  ) : (
                    <span className="unassigned">Unassigned</span>
                  )}
                </div>
                
                <div className="status-cell">
                  <StatusBadge status={load.status}>{load.status}</StatusBadge>
                </div>
                
                <div className="actions-cell">
                  {!load.driver && (
                    <button className="action-btn assign" title="Assign Driver" onClick={() => handleOpenAssign(load)}>
                      <UserPlus size={16} />
                    </button>
                  )}
                  <button className="action-btn view" title="View Details" onClick={() => handleOpenDetails(load)}>
                    <Eye size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {assignModalLoad && (
        <div className="admin-modal-overlay" onClick={() => setAssignModalLoad(null)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Assign Driver to {assignModalLoad.id}</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>{assignModalLoad.origin} → {assignModalLoad.dest}</p>
              </div>
              <button className="admin-modal-close" onClick={() => setAssignModalLoad(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleConfirmAssign}>
              <div className="admin-modal-field">
                <label>Select Available Driver</label>
                <select value={selectedDriverId} onChange={(e) => setSelectedDriverId(e.target.value)} required>
                  {assignableDrivers.length === 0 ? (
                    <option value="">No available drivers</option>
                  ) : (
                    assignableDrivers.map((d) => (
                      <option key={d.id || d.driverCode} value={d.id || d.driverCode}>
                        {d.name} ({d.truckId || d.driverCode}) — {d.location}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="admin-btn-secondary" onClick={() => setAssignModalLoad(null)}>Cancel</button>
                <button type="submit" className="admin-btn-primary" disabled={!selectedDriverId}>Assign Driver</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailLoad && (
        <div className="admin-modal-overlay" onClick={() => setDetailLoad(null)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Load Details — {detailLoad.id}</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>{detailLoad.origin} → {detailLoad.dest}</p>
              </div>
              <button className="admin-modal-close" onClick={() => setDetailLoad(null)}><X size={16} /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.9rem', marginBottom: '1rem' }}>
              <div><strong>Rate:</strong> {detailLoad.rate}</div>
              <div><strong>Distance:</strong> {detailLoad.distance}</div>
              <div><strong>Equipment:</strong> {detailLoad.equip}</div>
              <div><strong>Driver:</strong> {detailLoad.driver || 'Unassigned'}</div>
              <div><strong>Pickup:</strong> {detailLoad.pickup?.city || detailLoad.origin}</div>
              <div><strong>Dropoff:</strong> {detailLoad.dropoff?.city || detailLoad.dest}</div>
            </div>
            <div className="admin-modal-field">
              <label>Update Load Status</label>
              <select value={detailLoad.status} onChange={(e) => handleChangeDetailStatus(e.target.value)}>
                {STATUSES.filter((s) => s !== 'All Status').map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="admin-modal-footer">
              {!detailLoad.driver && (
                <button
                  type="button"
                  className="admin-btn-primary"
                  onClick={() => {
                    const target = detailLoad;
                    setDetailLoad(null);
                    handleOpenAssign(target);
                  }}
                >
                  Assign Driver
                </button>
              )}
              <button type="button" className="admin-btn-secondary" onClick={() => setDetailLoad(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Dispatch;
