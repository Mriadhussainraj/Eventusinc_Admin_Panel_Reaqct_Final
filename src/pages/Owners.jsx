import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, ChevronDown, Check, Shield, CheckCircle2, Truck, Package, 
  UserPlus, Mail, Phone, BadgeCheck, MapPin, DollarSign, Star, ChevronRight, Box
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Owners.css';

const STATUSES = ['All Status', 'Active', 'Pending Verification', 'Suspended', 'Inactive'];

const Owners = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAdminAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All Status');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [operators, setOperators] = useState([]);
  const [summaryCounts, setSummaryCounts] = useState({
    totalOperators: 0,
    activeNow: 0,
    totalDrivers: 0,
    activeLoads: 0,
  });

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getOwners({ search: searchQuery, status: selectedStatus })
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.owners)) setOperators(res.owners);
        if (res.summary) setSummaryCounts(res.summary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, searchQuery, selectedStatus]);

  const summary = [
    { label: 'Total Operators', value: String(summaryCounts.totalOperators ?? operators.length), icon: <Shield size={22} />, styleClass: 'icon-blue' },
    { label: 'Active Now', value: String(summaryCounts.activeNow ?? 0), icon: <CheckCircle2 size={22} />, styleClass: 'icon-green' },
    { label: 'Total Drivers', value: String(summaryCounts.totalDrivers ?? 0), icon: <Truck size={22} />, styleClass: 'icon-gold' },
    { label: 'Active Loads', value: String(summaryCounts.activeLoads ?? 0), icon: <Package size={22} />, styleClass: 'icon-purple' }
  ];

  const getPayoutStyle = (payout) => {
    if (payout === 'Current' || payout === 'Active') return 'payout-current';
    if (payout === 'Pending Setup') return 'payout-pending';
    return 'payout-hold';
  };

  const filteredOperators = operators.filter(op => {
    const matchesStatus = selectedStatus === 'All Status' || op.status === selectedStatus;
    const q = searchQuery.toLowerCase();
    const matchesSearch = 
      op.name.toLowerCase().includes(q) || 
      op.company.toLowerCase().includes(q) || 
      op.email.toLowerCase().includes(q) ||
      String(op.loc || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="owners-page fade-in">
      <div className="owners-header-row">
        <div>
          <h2 className="owners-title">Owner Operators</h2>
          <p className="owners-subtitle">Manage all owner operator accounts and permissions</p>
        </div>
        <button className="btn-primary-gold" onClick={() => navigate('/applications')}>
          <UserPlus size={18} />
          View Applications
        </button>
      </div>

      <div className="owners-summary-bar">
        {summary.map((stat, i) => (
          <div key={i} className="owners-sum-card">
            <div className="owners-sum-data">
              <span className="sum-label">{stat.label}</span>
              <span className="sum-metric">{stat.value}</span>
            </div>
            <div className={`owners-sum-icon-box ${stat.styleClass}`}>
              {stat.icon}
            </div>
          </div>
        ))}
      </div>

      <div className="owners-actions">
        <div className="search-container owners-search-box" style={{ flex: 1, backgroundColor: 'var(--surface)', borderRadius: '12px', padding: '0.85rem 1.25rem', display: 'flex', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid var(--border)' }}>
          <Search size={18} color="#94A3B8" style={{ marginRight: '0.75rem', flexShrink: 0 }} />
          <input 
            type="text" 
            placeholder="Search by name, company, or location..." 
            style={{ border: 'none', outline: 'none', width: '100%', fontSize: '0.95rem', fontWeight: 500, color: 'var(--text-navy)', backgroundColor: 'transparent' }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="owners-status-dropdown" style={{ position: 'relative' }}>
          <button 
            className="owners-filter-btn"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--surface)', border: '1px solid var(--border)', padding: '0.85rem 1.25rem', borderRadius: '12px', fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-navy)', cursor: 'pointer', minWidth: '130px', justifyContent: 'space-between', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          >
            {selectedStatus} <ChevronDown size={16} />
          </button>
          
          {isDropdownOpen && (
            <div style={{ position: 'absolute', top: 'calc(100% + 0.5rem)', right: 0, backgroundColor: '#4B5563', borderRadius: '12px', minWidth: '200px', padding: '0.5rem', zIndex: 50, boxShadow: '0 10px 25px rgba(0,0,0,0.15)' }} className="fade-in owners-filter-menu">
              {STATUSES.map(status => (
                <button 
                  key={status}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', padding: '0.6rem 0.75rem', background: 'none', border: 'none', color: selectedStatus === status ? '#FFFFFF' : '#F3F4F6', fontWeight: selectedStatus === status ? 600 : 500, fontSize: '0.95rem', cursor: 'pointer', borderRadius: '8px', textAlign: 'left' }}
                  onClick={() => {
                    setSelectedStatus(status);
                    setIsDropdownOpen(false);
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  <Check size={16} style={{ marginRight: '8px', visibility: selectedStatus === status ? 'visible' : 'hidden' }} />
                  {status}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="owners-table-container">
        <div className="owners-grid owners-header">
          <div>Operator</div>
          <div>Contact</div>
          <div>Drivers</div>
          <div>Active Loads</div>
          <div>Revenue</div>
          <div>Status</div>
          <div>Payout</div>
          <div>Actions</div>
        </div>

        <div className="owners-rows">
          {filteredOperators.length === 0 ? (
            <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.92rem' }}>
              No owner operators found
            </div>
          ) : (
            filteredOperators.map((op, i) => (
            <div key={op._id || op.id || i} className="owners-grid owners-row">
              <div className="op-cell">
                <div className="op-avatar">{op.init}</div>
                <div className="op-info">
                  <div className="op-name-row">
                    <span className="op-name">{op.name}</span>
                    {op.status === 'Active' && <BadgeCheck size={14} color="#10B981" />}
                  </div>
                  <span className="op-company">{op.company}</span>
                  <div className="op-location">
                    <MapPin size={10} /> {op.loc || '-'}
                  </div>
                </div>
              </div>
              
              <div className="contact-cell">
                <div className="contact-row">
                  <Mail size={14} /> {op.email}
                </div>
                <div className="contact-row">
                  <Phone size={14} /> {op.phone || '-'}
                </div>
              </div>
              
              <div className="metric-cell">
                <div className="metric-row">
                  <Truck size={14} color="#C5973E" /> {op.drivers}
                </div>
                <span className="metric-sub">{op.completed} completed</span>
              </div>
              
              <div className="metric-cell">
                <div className="metric-row">
                  <Box size={14} color="#3B82F6" /> {op.loads}
                </div>
              </div>
              
              <div className="metric-cell">
                <div className="rev-val">
                  <DollarSign size={14} color="#10B981" /> {op.rev}
                </div>
                <div className="rev-star">
                  <Star size={12} color="#F59E0B" fill="#F59E0B" /> {op.rating}
                </div>
              </div>
              
              <div className="status-cell">
                <StatusBadge status={op.status}>{op.status}</StatusBadge>
                <span className="status-last">Last: {op.last}</span>
              </div>
              
              <div>
                <span className={`payout-pill ${getPayoutStyle(op.payout)}`}>
                  {op.payout}
                </span>
              </div>
              
              <div>
                <button className="text-gold-action" onClick={() => navigate(`/owners/${op.slug || op.init.toLowerCase()}`)}>
                  View Details <ChevronRight size={14} />
                </button>
              </div>
            </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Owners;
