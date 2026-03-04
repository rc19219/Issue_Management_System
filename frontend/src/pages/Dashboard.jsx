import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { analyticsApi, issuesApi, aiApi, enhancedAnalyticsApi, tasksApi, approvalsApi } from '../services/api';
import { HeatMap, NotificationBell, StatCard, UrgencyIndicator, RiskBadge, StatusBadge } from '../components';

function Dashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState(null);
  const [recentIssues, setRecentIssues] = useState([]);
  const [patterns, setPatterns] = useState([]);
  const [workflowStats, setWorkflowStats] = useState(null);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [overdueTasks, setOverdueTasks] = useState([]);
  const [urgentIssues, setUrgentIssues] = useState([]);
  const [showHeatMap, setShowHeatMap] = useState(false);

  const userId = localStorage.getItem('userId') || 'user-1';

  useEffect(() => {
    loadDashboardData();
  }, []);

  async function loadDashboardData() {
    try {
      setLoading(true);
      const [dashboardRes, issuesRes, patternsRes, workflowRes, approvalsRes, tasksRes] = await Promise.all([
        enhancedAnalyticsApi.getDashboard(),
        issuesApi.getAll(),
        aiApi.getPatterns(),
        analyticsApi.getWorkflow(),
        approvalsApi.getPending(userId).catch(() => ({ data: [] })),
        tasksApi.getOverdue().catch(() => ({ data: [] }))
      ]);
      
      setMetrics(dashboardRes.data);
      const allIssues = issuesRes.data || [];
      setRecentIssues(allIssues.slice(0, 5));
      setUrgentIssues(allIssues.filter(i => i.isUrgent));
      setPatterns(patternsRes.data.patterns || []);
      setWorkflowStats(workflowRes.data);
      setPendingApprovals((approvalsRes.data || []).length);
      setOverdueTasks(tasksRes.data || []);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setLoading(false);
    }
  }

  function getRiskClass(rating) {
    const classes = {
      'Very Low': 'very-low',
      'Low': 'low',
      'Moderate': 'moderate',
      'High': 'high',
      'Very High': 'very-high'
    };
    return classes[rating] || '';
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  }

  function getDaysAgo(dateString) {
    const days = Math.floor((new Date() - new Date(dateString)) / (1000 * 60 * 60 * 24));
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return `${days} days ago`;
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        Loading dashboard...
      </div>
    );
  }

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Overview of Issues Management activity</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <NotificationBell />
          <button className="btn btn-primary" onClick={() => navigate('/issues/new')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="16"></line>
              <line x1="8" y1="12" x2="16" y2="12"></line>
            </svg>
            Report New Issue
          </button>
        </div>
      </div>

      {/* Alert Banners */}
      {(urgentIssues.length > 0 || pendingApprovals > 0 || overdueTasks.length > 0) && (
        <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
          {urgentIssues.length > 0 && (
            <div className="alert-banner urgent" onClick={() => navigate('/issues?urgent=true')}
              style={{ cursor: 'pointer', padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '8px', flex: 1 }}>
              <span style={{ fontSize: '20px' }}>🚨</span>
              <span style={{ fontWeight: 600, color: '#DC2626' }}>{urgentIssues.length} Urgent Issue{urgentIssues.length > 1 ? 's' : ''}</span>
              <span style={{ color: '#7F1D1D', fontSize: '14px' }}> requiring immediate attention</span>
            </div>
          )}
          {pendingApprovals > 0 && (
            <div className="alert-banner approvals" 
              style={{ cursor: 'pointer', padding: '12px 16px', background: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: '8px', flex: 1 }}>
              <span style={{ fontSize: '20px' }}>✅</span>
              <span style={{ fontWeight: 600, color: '#92400E' }}>{pendingApprovals} Pending Approval{pendingApprovals > 1 ? 's' : ''}</span>
              <span style={{ color: '#78350F', fontSize: '14px' }}> awaiting your action</span>
            </div>
          )}
          {overdueTasks.length > 0 && (
            <div className="alert-banner tasks"
              style={{ cursor: 'pointer', padding: '12px 16px', background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: '8px', flex: 1 }}>
              <span style={{ fontSize: '20px' }}>⏰</span>
              <span style={{ fontWeight: 600, color: '#DC2626' }}>{overdueTasks.length} Overdue Task{overdueTasks.length > 1 ? 's' : ''}</span>
              <span style={{ color: '#7F1D1D', fontSize: '14px' }}> past due date</span>
            </div>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Issues</div>
          <div className="kpi-value">{metrics?.totalIssues || 0}</div>
        </div>
        <div className="kpi-card warning">
          <div className="kpi-label">Open Issues</div>
          <div className="kpi-value">{metrics?.openIssues || 0}</div>
        </div>
        <div className="kpi-card danger">
          <div className="kpi-label">High Risk Open</div>
          <div className="kpi-value">{metrics?.highRiskOpen || 0}</div>
        </div>
        <div className="kpi-card" style={{ borderLeftColor: '#DC2626' }}>
          <div className="kpi-label">Urgent Issues</div>
          <div className="kpi-value" style={{ color: '#DC2626' }}>{metrics?.urgentIssues || urgentIssues.length}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Exposure</div>
          <div className="kpi-value">{formatCurrency(metrics?.totalExposure || 0)}</div>
        </div>
        <div className="kpi-card success">
          <div className="kpi-label">Avg Resolution</div>
          <div className="kpi-value">{metrics?.avgResolutionDays || 0} days</div>
        </div>
      </div>

      {/* Heat Map Toggle */}
      <div style={{ marginBottom: '20px' }}>
        <button 
          className={`btn ${showHeatMap ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setShowHeatMap(!showHeatMap)}
        >
          {showHeatMap ? 'Hide Heat Map' : 'Show Issues Heat Map'}
        </button>
      </div>

      {/* Heat Map */}
      {showHeatMap && (
        <div style={{ marginBottom: '20px' }}>
          <HeatMap initialGroupBy="division" />
        </div>
      )}

      {/* Main Grid */}
      <div className="grid-2">
        {/* Recent Issues */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Issues</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/issues')}>
              View All
            </button>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Risk</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {recentIssues.map(issue => (
                  <tr key={issue.id} onClick={() => navigate(`/issues/${issue.id}`)}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{issue.id}</div>
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                        {issue.title.substring(0, 40)}...
                      </div>
                    </td>
                    <td>
                      <span className={`risk-badge ${getRiskClass(issue.riskRating)}`}>
                        {issue.riskRating}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${issue.currentStage === 'resolved' ? 'resolved' : 'active'}`}>
                        {issue.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                      {getDaysAgo(issue.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* AI Patterns */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
                AI-Detected Patterns
              </span>
            </h3>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/ai-insights')}>
              View All
            </button>
          </div>
          <div className="card-body">
            {patterns.length === 0 ? (
              <div className="empty-state" style={{ padding: '30px' }}>
                <div style={{ fontSize: '14px' }}>No patterns detected yet</div>
              </div>
            ) : (
              patterns.slice(0, 3).map((pattern, idx) => (
                <div key={idx} className={`pattern-card ${pattern.severity.toLowerCase()}`}>
                  <div className="pattern-header">
                    <span className="pattern-type">{pattern.type}</span>
                    <span className={`pattern-severity ${pattern.severity}`}>{pattern.severity}</span>
                  </div>
                  <p className="pattern-description">{pattern.description}</p>
                  <p className="pattern-recommendation">{pattern.recommendation}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Workflow Stats */}
      {workflowStats && (
        <div className="card mt-4">
          <div className="card-header">
            <h3 className="card-title">Issues by Workflow Stage</h3>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              {Object.entries(workflowStats.byStage || {}).map(([stage, data]) => (
                <div key={stage} style={{ 
                  padding: '16px 20px', 
                  background: 'var(--bg-tertiary)', 
                  borderRadius: '8px',
                  minWidth: '140px',
                  borderLeft: `4px solid ${data.color}`
                }}>
                  <div style={{ fontSize: '24px', fontWeight: '700' }}>{data.count}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{data.name}</div>
                  {data.totalExposure > 0 && (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {formatCurrency(data.totalExposure)}
                    </div>
                  )}
                </div>
              ))}
            </div>
            
            {/* Bottlenecks */}
            {workflowStats.bottlenecks && workflowStats.bottlenecks.length > 0 && (
              <div className="ai-insight mt-3">
                <div className="ai-insight-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                  </svg>
                </div>
                <div className="ai-insight-content">
                  <div className="ai-insight-title">Workflow Bottleneck Detected</div>
                  <div className="ai-insight-text">
                    {workflowStats.bottlenecks[0].count} issues are waiting in {workflowStats.bottlenecks[0].name}. 
                    {workflowStats.bottlenecks[0].recommendation}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Risk Distribution */}
      {metrics?.byRisk && (
        <div className="card mt-4">
          <div className="card-header">
            <h3 className="card-title">Risk Distribution</h3>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', height: '150px' }}>
              {[
                { label: 'Very Low', count: metrics.byRisk.veryLow, color: 'var(--risk-very-low)' },
                { label: 'Low', count: metrics.byRisk.low, color: 'var(--risk-low)' },
                { label: 'Moderate', count: metrics.byRisk.moderate, color: 'var(--risk-moderate)' },
                { label: 'High', count: metrics.byRisk.high, color: 'var(--risk-high)' },
                { label: 'Very High', count: metrics.byRisk.veryHigh, color: 'var(--risk-very-high)' }
              ].map((item, idx) => {
                const maxCount = Math.max(
                  metrics.byRisk.veryLow, 
                  metrics.byRisk.low, 
                  metrics.byRisk.moderate, 
                  metrics.byRisk.high, 
                  metrics.byRisk.veryHigh,
                  1
                );
                const height = (item.count / maxCount) * 100;
                
                return (
                  <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{ fontWeight: '600', marginBottom: '8px' }}>{item.count}</div>
                    <div style={{ 
                      width: '100%', 
                      height: `${Math.max(height, 10)}%`,
                      background: item.color,
                      borderRadius: '4px 4px 0 0',
                      minHeight: '20px'
                    }}></div>
                    <div style={{ fontSize: '12px', marginTop: '8px', color: 'var(--text-secondary)' }}>
                      {item.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
