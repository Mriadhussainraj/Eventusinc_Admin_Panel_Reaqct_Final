import React, { useState, useEffect, useCallback } from 'react';
import { 
  Search, Plus, MapPin, Star, Box, 
  X, UserPlus
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import LiveGoogleMap from '../components/LiveGoogleMap';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Drivers.css';

const Drivers = () => {
  const { isAuthenticated } = useAdminAuth();
  const [drivers, setDrivers] = useState([]);
  const [ownerOptions, setOwnerOptions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDriverId, setEditingDriverId] = useState(null);
  const [detailDriver, setDetailDriver] = useState(null);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    cdl: '',
    operator: '',
    equipment: '',
    truckId: '',
    location: '',
    accountStatus: 'Active',
    notes: ''
  });

  const [reloadTick, setReloadTick] = useState(0);

  const fetchDrivers = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getDrivers({ search: searchQuery })
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.drivers)) setDrivers(res.drivers);
        if (Array.isArray(res.ownerOperatorOptions)) {
          setOwnerOptions(
            res.ownerOperatorOptions.map((o) => ({
              value: o.id || o.slug,
              label: o.companyName || o.name,
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, searchQuery, reloadTick]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const resetDriverForm = () => {
    setEditingDriverId(null);
    setFormError('');
    setFormData({
      name: '', email: '', phone: '', cdl: '', operator: '', equipment: '', truckId: '', location: '', accountStatus: 'Active', notes: ''
    });
  };

  const handleOpenAddModal = () => {
    resetDriverForm();
    setIsModalOpen(true);
  };

  const handleOpenEditDriver = (dr) => {
    setFormError('');
    setEditingDriverId(dr.driverCode || dr.id);
    setFormData({
      name: dr.name || '',
      email: dr.email || '',
      phone: dr.phone || '',
      cdl: dr.cdlNumber || '',
      operator: dr.ownerId ? String(dr.ownerId) : '',
      equipment: dr.equipmentType || 'Dry Van',
      truckId: dr.truck && dr.truck !== 'Unassigned' ? dr.truck : '',
      location: dr.loc && dr.loc !== 'Pending Assignment' ? dr.loc : '',
      accountStatus: dr.status === 'Suspended' ? 'Suspended' : dr.status || 'Available',
      notes: dr.notes || '',
    });
    setDetailDriver(null);
    setIsModalOpen(true);
  };

  const handleViewDriver = async (dr) => {
    setDetailDriver(dr);
    if (!isAuthenticated || (!dr.driverCode && !dr.id)) return;
    try {
      const res = await adminApi.getDriverDetail(dr.driverCode || dr.id);
      if (res.driver) setDetailDriver(res.driver);
    } catch {
      // Keep row snapshot
    }
  };

  const activeDetailDriverKey = detailDriver?.driverCode || detailDriver?.id || '';

  useEffect(() => {
    if (!activeDetailDriverKey || !isAuthenticated) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await adminApi.getDriverDetail(activeDetailDriverKey);
        if (res.driver) {
          setDetailDriver((prev) => (prev ? { ...prev, ...res.driver } : prev));
        }
      } catch {
        // Ignore transient polling failures
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [activeDetailDriverKey, isAuthenticated]);

  const handleAddDriver = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!formData.name || !formData.email || !formData.phone || !formData.cdl || !formData.equipment) {
      setFormError('Please fill in all required fields (*).');
      return;
    }

    if (isAuthenticated) {
      try {
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          cdlNumber: formData.cdl.trim(),
          operator: formData.operator,
          equipmentType: formData.equipment,
          truckId: formData.truckId.trim() || undefined,
          location: formData.location.trim() || undefined,
          notes: formData.notes,
        };
        const res = editingDriverId
          ? await adminApi.updateDriver(editingDriverId, { ...payload, status: formData.accountStatus })
          : await adminApi.addDriver({ ...payload, accountStatus: formData.accountStatus });
        setFeedback(res.message || (editingDriverId ? 'Driver updated successfully' : 'Driver added successfully'));
        resetDriverForm();
        setIsModalOpen(false);
        await fetchDrivers();
        return;
      } catch (err) {
        setFormError(err.message || (editingDriverId ? 'Failed to update driver' : 'Failed to add driver'));
        return;
      }
    }
  };

  const handleToggleDriverStatus = async (dr, explicitStatus) => {
    if (!isAuthenticated || (!dr.driverCode && !dr.id)) return;
    const nextStatus = explicitStatus || (dr.status === 'Suspended' ? 'Available' : 'Suspended');
    try {
      const res = nextStatus === 'Suspended'
        ? await adminApi.deactivateDriver(dr.driverCode || dr.id)
        : await adminApi.updateDriverStatus(dr.driverCode || dr.id, { status: nextStatus });
      setFeedback(res.message || `${dr.name} status updated to ${nextStatus}`);
      if (detailDriver && (detailDriver.driverCode === dr.driverCode || detailDriver.id === dr.id)) {
        setDetailDriver((prev) => (prev ? { ...prev, status: res.driver?.status || nextStatus } : prev));
      }
      await fetchDrivers();
    } catch (err) {
      setFeedback(err.message || 'Could not update driver status');
    }
  };

  const filteredDrivers = drivers.filter(dr => 
    dr.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    String(dr.phone || '').includes(searchQuery) ||
    String(dr.truck || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div className="drivers-page fade-in">
        <div className="drivers-header-row">
          <div>
            <h2 className="drivers-title">Drivers</h2>
            <p className="drivers-subtitle">{drivers.length} drivers in fleet</p>
          </div>
          
          <div className="drivers-top-actions">
            <div className="search-input-box">
              <Search size={18} color="#94A3B8" />
              <input 
                type="text" 
                placeholder="Search drivers..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button className="btn-primary-gold" onClick={handleOpenAddModal}>
              <Plus size={18} /> Add Driver
            </button>
          </div>
        </div>

        {feedback && (
          <div className="admin-feedback-banner">
            <span>{feedback}</span>
            <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
          </div>
        )}

        <div className="drivers-table-wrapper">
          <div className="dr-grid dr-header">
            <div>Driver</div>
            <div>Location</div>
            <div>Truck</div>
            <div>Rating</div>
            <div>Loads</div>
            <div>Status</div>
          </div>
          
          <div className="drivers-rows">
            {filteredDrivers.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.92rem' }}>
                No drivers found
              </div>
            ) : (
              filteredDrivers.map((dr, i) => (
                <div
                  key={dr.id || dr.driverCode || i}
                  className="dr-grid dr-row"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleViewDriver(dr)}
                >
                  <div className="dr-ident">
                    <div className="dr-avatar-md">{dr.init}</div>
                    <div className="dr-info-col">
                      <span className="dr-main-name">{dr.name}</span>
                      <span className="dr-sub-text">{dr.phone}</span>
                    </div>
                  </div>
                  <div className="dr-loc-cell">
                    <MapPin size={14} /> {dr.loc}
                  </div>
                  <div className="dr-text-val">{dr.truck}</div>
                  <div className="dr-rating-cell">
                    <Star size={14} color="#F59E0B" fill="#F59E0B" /> {dr.rating}
                  </div>
                  <div className="dr-loads-cell">
                    <Box size={14} /> {dr.loads}
                  </div>
                  <div
                    style={{ cursor: isAuthenticated ? 'pointer' : 'default' }}
                    title={isAuthenticated ? 'Click to toggle Active / Suspended' : ''}
                    onClick={(e) => { e.stopPropagation(); handleToggleDriverStatus(dr); }}
                  >
                    <StatusBadge status={dr.status}>{dr.status}</StatusBadge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {detailDriver && (
        <div className="modal-overlay" onClick={() => setDetailDriver(null)}>
          <div className="add-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-row">
                <div className="title-icon-box" style={{ fontWeight: 700 }}>{detailDriver.init}</div>
                <div>
                  <div className="modal-title">{detailDriver.name}</div>
                  <div className="modal-subtitle">{detailDriver.driverCode} • {detailDriver.email}</div>
                </div>
              </div>
              <button className="close-btn" onClick={() => setDetailDriver(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div><div className="form-label">Phone</div><div className="dr-sub-text">{detailDriver.phone}</div></div>
                <div><div className="form-label">CDL Number</div><div className="dr-sub-text">{detailDriver.cdlNumber || '-'}</div></div>
                <div><div className="form-label">Equipment Type</div><div className="dr-sub-text">{detailDriver.equipmentType || 'Dry Van'}</div></div>
                <div><div className="form-label">Truck #</div><div className="dr-sub-text">{detailDriver.truck || 'Unassigned'}</div></div>
                <div><div className="form-label">Location</div><div className="dr-sub-text">{detailDriver.loc || 'Pending Assignment'}</div></div>
                <div><div className="form-label">Owner Operator</div><div className="dr-sub-text">{detailDriver.ownerName || 'Platform Pool'}</div></div>
              </div>
              <div className="form-group form-full">
                <label className="form-label">Availability &amp; Account Status</label>
                <select
                  className="form-input"
                  value={detailDriver.status || 'Available'}
                  onChange={(e) => handleToggleDriverStatus(detailDriver, e.target.value)}
                >
                  <option value="Available">Available</option>
                  <option value="On Route">On Route</option>
                  <option value="Resting">Resting</option>
                  <option value="Offline">Offline</option>
                  <option value="Suspended">Suspended (Deactivated)</option>
                </select>
              </div>
              {detailDriver.currentLocation?.lat && detailDriver.currentLocation?.lng && (
                <div className="form-group form-full" style={{ marginTop: '0.75rem' }}>
                  <div className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Live GPS Tracking</span>
                    <span style={{ fontWeight: 500, color: '#64748b', fontSize: '0.76rem' }}>
                      {detailDriver.currentLocation.city || detailDriver.loc}
                      {detailDriver.currentLocation.speed > 0 ? ` • ${Math.round(detailDriver.currentLocation.speed)} mph` : ''}
                    </span>
                  </div>
                  <LiveGoogleMap
                    driverLocation={detailDriver.currentLocation}
                    driverLabel={detailDriver.name}
                    height={190}
                  />
                </div>
              )}
              {detailDriver.notes && (
                <div className="form-group form-full">
                  <div className="form-label">Notes</div>
                  <div className="dr-sub-text">{detailDriver.notes}</div>
                </div>
              )}
            </div>
            <div className="modal-footer" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              {detailDriver.status !== 'Suspended' ? (
                <button className="admin-btn-danger" onClick={() => handleToggleDriverStatus(detailDriver, 'Suspended')}>
                  Deactivate Driver
                </button>
              ) : (
                <button className="admin-btn-primary" onClick={() => handleToggleDriverStatus(detailDriver, 'Available')}>
                  Reactivate Driver
                </button>
              )}
              <button className="btn-cancel" onClick={() => handleOpenEditDriver(detailDriver)}>
                Edit Driver
              </button>
              <button className="btn-cancel" onClick={() => setDetailDriver(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Driver Modal - OUTSIDE fade-in so position:fixed works */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => { setIsModalOpen(false); resetDriverForm(); }}>
          <div className="add-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-row">
                <div className="title-icon-box"><UserPlus size={20} /></div>
                <div>
                  <div className="modal-title">{editingDriverId ? `Edit Driver — ${editingDriverId}` : 'Add New Driver'}</div>
                  <div className="modal-subtitle">{editingDriverId ? 'Update driver profile, equipment, or availability' : 'Fill in all required fields to create a driver account'}</div>
                </div>
              </div>
              <button className="close-btn" onClick={() => { setIsModalOpen(false); resetDriverForm(); }}>
                <X size={20} />
              </button>
            </div>
            
            <div className="modal-body">
              {formError && <div className="admin-error-banner">{formError}</div>}
              <div>
                <div className="form-section-title">Personal Information</div>
                <div className="form-grid">
                  <div className="form-group form-full">
                    <label className="form-label">Full Name *</label>
                    <input type="text" name="name" className="form-input" placeholder="e.g. John Smith" value={formData.name} onChange={handleInputChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email Address *</label>
                    <input type="email" name="email" className="form-input" placeholder="driver@example.com" value={formData.email} onChange={handleInputChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone Number *</label>
                    <input type="text" name="phone" className="form-input" placeholder="+1 (555) 000-0000" value={formData.phone} onChange={handleInputChange} />
                  </div>
                  <div className="form-group form-full">
                    <label className="form-label">CDL Number *</label>
                    <input type="text" name="cdl" className="form-input" placeholder="e.g. CDL-A-123456" value={formData.cdl} onChange={handleInputChange} />
                  </div>
                </div>
              </div>
              
              <div>
                <div className="form-section-title">Assignment &amp; Equipment</div>
                <div className="form-grid">
                  <div className="form-group form-full">
                    <label className="form-label">Assigned Owner Operator <span style={{ color: '#94A3B8', fontWeight: 400 }}>(optional)</span></label>
                    <select name="operator" className="form-input" value={formData.operator} onChange={handleInputChange}>
                      <option value="">Platform Pool (Available to all Owner-Operators)</option>
                      {ownerOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group form-full">
                    <label className="form-label">Equipment Type *</label>
                    <select name="equipment" className="form-input" value={formData.equipment} onChange={handleInputChange}>
                      <option value="">Select equipment type...</option>
                      <option value="Dry Van">Dry Van</option>
                      <option value="Reefer">Reefer</option>
                      <option value="Flatbed">Flatbed</option>
                      <option value="Step Deck">Step Deck</option>
                      <option value="Lowboy">Lowboy</option>
                      <option value="Tanker">Tanker</option>
                      <option value="Auto Carrier">Auto Carrier</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Truck #</label>
                    <input type="text" name="truckId" className="form-input" placeholder="e.g. TRK-101" value={formData.truckId} onChange={handleInputChange} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Location</label>
                    <input type="text" name="location" className="form-input" placeholder="e.g. Dallas, TX" value={formData.location} onChange={handleInputChange} />
                  </div>
                </div>
              </div>
              
              <div>
                <div className="form-section-title">Status &amp; Notes</div>
                <div className="form-grid">
                  <div className="form-group form-full">
                    <label className="form-label">{editingDriverId ? 'Availability / Status' : 'Account Status'}</label>
                    {editingDriverId ? (
                      <select
                        name="accountStatus"
                        className="form-input"
                        value={formData.accountStatus}
                        onChange={handleInputChange}
                      >
                        <option value="Available">Available</option>
                        <option value="On Route">On Route</option>
                        <option value="Resting">Resting</option>
                        <option value="Offline">Offline</option>
                        <option value="Suspended">Suspended (Deactivated)</option>
                      </select>
                    ) : (
                      <div className="status-toggle-row">
                        <button 
                          className={`status-btn ${formData.accountStatus === 'Active' ? 'status-btn-active-selected' : 'status-btn-active'}`}
                          onClick={(e) => { e.preventDefault(); setFormData(p => ({ ...p, accountStatus: 'Active' })); }}
                        >
                          Active
                        </button>
                        <button 
                          className={`status-btn ${formData.accountStatus === 'Suspended' ? 'status-btn-suspended-selected' : 'status-btn-active'}`}
                          onClick={(e) => { e.preventDefault(); setFormData(p => ({ ...p, accountStatus: 'Suspended' })); }}
                        >
                          Suspended
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="form-group form-full">
                    <label className="form-label">Notes <span style={{ color: '#94A3B8', fontWeight: 400 }}>(optional)</span></label>
                    <textarea 
                      name="notes" 
                      className="form-input" 
                      placeholder="Any additional notes about this driver..." 
                      rows="3"
                      value={formData.notes}
                      onChange={handleInputChange}
                    ></textarea>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => { setIsModalOpen(false); resetDriverForm(); }}>Cancel</button>
              <button className="btn-primary-gold" onClick={handleAddDriver}>
                <UserPlus size={16} /> {editingDriverId ? 'Save Changes' : 'Save Driver'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Drivers;
