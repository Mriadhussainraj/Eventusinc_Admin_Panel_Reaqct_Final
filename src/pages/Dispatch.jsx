import React, { useState, useEffect, useCallback } from 'react';
import { Search, ChevronDown, Check, Eye, UserPlus, ArrowRight, X, Plus, Edit3 } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import LiveGoogleMap from '../components/LiveGoogleMap';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Dispatch.css';

const STATUSES = ['All Status', 'Available', 'Assigned', 'In Transit', 'Delivered', 'Pending', 'Draft', 'Deactivated'];
const LOAD_UPDATE_STATUSES = ['Available', 'Assigned', 'In Transit', 'Delivered', 'Pending'];

const EMPTY_FORM = {
  origin: '',
  destination: '',
  pickupAddress: '',
  pickupTime: 'Tomorrow, 08:00 AM',
  dropoffAddress: '',
  dropoffTime: 'Next Day, 04:00 PM',
  commodity: 'General Freight',
  weight: '24,000 lbs',
  equipment: 'Dry Van',
  distanceMiles: '350',
  totalAmount: '',
  ownerId: '',
  driverId: '',
  status: 'Available',
  isPublished: true,
};

const Dispatch = () => {
  const { isAuthenticated } = useAdminAuth();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('All Status');
  const [searchQuery, setSearchQuery] = useState('');
  const [loads, setLoads] = useState([]);
  const [assignableDrivers, setAssignableDrivers] = useState([]);
  const [assignModalLoad, setAssignModalLoad] = useState(null);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [detailLoad, setDetailLoad] = useState(null);
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [offerForm, setOfferForm] = useState({ driverId: '', offeredRate: '', expiresInMinutes: '60' });
  const [owners, setOwners] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingLoadId, setEditingLoadId] = useState(null);
  const [createError, setCreateError] = useState('');
  const [creatingLoad, setCreatingLoad] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [feedback, setFeedback] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const fetchLoads = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    Promise.all([
      adminApi.getLoads({ status: selectedStatus, search: searchQuery }),
      adminApi.getOwners().catch(() => ({ owners: [] })),
    ])
      .then(([res, ownerRes]) => {
        if (cancelled) return;
        if (Array.isArray(res.loads)) setLoads(res.loads);
        if (Array.isArray(res.assignableDrivers)) setAssignableDrivers(res.assignableDrivers);
        if (Array.isArray(ownerRes?.owners)) setOwners(ownerRes.owners);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, selectedStatus, searchQuery, reloadTick]);

  const handleOpenCreateModal = () => {
    setCreateError('');
    setEditingLoadId(null);
    setCreateForm(EMPTY_FORM);
    setShowCreateModal(true);
  };

  const handleOpenEditModal = async (load) => {
    setCreateError('');
    const id = load.loadId || load.id;
    let source = load;
    try {
      const res = await adminApi.getLoadDetail(id);
      if (res.load) source = res.load;
    } catch {
      // Fallback to row
    }
    setEditingLoadId(source.loadId || source.id);
    setCreateForm({
      origin: source.origin || '',
      destination: source.destination || source.dest || '',
      pickupAddress: source.pickup?.address || '',
      pickupTime: source.pickup?.time || 'Tomorrow, 08:00 AM',
      dropoffAddress: source.dropoff?.address || '',
      dropoffTime: source.dropoff?.time || 'Next Day, 04:00 PM',
      commodity: source.commodity || 'General Freight',
      weight: source.weight || '24,000 lbs',
      equipment: source.equipment || source.equip || 'Dry Van',
      distanceMiles: String(source.distanceMiles || parseFloat(String(source.distance || '350')) || 350),
      totalAmount: String(source.totalAmount || String(source.rate || '').replace(/[^\d.]/g, '') || ''),
      ownerId: source.ownerId ? String(source.ownerId) : '',
      driverId: source.assignedDriverId ? String(source.assignedDriverId) : '',
      status: source.status || 'Available',
      isPublished: source.isPublished !== false,
    });
    setDetailLoad(null);
    setShowCreateModal(true);
  };

  const handleCreateLoad = async (e) => {
    e.preventDefault();
    setCreateError('');
    const origin = createForm.origin.trim();
    const destination = createForm.destination.trim();
    const totalAmount = Number(createForm.totalAmount);
    const distanceMiles = Number(createForm.distanceMiles || 350);

    if (!origin || !destination || !Number.isFinite(totalAmount) || totalAmount <= 0) {
      setCreateError('Origin, destination, and a positive total rate are required.');
      return;
    }

    setCreatingLoad(true);
    try {
      const payload = {
        origin,
        destination,
        pickupAddress: createForm.pickupAddress.trim() || undefined,
        pickupTime: createForm.pickupTime.trim() || undefined,
        dropoffAddress: createForm.dropoffAddress.trim() || undefined,
        dropoffTime: createForm.dropoffTime.trim() || undefined,
        commodity: createForm.commodity.trim() || 'General Freight',
        weight: createForm.weight.trim() || undefined,
        equipment: createForm.equipment,
        distanceMiles: Number.isFinite(distanceMiles) && distanceMiles > 0 ? distanceMiles : 350,
        totalAmount,
        ownerId: createForm.ownerId || null,
        isPublished: createForm.isPublished,
        ...(editingLoadId
          ? { status: createForm.status }
          : {
              driverId: createForm.driverId || undefined,
              status: createForm.driverId ? 'Assigned' : createForm.isPublished ? createForm.status : 'Pending',
            }),
      };
      const res = editingLoadId
        ? await adminApi.updateLoad(editingLoadId, payload)
        : await adminApi.createLoad(payload);
      setFeedback(
        res.message ||
          (editingLoadId
            ? `Load ${editingLoadId} updated`
            : `Load ${res.load?.loadId || ''} created${createForm.driverId ? ' and assigned' : ''}`)
      );
      setShowCreateModal(false);
      setEditingLoadId(null);
      await fetchLoads();
    } catch (err) {
      setCreateError(err.message || (editingLoadId ? 'Failed to update load' : 'Failed to create load'));
    } finally {
      setCreatingLoad(false);
    }
  };

  const handlePublishLoad = async (load) => {
    try {
      const res = await adminApi.publishLoad(load.loadId || load.id);
      setFeedback(res.message || `Load ${load.id} published`);
      if (detailLoad && (detailLoad.id === load.id || detailLoad.loadId === load.loadId)) {
        setDetailLoad((prev) => (prev ? { ...prev, ...res.load } : prev));
      }
      await fetchLoads();
    } catch (err) {
      setFeedback(err.message || 'Failed to publish load');
    }
  };

  const handleDeactivateLoad = async (load) => {
    try {
      const res = await adminApi.deactivateLoad(load.loadId || load.id);
      setFeedback(res.message || `Load ${load.id} deactivated`);
      if (detailLoad && (detailLoad.id === load.id || detailLoad.loadId === load.loadId)) {
        setDetailLoad((prev) => (prev ? { ...prev, ...res.load } : prev));
      }
      await fetchLoads();
    } catch (err) {
      setFeedback(err.message || 'Failed to deactivate load');
    }
  };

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
    setShowOfferForm(false);
    setDetailLoad(load);
    setOfferForm({
      driverId: '',
      offeredRate: String(load.totalAmount || String(load.rate || '').replace(/[^\d.]/g, '') || ''),
      expiresInMinutes: '60',
    });
    if (!isAuthenticated) return;
    try {
      const res = await adminApi.getLoadDetail(load.loadId || load.id);
      if (res.load) setDetailLoad(res.load);
      if (Array.isArray(res.assignableDrivers)) setAssignableDrivers(res.assignableDrivers);
    } catch {
      // Show row data
    }
  };

  const handleSendOffer = async (e) => {
    e.preventDefault();
    if (!detailLoad) return;
    try {
      const res = await adminApi.sendLoadOffer(detailLoad.loadId || detailLoad.id, {
        driverId: offerForm.driverId || undefined,
        offeredRate: Number(offerForm.offeredRate || detailLoad.totalAmount || 0),
        expiresInMinutes: Number(offerForm.expiresInMinutes || 60),
      });
      setFeedback(res.message || 'Load offer sent to driver(s)');
      setShowOfferForm(false);
      await handleOpenDetails(detailLoad);
    } catch (err) {
      setFeedback(err.message || 'Failed to send offer');
    }
  };

  const handleOfferBidDecision = async (offer, decision) => {
    try {
      const res =
        decision === 'approve'
          ? await adminApi.approveOfferBid(offer.offerCode || offer.id)
          : await adminApi.rejectOfferBid(offer.offerCode || offer.id, 'Declined by Admin');
      setFeedback(res.message || `Bid ${decision}d`);
      await fetchLoads();
      if (detailLoad) await handleOpenDetails(detailLoad);
    } catch (err) {
      setFeedback(err.message || 'Failed to update bid');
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

  const handleFinalApprove = async (targetLoad) => {
    const id = targetLoad.loadId || targetLoad.id;
    try {
      const res = await adminApi.finalApproveLoad(id);
      setFeedback(res.message || `Final approval granted for ${id}`);
      await fetchLoads();
      if (detailLoad && (detailLoad.loadId === id || detailLoad.id === id)) {
        const refreshed = await adminApi.getLoadDetail(id);
        if (refreshed.load) setDetailLoad(refreshed.load);
      }
    } catch (err) {
      setFeedback(err.message || 'Failed to grant final approval');
    }
  };

  const handleFinalReject = async (targetLoad) => {
    const id = targetLoad.loadId || targetLoad.id;
    try {
      const res = await adminApi.finalRejectLoad(id, 'Rejected by Admin during final confirmation');
      setFeedback(res.message || `Final confirmation rejected for ${id}`);
      await fetchLoads();
      if (detailLoad && (detailLoad.loadId === id || detailLoad.id === id)) {
        const refreshed = await adminApi.getLoadDetail(id);
        if (refreshed.load) setDetailLoad(refreshed.load);
      }
    } catch (err) {
      setFeedback(err.message || 'Failed to reject confirmation');
    }
  };

  const activeDetailLoadId = detailLoad?.loadId || detailLoad?.id || '';

  useEffect(() => {
    if (!activeDetailLoadId || !isAuthenticated) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await adminApi.getLoadDetail(activeDetailLoadId);
        if (res.load) {
          setDetailLoad((prev) => (prev ? { ...prev, ...res.load } : prev));
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [activeDetailLoadId, isAuthenticated]);

  const filteredLoads = loads.filter((load) => {
    const matchesStatus =
      selectedStatus === 'All Status' ||
      (selectedStatus === 'Deactivated'
        ? load.isActive === false
        : selectedStatus === 'Draft'
        ? load.isActive !== false && load.isPublished === false
        : load.status === selectedStatus);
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
        <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 className="dashboard-title">Dispatch Management</h2>
            <p className="dashboard-subtitle">Manage and assign loads to drivers</p>
          </div>
          {isAuthenticated && (
            <button
              className="admin-btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.25rem' }}
              onClick={handleOpenCreateModal}
            >
              <Plus size={18} /> Create Load
            </button>
          )}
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
            {filteredLoads.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.92rem' }}>
                No loads found
              </div>
            ) : (
              filteredLoads.map((load, i) => (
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
                  
                  <div className="status-cell" style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-start' }}>
                    <StatusBadge
                      status={
                        load.isActive === false
                          ? 'Deactivated'
                          : load.isPublished === false
                          ? 'Draft'
                          : load.status
                      }
                    >
                      {load.isActive === false
                        ? 'Deactivated'
                        : load.isPublished === false
                        ? 'Draft'
                        : load.status}
                    </StatusBadge>
                    {load.confirmationStatus && load.confirmationStatus !== 'Not Started' && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          color:
                            load.confirmationStatus === 'Approved'
                              ? '#15803d'
                              : load.confirmationStatus === 'Pending Admin Final Approval'
                              ? '#b45309'
                              : load.confirmationStatus.includes('Rejected')
                              ? '#dc2626'
                              : '#475569',
                        }}
                      >
                        {load.confirmationStatus}
                      </span>
                    )}
                  </div>
                  
                  <div className="actions-cell">
                    {load.confirmationStatus === 'Pending Admin Final Approval' && load.isActive !== false && (
                      <button
                        className="action-btn assign"
                        title="Grant Final Approval"
                        onClick={() => handleFinalApprove(load)}
                        style={{ backgroundColor: '#dcfce7', color: '#15803d' }}
                      >
                        <Check size={16} />
                      </button>
                    )}
                    {!load.driver && load.isActive !== false && (
                      <button className="action-btn assign" title="Assign Driver" onClick={() => handleOpenAssign(load)}>
                        <UserPlus size={16} />
                      </button>
                    )}
                    <button className="action-btn view" title="Edit Load" onClick={() => handleOpenEditModal(load)}>
                      <Edit3 size={16} />
                    </button>
                    <button className="action-btn view" title="View Details" onClick={() => handleOpenDetails(load)}>
                      <Eye size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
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
          <div className="admin-modal-card" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Load Details — {detailLoad.id}</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B', marginTop: '0.2rem' }}>{detailLoad.origin} → {detailLoad.dest}</p>
              </div>
              <button className="admin-modal-close" onClick={() => setDetailLoad(null)}><X size={16} /></button>
            </div>
            <div className="dispatch-detail-grid">
              <div><strong>Rate:</strong> {detailLoad.rate}</div>
              <div><strong>Distance:</strong> {detailLoad.distance}</div>
              <div><strong>Equipment:</strong> {detailLoad.equip}</div>
              <div><strong>Commodity:</strong> {detailLoad.commodity || 'General Freight'}</div>
              <div><strong>Weight:</strong> {detailLoad.weight || '-'}</div>
              <div><strong>Owner-Operator:</strong> {detailLoad.ownerName || 'Open Load Board'}</div>
              <div><strong>Driver:</strong> {detailLoad.driver || 'Unassigned'}</div>
              <div><strong>Trip Stage:</strong> {detailLoad.currentTripStatus || detailLoad.status}</div>
              <div><strong>Confirmation:</strong> {detailLoad.confirmationStatus || 'Not Started'}</div>
              <div><strong>Live GPS:</strong> {detailLoad.assignedDriver?.currentLocation?.city || detailLoad.navigation?.currentCity || 'Pending signal'}</div>
              <div><strong>Pickup:</strong> {detailLoad.pickup?.address ? `${detailLoad.pickup.address}, ` : ''}{detailLoad.pickup?.city || detailLoad.origin}</div>
              <div><strong>Dropoff:</strong> {detailLoad.dropoff?.address ? `${detailLoad.dropoff.address}, ` : ''}{detailLoad.dropoff?.city || detailLoad.dest}</div>
              {detailLoad.deliveryNote && (
                <div style={{ gridColumn: '1 / -1' }}><strong>Delivery Note:</strong> {detailLoad.deliveryNote}</div>
              )}
              {detailLoad.podDocument?.fileName && (
                <div style={{ gridColumn: '1 / -1' }}><strong>POD Document:</strong> {detailLoad.podDocument.fileName}</div>
              )}
            </div>

            {detailLoad.assignedDriverId && (
              <div style={{ padding: '0.85rem', borderRadius: '10px', border: '1px solid var(--border)', marginBottom: '0.9rem', background: '#f8fafc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong style={{ fontSize: '0.85rem', color: 'var(--text-navy)' }}>Confirmation Workflow Status</strong>
                  <StatusBadge status={detailLoad.confirmationStatus === 'Approved' ? 'Delivered' : 'Pending'}>
                    {detailLoad.confirmationStatus || 'Pending Driver Acceptance'}
                  </StatusBadge>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.5rem', fontSize: '0.76rem', color: '#475569' }}>
                  <div>
                    <strong>1. Driver Accept</strong>
                    <div>{detailLoad.confirmation?.driverAcceptedAt ? 'Accepted' : 'Pending'}</div>
                  </div>
                  <div>
                    <strong>2. Owner Confirm</strong>
                    <div>{detailLoad.confirmation?.ownerApprovedAt ? 'Approved' : 'Pending'}</div>
                  </div>
                  <div>
                    <strong>3. Admin Final Approval</strong>
                    <div>{detailLoad.confirmation?.adminApprovedAt ? 'Approved' : 'Pending'}</div>
                  </div>
                </div>
                {detailLoad.confirmationStatus === 'Pending Admin Final Approval' && (
                  <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                    <button type="button" className="admin-btn-primary" onClick={() => handleFinalApprove(detailLoad)}>
                      Grant Final Approval
                    </button>
                    <button type="button" className="admin-btn-danger" onClick={() => handleFinalReject(detailLoad)}>
                      Reject Confirmation
                    </button>
                  </div>
                )}
              </div>
            )}

            <div style={{ marginBottom: '0.9rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <strong style={{ fontSize: '0.85rem', color: 'var(--text-navy)' }}>Live Route &amp; Driver GPS Tracking</strong>
                <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                  {detailLoad.navigation?.distanceRemainingMiles != null
                    ? `${detailLoad.navigation.distanceRemainingMiles} mi remaining`
                    : detailLoad.distance}
                  {detailLoad.navigation?.etaText ? ` • ETA ${detailLoad.navigation.etaText}` : ''}
                </span>
              </div>
              <LiveGoogleMap
                pickup={detailLoad.pickup || detailLoad.pickupCoords}
                dropoff={detailLoad.dropoff || detailLoad.dropoffCoords}
                driverLocation={
                  detailLoad.assignedDriver?.currentLocation?.lat
                    ? detailLoad.assignedDriver.currentLocation
                    : detailLoad.navigation?.currentLat
                    ? {
                        lat: detailLoad.navigation.currentLat,
                        lng: detailLoad.navigation.currentLng,
                        city: detailLoad.navigation.currentCity,
                      }
                    : null
                }
                routePolyline={detailLoad.navigation?.routePolyline}
                trail={detailLoad.navigation?.trail}
                driverLabel={detailLoad.driver || 'Assigned Driver'}
                height={220}
              />
            </div>
            <div className="admin-modal-field">
              <label>Update Load Status</label>
              <select value={detailLoad.status} onChange={(e) => handleChangeDetailStatus(e.target.value)}>
                {LOAD_UPDATE_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            {detailLoad.isActive !== false && detailLoad.isPublished !== false && !detailLoad.driver && (
              <div style={{ marginBottom: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <strong style={{ fontSize: '0.85rem', color: 'var(--text-navy)' }}>Driver Offers &amp; Bids</strong>
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                    onClick={() => setShowOfferForm((prev) => !prev)}
                  >
                    {showOfferForm ? 'Cancel Offer' : '+ Send Load Offer'}
                  </button>
                </div>
                {showOfferForm && (
                  <form onSubmit={handleSendOffer} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', padding: '0.75rem', borderRadius: '10px', border: '1px solid var(--border)', marginBottom: '0.6rem' }}>
                    <div className="admin-modal-field" style={{ marginBottom: 0 }}>
                      <label>Target Driver</label>
                      <select value={offerForm.driverId} onChange={(e) => setOfferForm((p) => ({ ...p, driverId: e.target.value }))}>
                        <option value="">Open Driver Pool</option>
                        {assignableDrivers.map((d) => (
                          <option key={d.id || d.driverCode} value={d.id || d.driverCode}>
                            {d.name} ({d.driverCode})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="admin-modal-field" style={{ marginBottom: 0 }}>
                      <label>Offered Rate ($)</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={offerForm.offeredRate}
                        onChange={(e) => setOfferForm((p) => ({ ...p, offeredRate: e.target.value }))}
                      />
                    </div>
                    <div className="admin-modal-field" style={{ marginBottom: 0 }}>
                      <label>Expires In (minutes)</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={offerForm.expiresInMinutes}
                        onChange={(e) => setOfferForm((p) => ({ ...p, expiresInMinutes: e.target.value }))}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <button type="submit" className="admin-btn-primary" style={{ width: '100%' }}>
                        Send Offer
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {Array.isArray(detailLoad.offers) && detailLoad.offers.length > 0 && (
              <div style={{ marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {detailLoad.offers.map((o) => (
                  <div key={o.offerCode || o.id} style={{ padding: '0.65rem 0.8rem', borderRadius: '10px', border: '1px solid var(--border)', fontSize: '0.82rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span>
                        <strong>{o.offerCode}</strong> • {o.driverName} — Offered {o.offeredRateFormatted}
                        {o.bidAmountFormatted ? ` | Bid: ${o.bidAmountFormatted}` : ''}
                      </span>
                      <StatusBadge status={o.status}>{o.status}</StatusBadge>
                    </div>
                    {o.status === 'Bid Submitted' && (
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                        <button type="button" className="admin-btn-primary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.78rem' }} onClick={() => handleOfferBidDecision(o, 'approve')}>
                          Approve Bid
                        </button>
                        <button type="button" className="admin-btn-danger" style={{ padding: '0.3rem 0.7rem', fontSize: '0.78rem' }} onClick={() => handleOfferBidDecision(o, 'reject')}>
                          Reject Bid
                        </button>
                      </div>
                    )}
                    {Array.isArray(o.decisionHistory) && o.decisionHistory.length > 0 && (
                      <div style={{ marginTop: '0.35rem', color: 'var(--text-muted)', fontSize: '0.76rem' }}>
                        Latest: {o.decisionHistory[o.decisionHistory.length - 1].action} — {o.decisionHistory[o.decisionHistory.length - 1].note}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="admin-modal-footer" style={{ flexWrap: 'wrap' }}>
              {detailLoad.isActive !== false && detailLoad.status !== 'Delivered' && (
                <button
                  type="button"
                  className="admin-btn-danger"
                  onClick={() => handleDeactivateLoad(detailLoad)}
                >
                  Deactivate Load
                </button>
              )}
              {(detailLoad.isActive === false || detailLoad.isPublished === false) && detailLoad.status !== 'Delivered' && (
                <button
                  type="button"
                  className="admin-btn-primary"
                  onClick={() => handlePublishLoad(detailLoad)}
                >
                  Publish Load
                </button>
              )}
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => handleOpenEditModal(detailLoad)}
              >
                Edit Load
              </button>
              {!detailLoad.driver && detailLoad.isActive !== false && (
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

      {showCreateModal && (
        <div className="admin-modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="admin-modal-card dispatch-create-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>{editingLoadId ? `Edit Load — ${editingLoadId}` : 'Create & Post New Load'}</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B', marginTop: '0.2rem' }}>
                  {editingLoadId
                    ? 'Update load route, schedule, cargo details, rate, or publication status'
                    : 'Post an available load for Owner-Operators or dispatch directly to a Driver'}
                </p>
              </div>
              <button type="button" className="admin-modal-close" onClick={() => { setShowCreateModal(false); setEditingLoadId(null); }}><X size={16} /></button>
            </div>
            <form className="dispatch-create-form" onSubmit={handleCreateLoad}>
              <div className="dispatch-modal-scroll">
                {createError && <div className="admin-error-banner">{createError}</div>}

                <div className="dispatch-section-label">Route &amp; Schedule</div>
                <div className="dispatch-modal-grid">
                  <div className="admin-modal-field">
                    <label>Pickup City / Origin *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Dallas, TX"
                      value={createForm.origin}
                      onChange={(e) => setCreateForm((p) => ({ ...p, origin: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Delivery City / Destination *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Houston, TX"
                      value={createForm.destination}
                      onChange={(e) => setCreateForm((p) => ({ ...p, destination: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Pickup Address</label>
                    <input
                      type="text"
                      placeholder="e.g. 1200 Industrial Blvd"
                      value={createForm.pickupAddress}
                      onChange={(e) => setCreateForm((p) => ({ ...p, pickupAddress: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Delivery Address</label>
                    <input
                      type="text"
                      placeholder="e.g. 4500 Commerce Pkwy"
                      value={createForm.dropoffAddress}
                      onChange={(e) => setCreateForm((p) => ({ ...p, dropoffAddress: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Pickup Schedule</label>
                    <input
                      type="text"
                      value={createForm.pickupTime}
                      onChange={(e) => setCreateForm((p) => ({ ...p, pickupTime: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Delivery Schedule</label>
                    <input
                      type="text"
                      value={createForm.dropoffTime}
                      onChange={(e) => setCreateForm((p) => ({ ...p, dropoffTime: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="dispatch-section-label">Cargo, Equipment &amp; Rate</div>
                <div className="dispatch-modal-grid">
                  <div className="admin-modal-field">
                    <label>Cargo / Commodity *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Palletized Electronics"
                      value={createForm.commodity}
                      onChange={(e) => setCreateForm((p) => ({ ...p, commodity: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Weight</label>
                    <input
                      type="text"
                      placeholder="e.g. 24,000 lbs"
                      value={createForm.weight}
                      onChange={(e) => setCreateForm((p) => ({ ...p, weight: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Equipment Type *</label>
                    <select
                      value={createForm.equipment}
                      onChange={(e) => setCreateForm((p) => ({ ...p, equipment: e.target.value }))}
                    >
                      <option value="Dry Van">Dry Van</option>
                      <option value="Reefer">Reefer</option>
                      <option value="Flatbed">Flatbed</option>
                      <option value="Step Deck">Step Deck</option>
                      <option value="Lowboy">Lowboy</option>
                      <option value="Tanker">Tanker</option>
                      <option value="Auto Carrier">Auto Carrier</option>
                      <option value="Box Truck">Box Truck</option>
                    </select>
                  </div>
                  <div className="admin-modal-field">
                    <label>Distance (miles) *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={createForm.distanceMiles}
                      onChange={(e) => setCreateForm((p) => ({ ...p, distanceMiles: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Total Rate ($) *</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder="e.g. 1850"
                      value={createForm.totalAmount}
                      onChange={(e) => setCreateForm((p) => ({ ...p, totalAmount: e.target.value }))}
                    />
                  </div>
                  <div className="admin-modal-field">
                    <label>Load Status</label>
                    <select
                      value={createForm.driverId ? 'Assigned' : createForm.status}
                      disabled={Boolean(createForm.driverId)}
                      onChange={(e) => setCreateForm((p) => ({ ...p, status: e.target.value }))}
                    >
                      <option value="Available">Available</option>
                      <option value="Pending">Pending</option>
                      <option value="Assigned">Assigned</option>
                    </select>
                  </div>
                </div>

                <div className="dispatch-section-label">Dispatch &amp; Assignment</div>
                <div className="dispatch-modal-grid">
                  <div className="admin-modal-field">
                    <label>Responsible Owner-Operator</label>
                    <select
                      value={createForm.ownerId}
                      onChange={(e) => setCreateForm((p) => ({ ...p, ownerId: e.target.value }))}
                    >
                      <option value="">Open Load Board (Any Owner-Operator)</option>
                      {owners.map((op) => (
                        <option key={op._id || op.id} value={op._id || op.id}>
                          {op.name} {op.company ? `— ${op.company}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  {!editingLoadId ? (
                    <div className="admin-modal-field">
                      <label>Assign Driver (Optional)</label>
                      <select
                        value={createForm.driverId}
                        onChange={(e) => setCreateForm((p) => ({ ...p, driverId: e.target.value }))}
                      >
                        <option value="">Leave Unassigned (Owner selects driver)</option>
                        {assignableDrivers.map((d) => (
                          <option key={d.id || d.driverCode} value={d.id || d.driverCode}>
                            {d.name} ({d.truckId || d.driverCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="admin-modal-field">
                      <label>Publication Visibility</label>
                      <select
                        value={createForm.isPublished ? 'published' : 'draft'}
                        onChange={(e) => setCreateForm((p) => ({ ...p, isPublished: e.target.value === 'published' }))}
                      >
                        <option value="published">Published (Visible on Mobile App)</option>
                        <option value="draft">Draft (Hidden until Published)</option>
                      </select>
                    </div>
                  )}
                </div>
                {!editingLoadId && !createForm.driverId && (
                  <div className="admin-modal-field" style={{ marginTop: '0.25rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={createForm.isPublished}
                        onChange={(e) => setCreateForm((p) => ({ ...p, isPublished: e.target.checked }))}
                        style={{ width: 'auto' }}
                      />
                      Publish immediately to Owner Load Board
                    </label>
                  </div>
                )}
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="admin-btn-secondary" onClick={() => { setShowCreateModal(false); setEditingLoadId(null); }}>Cancel</button>
                <button type="submit" className="admin-btn-primary" disabled={creatingLoad}>
                  {creatingLoad ? (editingLoadId ? 'Saving...' : 'Creating...') : (editingLoadId ? 'Save Changes' : 'Create Load')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Dispatch;
