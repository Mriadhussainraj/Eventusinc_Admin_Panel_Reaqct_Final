import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search, Download, ExternalLink, DollarSign,
  CheckCircle2, Clock, AlertTriangle, TrendingUp,
  Calendar, Eye, CreditCard, Activity, X,
  MapPin, Truck, User, Hash, ArrowRight, Timer
} from 'lucide-react';
import {
  XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Area, AreaChart
} from 'recharts';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Payments.css';

/* ─── Chart datasets per period (fallback) ─── */
const chartDatasets = {
  'Last 30 Days': [
    { name: 'Week 1', payout: 38000 },
    { name: 'Week 2', payout: 42000 },
    { name: 'Week 3', payout: 35000 },
    { name: 'Week 4', payout: 48000 },
    { name: 'Week 5', payout: 50000 },
    { name: 'Week 6', payout: 58000 },
  ],
  'Last 60 Days': [
    { name: 'Week 1', payout: 28000 },
    { name: 'Week 2', payout: 32000 },
    { name: 'Week 3', payout: 30000 },
    { name: 'Week 4', payout: 36000 },
    { name: 'Week 5', payout: 38000 },
    { name: 'Week 6', payout: 42000 },
    { name: 'Week 7', payout: 45000 },
    { name: 'Week 8', payout: 50000 },
    { name: 'Week 9', payout: 48000 },
    { name: 'Week 10', payout: 58000 },
  ],
  'Last 90 Days': [
    { name: 'Wk 1', payout: 18000 },
    { name: 'Wk 2', payout: 22000 },
    { name: 'Wk 3', payout: 25000 },
    { name: 'Wk 4', payout: 20000 },
    { name: 'Wk 5', payout: 28000 },
    { name: 'Wk 6', payout: 33000 },
    { name: 'Wk 7', payout: 30000 },
    { name: 'Wk 8', payout: 36000 },
    { name: 'Wk 9', payout: 38000 },
    { name: 'Wk 10', payout: 42000 },
    { name: 'Wk 11', payout: 45000 },
    { name: 'Wk 12', payout: 58000 },
  ],
};

const initialPayouts = [
  {
    id: 'PAY-1001', sub: 'po_3OxxxxxxxxxxA',
    operator: 'Michael Rodriguez', init: 'MR', color: '#C5973E',
    period: 'Feb 8-14, 2024', loads: 3, amount: 4850.00,
    status: 'Completed', date: '2024-02-15',
    eta: 'Delivered', etaDate: '2024-02-15',
    route: 'Los Angeles → Phoenix', truckId: 'TRK-042',
  },
  {
    id: 'PAY-1002', sub: 'po_3OxxxxxxxxxxB',
    operator: 'Sarah Mitchell', init: 'SM', color: '#10B981',
    period: 'Feb 8-14, 2024', loads: 5, amount: 6420.00,
    status: 'Completed', date: '2024-02-15',
    eta: 'Delivered', etaDate: '2024-02-15',
    route: 'Houston → Dallas', truckId: 'TRK-017',
  },
  {
    id: 'PAY-1003', sub: 'po_3OxxxxxxxxxxC',
    operator: 'David Chen', init: 'DC', color: '#6366F1',
    period: 'Feb 9-15, 2024', loads: 7, amount: 8910.00,
    status: 'Pending', date: '2024-02-16',
    eta: 'Feb 18, 6:00 PM', etaDate: '2024-02-18',
    route: 'Chicago → Detroit', truckId: 'TRK-088',
  },
  {
    id: 'PAY-1004', sub: 'po_3OxxxxxxxxxxD',
    operator: 'Jennifer Williams', init: 'JW', color: '#8B5CF6',
    period: 'Feb 9-15, 2024', loads: 2, amount: 2340.00,
    status: 'Pending', date: '2024-02-16',
    eta: 'Feb 19, 2:00 PM', etaDate: '2024-02-19',
    route: 'Seattle → Portland', truckId: 'TRK-031',
  },
  {
    id: 'PAY-1005', sub: 'po_3OxxxxxxxxxxE',
    operator: 'Robert Thompson', init: 'RT', color: '#F59E0B',
    period: 'Feb 10-16, 2024', loads: 6, amount: 7230.00,
    status: 'Processing', date: '2024-02-17',
    eta: 'Feb 17, 10:00 PM', etaDate: '2024-02-17',
    route: 'New York → Boston', truckId: 'TRK-065',
  },
  {
    id: 'PAY-1006', sub: 'po_3OxxxxxxxxxxF',
    operator: 'Maria Garcia', init: 'MG', color: '#EF4444',
    period: 'Feb 6-12, 2024', loads: 1, amount: 1580.00,
    status: 'Failed', failNote: 'Invalid bank account information', date: '2024-02-13',
    eta: 'N/A', etaDate: null,
    route: 'Miami → Orlando', truckId: 'TRK-009',
  },
];

