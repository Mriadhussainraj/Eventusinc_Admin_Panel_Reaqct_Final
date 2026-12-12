import React, { useState, useEffect } from 'react';
import {
  Download,
  TrendingUp,
  BarChart2,
  Clock,
  FileText
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';
import adminApi from '../services/adminApi';
import { useAdminAuth } from '../context/adminAuthState';
import './Reports.css';

const Reports = () => {
  const { isAuthenticated } = useAdminAuth();
  const [revenueData, setRevenueData] = useState([]);
  const [loadCompletionData, setLoadCompletionData] = useState([]);
  const [summaryData, setSummaryData] = useState([]);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    adminApi
      .getReports()
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.revenueTrend)) setRevenueData(res.revenueTrend);
        if (Array.isArray(res.loadCompletion)) setLoadCompletionData(res.loadCompletion);
        if (Array.isArray(res.monthlySummary)) setSummaryData(res.monthlySummary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleExport = async () => {
    if (isAuthenticated) {
      try {
        await adminApi.downloadFile('/admin/reports/export', 'reports_summary.csv');
        setFeedback('Exported reports_summary.csv');
        return;
      } catch (err) {
        setFeedback(err.message || 'Export failed');
        return;
      }
    }

    const headers = ['Month', 'Revenue', 'Loads', 'Cancelled', 'Completion Rate'];
    const csvContent = [
      headers.join(','),
      ...summaryData.map(row => [
        row.month,
        row.revenue.replace(/,/g, ''),
        row.loads,
        row.cancelled,
        row.rate
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'reports_summary.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="reports-page fade-in">
      <div className="reports-header">
        <div className="reports-title-group">
          <h2 className="reports-title">Reports</h2>
          <p className="reports-subtitle">Analytics and performance insights</p>
        </div>
        <button className="btn-export-all" onClick={handleExport}>
          <Download size={16} /> Export All
        </button>
      </div>

      {feedback && (
        <div className="admin-feedback-banner">
          <span>{feedback}</span>
          <button onClick={() => setFeedback('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>×</button>
        </div>
      )}

      <div className="reports-stats-grid">
        <div className="report-stat-card">
          <div className="report-stat-icon-box icon-gold">
            <TrendingUp size={20} />
          </div>
          <div className="report-stat-info">
            <h4 className="report-stat-name">Revenue Report</h4>
            <p className="report-stat-desc">Monthly revenue breakdown</p>
          </div>
        </div>
        <div className="report-stat-card">
          <div className="report-stat-icon-box icon-orange">
            <BarChart2 size={20} />
          </div>
          <div className="report-stat-info">
            <h4 className="report-stat-name">Load Analytics</h4>
            <p className="report-stat-desc">Load completion metrics</p>
          </div>
        </div>
        <div className="report-stat-card">
          <div className="report-stat-icon-box icon-brown">
            <Clock size={20} />
          </div>
          <div className="report-stat-info">
            <h4 className="report-stat-name">Fleet Report</h4>
            <p className="report-stat-desc">Vehicle utilization</p>
          </div>
        </div>
        <div className="report-stat-card">
          <div className="report-stat-icon-box icon-gold-alt">
            <FileText size={20} />
          </div>
          <div className="report-stat-info">
            <h4 className="report-stat-name">Driver Performance</h4>
            <p className="report-stat-desc">Individual driver stats</p>
          </div>
        </div>
      </div>

      <div className="reports-charts-row">
        <div className="chart-container revenue-chart">
          <h3 className="chart-title">Revenue Trend</h3>
          <div className="chart-wrapper">
            {revenueData.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
                No revenue trend data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C5973E" stopOpacity={0.1} />
                      <stop offset="95%" stopColor="#C5973E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="0" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94A3B8', fontSize: 12, fontWeight: 500 }}
                    dy={15}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94A3B8', fontSize: 12, fontWeight: 500 }}
                    tickFormatter={(value) => `$${value >= 1000 ? `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k` : value}`}
                    domain={[0, 'auto']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--surface)',
                      borderRadius: '12px',
                      border: '1px solid var(--border)',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                      padding: '12px',
                      color: 'var(--text-navy)'
                    }}
                    itemStyle={{ fontWeight: 600, color: 'var(--text-navy)' }}
                    labelStyle={{ fontWeight: 700, color: 'var(--text-navy)' }}
                    formatter={(value) => [`$${value.toLocaleString()}`, 'Revenue']}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#C5973E"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorRevenue)"
                    animationDuration={1500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="chart-container completion-chart">
          <h3 className="chart-title">Load Completion</h3>
          <div className="chart-wrapper">
            {loadCompletionData.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: '0.9rem' }}>
                No load completion data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={loadCompletionData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }} barGap={8}>
                  <CartesianGrid strokeDasharray="0" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94A3B8', fontSize: 12, fontWeight: 500 }}
                    dy={15}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#94A3B8', fontSize: 12, fontWeight: 500 }}
                    domain={[0, 'auto']}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--surface-hover)' }}
                    contentStyle={{
                      backgroundColor: 'var(--surface)',
                      borderRadius: '12px',
                      border: '1px solid var(--border)',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                      padding: '12px',
                      color: 'var(--text-navy)'
                    }}
                    itemStyle={{ color: 'var(--text-navy)', fontWeight: 600 }}
                    labelStyle={{ fontWeight: 700, color: 'var(--text-navy)' }}
                  />
                  <Bar dataKey="completed" fill="#22C55E" radius={[4, 4, 0, 0]} maxBarSize={32} animationDuration={1500} />
                  <Bar dataKey="cancelled" fill="#EF4444" radius={[4, 4, 0, 0]} maxBarSize={10} animationDuration={1500} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="reports-table-section">
        <h3 className="table-section-title">Monthly Summary</h3>
        <div className="reports-table-wrapper">
          <table className="reports-summary-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Revenue</th>
                <th>Loads</th>
                <th>Cancelled</th>
                <th>Completion Rate</th>
              </tr>
            </thead>
            <tbody>
              {summaryData.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', color: '#94A3B8', padding: '2rem 1rem' }}>
                    No monthly summary data available yet
                  </td>
                </tr>
              ) : (
                summaryData.map((row, index) => (
                  <tr key={index}>
                    <td>{row.month}</td>
                    <td className="font-bold">{row.revenue}</td>
                    <td>{row.loads}</td>
                    <td className="text-red">{row.cancelled}</td>
                    <td className="text-green font-bold">{row.rate}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Reports;
