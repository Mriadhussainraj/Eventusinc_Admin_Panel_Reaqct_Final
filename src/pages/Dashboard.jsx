import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Package, 
  Users, 
  Truck, 
  DollarSign, 
  TrendingUp,
  AlertCircle,
  FileCheck,
  ShieldAlert,
  ChevronRight
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import './Dashboard.css';
import StatusBadge from '../components/StatusBadge';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';

const StatCard = ({ icon, label, value, trend, isPositive = true, iconBg, iconColor }) => (
  <div className="stat-card premium-card">
    <div className="stat-header">
      <div className="icon-badge" style={{ backgroundColor: iconBg, color: iconColor }}>
        {icon}
      </div>
      {trend && (
        <div className={`stat-trend ${isPositive ? 'positive' : 'negative'}`}>
          <TrendingUp size={14} />
          <span>{trend}</span>
        </div>
      )}
    </div>
    <div className="stat-info">
      <h3 className="value">{value}</h3>
      <p className="label">{label}</p>
    </div>
  </div>
);

const EMPTY_LOAD_STATUS_STATS = [
  { label: 'In Transit', count: 0, color: '#10B981' },
  { label: 'Assigned', count: 0, color: '#3B82F6' },
  { label: 'Available', count: 0, color: '#C5973E' },
  { label: 'Delivered', count: 0, color: '#64748B' },
  { label: 'Pending', count: 0, color: '#F59E0B' },
];

const EMPTY_PIE_DATA = [
  { label: 'Assigned', count: 0, color: '#3B82F6' },
  { label: 'In Transit', count: 0, color: '#10B981' },
  { label: 'Pending', count: 0, color: '#F59E0B' },
  { label: 'Delivered', count: 0, color: '#64748B' },
  { label: 'Available', count: 0, color: '#C5973E' },
];

const EMPTY_REVENUE_DATA = [
  { name: 'Mon', revenue: 0 },
  { name: 'Tue', revenue: 0 },
  { name: 'Wed', revenue: 0 },
  { name: 'Thu', revenue: 0 },
  { name: 'Fri', revenue: 0 },
  { name: 'Sat', revenue: 0 },
  { name: 'Sun', revenue: 0 },
];