/* ─── Animated counter hook ─── */
function useCountUp(target, duration = 1200, prefix = '', decimals = 0) {
  const [val, setVal] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) {
      const id = requestAnimationFrame(() => setVal(target));
      return () => cancelAnimationFrame(id);
    }
    started.current = true;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setVal(+(target * ease).toFixed(decimals));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration, decimals]);
  return prefix + Number(val || 0).toLocaleString('en-US', decimals ? { minimumFractionDigits: decimals } : {});
}

/* ─── Stat card ─── */
function StatCard({ label, icon, iconClass, valueRaw, valueSuffix = '', sub, isChange }) {
  const displayVal = useCountUp(
    typeof valueRaw === 'number' ? valueRaw : 0,
    1300,
    typeof valueRaw === 'number' && valueSuffix === '$' ? '$' : '',
    typeof valueRaw === 'number' && valueSuffix === '$' ? 2 : 0
  );

  return (
    <div className="pay-stat-card">
      <div className="pay-stat-top">
        <span className="pay-stat-label">{label}</span>
        <div className={`pay-stat-icon ${iconClass}`}>{icon}</div>
      </div>
      <div className="pay-stat-val">
        {typeof valueRaw === 'number' ? displayVal : valueRaw}
      </div>
      {isChange
        ? <div className="pay-stat-change"><TrendingUp size={14} /> {isChange}</div>
        : <div className="pay-stat-sub">{sub}</div>
      }
    </div>
  );
}

/* ─── Custom Tooltip ─── */
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="pay-tooltip">
        <p className="pay-tooltip-label">{label}</p>
        <p className="pay-tooltip-val">${payload[0].value.toLocaleString()}</p>
      </div>
    );
  }
  return null;
};

/* ─── Status helpers ─── */
const getStatusIcon = (status) => {
  switch (status) {
    case 'Completed': return <CheckCircle2 size={12} />;
    case 'Pending': return <Clock size={12} />;
    case 'Processing': return <Activity size={12} />;
    case 'Failed': return <AlertTriangle size={12} />;
    default: return null;
  }
};

const getEtaClass = (status) => {
  if (status === 'Completed') return 'eta-delivered';
  if (status === 'Failed') return 'eta-na';
  if (status === 'Processing') return 'eta-soon';
  return 'eta-pending';
};

