import React, { useState, useEffect, useCallback } from 'react';
import { Truck, CheckCircle2, Fuel, AlertTriangle, MapPin, Wrench, X } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Fleet.css';

const DEFAULT_VEHICLES = [
  { id: 'TRK-1001', driver: 'Marcus Johnson', status: 'Active', location: 'Lubbock, TX', mileage: '117,378 mi', fuel: 48, serviceDist: '1267', healthy: false },
  { id: 'TRK-1002', driver: 'David Kim', status: 'Active', location: 'Houston, TX', mileage: '88,723 mi', fuel: 53, serviceDist: '3278', healthy: true },
  { id: 'TRK-1003', driver: 'Carlos Rivera', status: 'Idle', location: 'Oklahoma City, OK', mileage: '109,663 mi', fuel: 61, serviceDist: '2151', healthy: false },
  { id: 'TRK-1004', driver: 'James Wilson', status: 'Parked', location: 'Dallas, TX', mileage: '192,953 mi', fuel: 49, serviceDist: '2858', healthy: true },
  { id: 'TRK-1005', driver: 'Alex Thompson', status: 'Parked', location: 'Austin, TX', mileage: '180,415 mi', fuel: 77, serviceDist: '3069', healthy: false },
];

const Fleet = () => {
  const { isAuthenticated } = useAdminAuth();
  const [vehicles, setVehicles] = useState(DEFAULT_VEHICLES);
  const [summary, setSummary] = useState({ totalTrucks: 5, active: 2, avgFuel: '58%', needsAttention: 3 });
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const fetchFleet = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getFleet()
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.vehicles)) setVehicles(res.vehicles);
        if (res.summary) setSummary(res.summary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, reloadTick]);

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    if (!editingVehicle) return;
    try {
      const res = await adminApi.updateVehicle(editingVehicle.truckId || editingVehicle.id, {
        status: editingVehicle.status,
        location: editingVehicle.location,
        fuel: Number(editingVehicle.fuel),
        healthy: Boolean(editingVehicle.healthy),
      });
      setFeedback(res.message || 'Vehicle updated');
      setEditingVehicle(null);
      await fetchFleet();
    } catch (err) {
      setFeedback(err.message || 'Failed to update vehicle');
    }
  };

  const summaryCards = [
    { icon: <Truck size={24} color="#3B82F6" strokeWidth={2} />, value: String(summary.totalTrucks ?? vehicles.length), label: 'Total Trucks' },
    { icon: <CheckCircle2 size={24} color="#10B981" strokeWidth={2} />, value: String(summary.active ?? 2), label: 'Active' },
    { icon: <Fuel size={24} color="#C5973E" strokeWidth={2} />, value: summary.avgFuel || '58%', label: 'Avg Fuel' },
    { icon: <AlertTriangle size={24} color="#F59E0B" strokeWidth={2} />, value: String(summary.needsAttention ?? 3), label: 'Needs Attention' }
  ];

  return (
    <>
      <div className="fleet-page fade-in">
        <h2 className="fleet-title">Fleet Overview</h2>
        <p className="fleet-subtitle">{vehicles.length} vehicles in fleet</p>

        {feedback && (
          <div className="admin-feedback-banner">
            <span>{feedback}</span>
            <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
          </div>
        )}

        {/* Summary KPI Grid */}
        <div className="summary-grid">
          {summaryCards.map((card, i) => (
            <div key={i} className="summary-card">
              <div className="sum-icon-wrapper">
                {card.icon}
              </div>
              <div className="sum-value">{card.value}</div>
              <div className="sum-label">{card.label}</div>
            </div>
          ))}
        </div>

        {/* Vehicles Fleet Grid */}
        <div className="vehicles-grid">
          {vehicles.map((v, i) => (
            <div
              key={v._id || v.id || i}
              className="vehicle-card"
              style={{ cursor: 'pointer' }}
              onClick={() => setEditingVehicle({ ...v })}
            >
              
              {/* Header block */}
              <div className="v-header">
                <div className="v-identity">
                  <div className="v-truck-circle">
                    <Truck size={20} strokeWidth={2} />
                  </div>
                  <div className="v-title-block">
                    <span className="v-truck-id">{v.id}</span>
                    <span className="v-driver-name">{v.driver}</span>
                  </div>
                </div>
                <StatusBadge status={v.status}>{v.status}</StatusBadge>
              </div>

              {/* Location row */}
              <div className="v-location">
                <MapPin size={14} /> {v.location}
              </div>

              {/* Mileage stat */}
              <div className="v-stat-row">
                <span className="v-stat-label">Mileage</span>
                <span className="v-stat-value">{v.mileage}</span>
              </div>

              {/* Fuel level stat */}
              <div className="v-stat-row">
                <span className="v-stat-label">Fuel Level</span>
                <span className="v-stat-value">{v.fuel}%</span>
              </div>

              {/* Progress/Fuel Bar */}
              <div className="v-progress-container">
                <div 
                  className="v-progress-fill" 
                  style={{ 
                    width: `${v.fuel}%`, 
                    backgroundColor: v.fuel < 50 ? '#F59E0B' : '#10B981' 
                  }}
                ></div>
              </div>

              {/* Divider */}
              <hr className="v-divider" />

              {/* Service & Diagnostic Row */}
              <div className="v-service-row">
                <div className="v-service-due">
                  <Wrench size={14} /> Service in {v.serviceDist} mi
                </div>
                <div className={`v-service-status ${v.healthy ? 'healthy' : 'check'}`}>
                  {v.healthy ? (
                    <><CheckCircle2 size={14} /> Healthy</>
                  ) : (
                    <><AlertTriangle size={14} /> Check</>
                  )}
                </div>
              </div>

            </div>
          ))}
        </div>
      </div>

      {editingVehicle && (
        <div className="admin-modal-overlay" onClick={() => setEditingVehicle(null)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Manage Truck — {editingVehicle.id}</h3>
                <p style={{ fontSize: '0.84rem', color: '#64748B' }}>Driver: {editingVehicle.driver}</p>
              </div>
              <button className="admin-modal-close" onClick={() => setEditingVehicle(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveVehicle}>
              <div className="admin-modal-field">
                <label>Operational Status</label>
                <select value={editingVehicle.status} onChange={(e) => setEditingVehicle((p) => ({ ...p, status: e.target.value }))}>
                  <option value="Active">Active</option>
                  <option value="Idle">Idle</option>
                  <option value="Parked">Parked</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>
              <div className="admin-modal-field">
                <label>Location</label>
                <input type="text" value={editingVehicle.location} onChange={(e) => setEditingVehicle((p) => ({ ...p, location: e.target.value }))} />
              </div>
              <div className="admin-modal-field">
                <label>Fuel Level (%)</label>
                <input type="number" min="0" max="100" value={editingVehicle.fuel} onChange={(e) => setEditingVehicle((p) => ({ ...p, fuel: e.target.value }))} />
              </div>
              <div className="admin-modal-field">
                <label>Diagnostic Health</label>
                <select value={String(editingVehicle.healthy)} onChange={(e) => setEditingVehicle((p) => ({ ...p, healthy: e.target.value === 'true' }))}>
                  <option value="true">Healthy</option>
                  <option value="false">Needs Inspection Check</option>
                </select>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="admin-btn-secondary" onClick={() => setEditingVehicle(null)}>Cancel</button>
                <button type="submit" className="admin-btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Fleet;