const Dashboard = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAdminAuth();
  const [stats, setStats] = useState({
    totalLoads: 0,
    activeDrivers: 0,
    inTransit: 0,
    revenueWeek: '$0',
    revenueWeekTrend: '0%',
    isPositive: true,
  });
  const [recentLoads, setRecentLoads] = useState([]);
  const [driverStatuses, setDriverStatuses] = useState([]);
  const [loadStatusStats, setLoadStatusStats] = useState(EMPTY_LOAD_STATUS_STATS);
  const [pieData, setPieData] = useState(EMPTY_PIE_DATA);
  const [revenueData, setRevenueData] = useState(EMPTY_REVENUE_DATA);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    adminApi
      .getDashboard()
      .then((res) => {
        if (!active) return;
        if (res.stats) setStats(res.stats);
        if (Array.isArray(res.recentLoads)) setRecentLoads(res.recentLoads);
        if (Array.isArray(res.driverStatuses)) setDriverStatuses(res.driverStatuses);
        if (Array.isArray(res.loadStatusStats)) setLoadStatusStats(res.loadStatusStats);
        if (Array.isArray(res.pieData)) setPieData(res.pieData);
        if (Array.isArray(res.weeklyRevenue)) setRevenueData(res.weeklyRevenue);
        if (Array.isArray(res.alertsAndCompliance)) setAlerts(res.alertsAndCompliance);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const renderAlertIcon = (severity) => {
    if (severity === 'danger') return <ShieldAlert size={20} />;
    if (severity === 'warning') return <AlertCircle size={20} />;
    return <FileCheck size={20} />;
  };

  return (
    <div className="dashboard-page fade-in">
      <div className="page-header">
        <h2 className="dashboard-title">Admin Dashboard</h2>
        <p className="dashboard-subtitle">Fleet overview and dispatch management</p>
      </div>

      <div className="stats-grid">
        <StatCard 
          icon={<Package size={20} />} 
          label="Total Loads" 
          value={String(stats.totalLoads ?? 0)} 
          iconBg="#EFF6FF" 
          iconColor="#3B82F6"
        />
        <StatCard 
          icon={<Users size={20} />} 
          label="Active Drivers" 
          value={String(stats.activeDrivers ?? 0)} 
          iconBg="#ECFDF5" 
          iconColor="#10B981"
        />
        <StatCard 
          icon={<Truck size={20} />} 
          label="In Transit" 
          value={String(stats.inTransit ?? 0)} 
          iconBg="#FFF7ED" 
          iconColor="#F97316"
        />
        <StatCard 
          icon={<DollarSign size={20} />} 
          label="Revenue (Week)" 
          value={stats.revenueWeek || '$0'} 
          iconBg="#F5F3FF" 
          iconColor="#8B5CF6"
          trend={stats.revenueWeekTrend || '0%'}
          isPositive={stats.isPositive !== false}
        />
      </div>

      <div className="dashboard-content main-grid">
        <div className="content-left">
          <div className="main-chart premium-card">
            <div className="section-header">
              <h3>Weekly Revenue</h3>
            </div>
            <div className="chart-container" style={{ height: '300px', width: '100%', marginTop: '1rem' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={revenueData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  barCategoryGap="15%"
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#94A3B8', fontSize: 13, fontWeight: 600 }}
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#94A3B8', fontSize: 13, fontWeight: 600 }}
                    tickFormatter={(value) => `$${value >= 1000 ? `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k` : value}`}
                    domain={[0, 'auto']}
                  />
                  <RechartsTooltip 
                    cursor={{ fill: 'var(--surface-hover)' }}
                    contentStyle={{ backgroundColor: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', fontWeight: 600, color: 'var(--text-navy)' }}
                    itemStyle={{ color: 'var(--text-navy)', fontWeight: 600 }}
                    labelStyle={{ color: 'var(--text-navy)', fontWeight: 700 }}
                  />
                  <Bar 
                    dataKey="revenue" 
                    fill="#C5973E" 
                    radius={[0, 0, 0, 0]} 
                    animationDuration={1500}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="recent-loads premium-card">
            <div className="section-header">
              <h3>Recent Loads</h3>
              <button className="view-all-btn" onClick={() => navigate('/dispatch')}>View All <ChevronRight size={14} /></button>
            </div>
            <div className="load-list">
              {recentLoads.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
                  No recent loads yet
                </div>
              ) : (
                recentLoads.map((load, i) => (
                  <div key={load._id || load.loadId || i} className="load-item">
                    <div className="load-info">
                      <p className="load-route">{load.route}</p>
                      <p className="load-id">{load.subtitle || load.id}</p>
                    </div>
                    <div className="load-meta" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                      <p className="load-price" style={{ marginBottom: 0 }}>{load.price}</p>
                      <StatusBadge status={load.status}>{load.status}</StatusBadge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="content-right">
          <div className="load-status premium-card">
            <div className="section-header">
              <h3>Load Status</h3>
            </div>
            <div className="donut-chart-wrapper" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div className="donut-visual" style={{ width: '100%', height: '220px', marginBottom: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {pieData.every((entry) => Number(entry.count || 0) === 0) ? (
                  <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
                    No load status data yet
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        startAngle={90}
                        endAngle={-270}
                        innerRadius="50%"
                        outerRadius="85%"
                        paddingAngle={4}
                        dataKey="count"
                        stroke="none"
                        animationDuration={1500}
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip 
                        contentStyle={{ backgroundColor: 'var(--surface)', borderRadius: '12px', border: '1px solid var(--border)', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', color: 'var(--text-navy)' }}
                        itemStyle={{ color: 'var(--text-navy)', fontWeight: 600 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="donut-legend">
                {loadStatusStats.map((stat, i) => (
                  <div key={i} className="legend-item">
                    <div className="legend-left">
                      <span className="dot" style={{ backgroundColor: stat.color }}></span>
                      <span className="legend-label">{stat.label}</span>
                    </div>
                    <span className="legend-value">{stat.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="driver-status premium-card">
            <div className="section-header">
              <h3>Driver Status</h3>
              <button className="view-all-btn" onClick={() => navigate('/drivers')}>View All <ChevronRight size={14} /></button>
            </div>
            <div className="driver-list">
              {driverStatuses.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
                  No drivers registered yet
                </div>
              ) : (
                driverStatuses.map((driver, i) => (
                  <div key={driver.id || i} className="driver-item">
                    <div className="driver-avatar-circle">
                      {driver.initials || driver.name.split(' ').map(n => n[0]).join('')}
                      <span className={`status-dot ${driver.isOnline === false ? 'offline' : 'online'}`}></span>
                    </div>
                    <div className="driver-info">
                      <p className="driver-name">{driver.name}</p>
                      <p className="driver-location">{driver.location}</p>
                    </div>
                    <StatusBadge status={driver.status}>{driver.status}</StatusBadge>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="alerts-section">
        <div className="section-header">
          <h3>Alerts &amp; Compliance</h3>
          <button className="view-all-btn" onClick={() => navigate('/compliance')}>View All <ChevronRight size={14} /></button>
        </div>
        <div className="alerts-grid">
          {alerts.length === 0 ? (
            <div className="alert-card" style={{ gridColumn: '1 / -1', justifyContent: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
              No active compliance alerts
            </div>
          ) : (
            alerts.map((alertItem, idx) => (
              <div key={idx} className={`alert-card ${alertItem.severity}`}>
                <div className="alert-icon-wrapper">
                  {renderAlertIcon(alertItem.severity)}
                </div>
                <div className="alert-info">
                  <h4>{alertItem.title}</h4>
                  <p>{alertItem.message}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