/* ─── Detail Modal ─── */
function DetailModal({ payout, onClose, onAction }) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Payout Details</h3>
            <p className="modal-sub">{payout.id} · {payout.sub}</p>
          </div>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>

        {/* Status Banner */}
        <div className={`modal-status-banner modal-banner-${payout.status.toLowerCase()}`}>
          {getStatusIcon(payout.status)}
          <span>{payout.status}</span>
          {payout.failNote && <span className="modal-fail-note">— {payout.failNote}</span>}
        </div>

        {/* Details Grid */}
        <div className="modal-details-grid">
          <div className="modal-detail-item">
            <User size={14} className="modal-detail-icon" />
            <div>
              <p className="modal-detail-label">Owner Operator</p>
              <p className="modal-detail-val">{payout.operator}</p>
            </div>
          </div>
          <div className="modal-detail-item">
            <Hash size={14} className="modal-detail-icon" />
            <div>
              <p className="modal-detail-label">Truck ID</p>
              <p className="modal-detail-val">{payout.truckId}</p>
            </div>
          </div>
          <div className="modal-detail-item">
            <MapPin size={14} className="modal-detail-icon" />
            <div>
              <p className="modal-detail-label">Route</p>
              <p className="modal-detail-val">{payout.route}</p>
            </div>
          </div>
          <div className="modal-detail-item">
            <Calendar size={14} className="modal-detail-icon" />
            <div>
              <p className="modal-detail-label">Period</p>
              <p className="modal-detail-val">{payout.period}</p>
            </div>
          </div>
          <div className="modal-detail-item">
            <Truck size={14} className="modal-detail-icon" />
            <div>
              <p className="modal-detail-label">Loads</p>
              <p className="modal-detail-val">{payout.loads} loads</p>
            </div>
          </div>
          <div className="modal-detail-item">
            <DollarSign size={14} className="modal-detail-icon" />
            <div>
              <p className="modal-detail-label">Amount</p>
              <p className="modal-detail-val modal-amount">${payout.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
            </div>
          </div>
          <div className="modal-detail-item">
            <Timer size={14} className="modal-detail-icon" />
            <div>
              <p className="modal-detail-label">ETA</p>
              <p className={`modal-detail-val modal-eta-val ${getEtaClass(payout.status)}`}>{payout.eta}</p>
            </div>
          </div>
          <div className="modal-detail-item">
            <Calendar size={14} className="modal-detail-icon" />
            <div>
              <p className="modal-detail-label">Payment Date</p>
              <p className="modal-detail-val">{payout.date}</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
          <button className="modal-btn-secondary" onClick={onClose}>Close</button>
          {payout.status === 'Failed' && (
            <button className="modal-btn-secondary" onClick={() => onAction(payout, 'retry')}>
              Retry Payout
            </button>
          )}
          {(payout.status === 'Pending' || payout.status === 'Processing') && (
            <button className="modal-btn-secondary" onClick={() => onAction(payout, 'complete')}>
              Approve &amp; Complete
            </button>
          )}
          <button className="modal-btn-primary" onClick={() => window.open('https://dashboard.stripe.com', '_blank')}>
            <CreditCard size={14} /> View in Stripe <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Component ─── */
const Payments = () => {
  const { isAuthenticated } = useAdminAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [chartPeriod, setChartPeriod] = useState('Last 30 Days');
  const [chartKey, setChartKey] = useState(0);
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [payouts, setPayouts] = useState(initialPayouts);
  const [stats, setStats] = useState({
    totalPayouts: { amount: 31330, changeLabel: '+12.5% vs last week' },
    completed: { amount: 11270, sub: '2 transactions' },
    pending: { amount: 18480, sub: '3 transactions' },
    failed: { count: 1, sub: 'Requires attention' },
  });
  const [chartData, setChartData] = useState(chartDatasets['Last 30 Days']);
  const [feedback, setFeedback] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const fetchPayments = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getPayments({ period: chartPeriod, search: searchTerm, status: statusFilter })
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.payouts)) setPayouts(res.payouts);
        if (res.stats) setStats(res.stats);
        if (Array.isArray(res.chartData)) setChartData(res.chartData);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, chartPeriod, searchTerm, statusFilter, reloadTick]);

  const activeChartData = isAuthenticated ? chartData : chartDatasets[chartPeriod] || chartData;

  const handlePeriodChange = (e) => {
    setChartPeriod(e.target.value);
    setChartKey(k => k + 1);
  };

  const handleExportReport = async () => {
    if (isAuthenticated) {
      try {
        await adminApi.downloadFile(
          `/admin/payments/export?status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(searchTerm)}`,
          'payments_report.csv'
        );
        setFeedback('Exported payments_report.csv');
        return;
      } catch (err) {
        setFeedback(err.message || 'Export failed');
        return;
      }
    }
    const headers = 'Payout ID,Stripe ID,Operator,Period,Loads,Amount,Status,Date';
    const rows = payouts.map((p) => [p.id, p.sub, p.operator, p.period, p.loads, p.amount, p.status, p.date].join(','));
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'payments_report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePayoutAction = async (payout, action) => {
    try {
      const res = await adminApi.updatePaymentStatus(payout.id, { action });
      setFeedback(res.message || `Payout ${payout.id} updated`);
      setSelectedPayout(res.payout || null);
      await fetchPayments();
    } catch (err) {
      setFeedback(err.message || 'Payout action failed');
    }
  };

  const filteredPayouts = payouts.filter(p => {
    const matchSearch = p.operator.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === 'All Status' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="payments-page fade-in">
      {/* Header */}
      <div className="payments-header">
        <div className="payments-title-group">
          <h2 className="payments-title">Payments &amp; Payouts</h2>
          <p className="payments-subtitle">Monitor Stripe payouts and payment status</p>
        </div>
        <div className="payments-header-actions">
          <button className="btn-export-pay" onClick={handleExportReport}>
            <Download size={16} /> Export Report
          </button>
          <button className="btn-stripe" onClick={() => window.open('https://dashboard.stripe.com', '_blank')}>
            <CreditCard size={16} /> View in Stripe
          </button>
        </div>
      </div>

      {feedback && (
        <div className="admin-feedback-banner">
          <span>{feedback}</span>
          <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="pay-stats-grid">
        <StatCard
          label="Total Payouts" iconClass="icon-blue-pay"
          icon={<DollarSign size={16} />}
          valueRaw={stats.totalPayouts?.amount ?? 31330} valueSuffix="$"
          isChange={stats.totalPayouts?.changeLabel || '+12.5% vs last week'}
        />
        <StatCard
          label="Completed" iconClass="icon-green-pay"
          icon={<CheckCircle2 size={16} />}
          valueRaw={stats.completed?.amount ?? 11270} valueSuffix="$"
          sub={stats.completed?.sub || '2 transactions'}
        />
        <StatCard
          label="Pending" iconClass="icon-orange-pay"
          icon={<Clock size={16} />}
          valueRaw={stats.pending?.amount ?? 18480} valueSuffix="$"
          sub={stats.pending?.sub || '3 transactions'}
        />
        <StatCard
          label="Failed" iconClass="icon-red-pay"
          icon={<AlertTriangle size={16} />}
          valueRaw={stats.failed?.count ?? 1}
          sub={stats.failed?.sub || 'Requires attention'}
        />
      </div>

      {/* Payout Trends Chart */}
      <div className="pay-chart-section">
        <div className="pay-chart-header">
          <h3 className="pay-chart-title">Payout Trends</h3>
          <select className="pay-period-select" value={chartPeriod} onChange={handlePeriodChange}>
            <option>Last 30 Days</option>
            <option>Last 60 Days</option>
            <option>Last 90 Days</option>
          </select>
        </div>

        {/* Animated chart – key forces full re-mount when period changes */}
        <div className="pay-chart-animate-wrapper" key={chartKey}>
          <ResponsiveContainer width="100%" height={290}>
            <AreaChart data={activeChartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
              <defs>
                <linearGradient id="payGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={true} />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
                tickFormatter={(v) => `$${v / 1000}k`}
                domain={[0, 60000]}
                ticks={[0, 15000, 30000, 45000, 60000]}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="payout"
                stroke="#3B82F6"
                strokeWidth={2.5}
                fill="url(#payGrad)"
                dot={{ r: 4, fill: '#3B82F6', stroke: '#fff', strokeWidth: 2 }}
                activeDot={{ r: 7, fill: '#3B82F6', stroke: '#fff', strokeWidth: 2.5 }}
                isAnimationActive={true}
                animationDuration={1400}
                animationEasing="ease-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="pay-filters">
        <div className="pay-search-box">
          <Search size={18} color="#94A3B8" />
          <input
            type="text"
            placeholder="Search by owner operator or payout ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          className="pay-filter-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option>All Status</option>
          <option>Completed</option>
          <option>Pending</option>
          <option>Processing</option>
          <option>Failed</option>
        </select>
      </div>

      {/* Payout Table */}
      <div className="pay-table-wrapper">
        <div className="pay-grid pay-table-header">
          <div>Payout ID</div>
          <div>Owner Operator</div>
          <div>Period</div>
          <div>Loads</div>
          <div>Amount</div>
          <div>Status</div>
          <div>ETA / Date</div>
          <div style={{ textAlign: 'right' }}>Actions</div>
        </div>

        <div className="pay-rows">
          {filteredPayouts.map((p) => (
            <div key={p.id} className="pay-grid pay-row">
              <div className="pay-id-cell">
                <span className="pay-id-main">{p.id}</span>
                <span className="pay-id-sub">{p.sub}</span>
              </div>

              <div className="pay-op-cell">
                <div className="pay-avatar" style={{ backgroundColor: p.color }}>{p.init}</div>
                <span className="pay-op-name">{p.operator}</span>
              </div>

              <div className="pay-period-cell">
                <Calendar size={14} color="#94A3B8" />
                <span>{p.period}</span>
              </div>

              <div className="pay-loads-cell">{p.loads} loads</div>

              <div className="pay-amount-cell">
                ${p.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>

              <div className="pay-status-cell">
                <span className={`pay-status-badge pay-badge-${p.status.toLowerCase()}`}>
                  {getStatusIcon(p.status)}
                  {p.status}
                </span>
                {p.failNote && <span className="pay-fail-note">{p.failNote}</span>}
              </div>

              <div className="pay-eta-cell">
                <span className={`pay-eta-main ${getEtaClass(p.status)}`}>{p.eta}</span>
                <span className="pay-eta-date">{p.date}</span>
              </div>

              <div className="pay-actions-cell">
                <button className="pay-action-icon" title="View Details" onClick={() => setSelectedPayout(p)}>
                  <Eye size={16} />
                </button>
                <button className="pay-action-icon" title="View in Stripe" onClick={() => window.open('https://dashboard.stripe.com', '_blank')}>
                  <ExternalLink size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal */}
      {selectedPayout && (
        <DetailModal
          payout={selectedPayout}
          onClose={() => setSelectedPayout(null)}
          onAction={handlePayoutAction}
        />
      )}
    </div>
  );
};

export default Payments;
