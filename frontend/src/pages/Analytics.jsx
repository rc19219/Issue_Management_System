import React, { useState, useEffect } from 'react';
import { analyticsApi } from '../services/api';

function Analytics() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [metrics, setMetrics] = useState(null);
  const [byDivision, setByDivision] = useState([]);
  const [byPractice, setByPractice] = useState([]);
  const [byClient, setByClient] = useState([]);
  const [workflowStats, setWorkflowStats] = useState(null);

  useEffect(() => {
    loadAnalytics();
  }, []);

  async function loadAnalytics() {
    try {
      setLoading(true);
      const [dashRes, divRes, practiceRes, clientRes, workflowRes] = await Promise.all([
        analyticsApi.getDashboard(),
        analyticsApi.getByDivision(),
        analyticsApi.getByPractice(),
        analyticsApi.getByClient(),
        analyticsApi.getWorkflow()
      ]);
      setMetrics(dashRes.data);
      setByDivision(divRes.data);
      setByPractice(practiceRes.data);
      setByClient(clientRes.data);
      setWorkflowStats(workflowRes.data);
    } catch (error) {
      console.error('Failed to load analytics:', error);
    } finally {
      setLoading(false);
    }
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount || 0);
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        Loading analytics...
      </div>
    );
  }

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics & Reports</h1>
          <p className="page-subtitle">Insights across all issues management data</p>
        </div>
        <button className="btn btn-secondary">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          Export Report
        </button>
      </div>

      {/* KPI Summary */}
      <div className="kpi-grid" style={{ marginBottom: '24px' }}>
        <div className="kpi-card">
          <div className="kpi-label">Total Issues</div>
          <div className="kpi-value">{metrics?.totalIssues || 0}</div>
        </div>
        <div className="kpi-card warning">
          <div className="kpi-label">Open Issues</div>
          <div className="kpi-value">{metrics?.openIssues || 0}</div>
        </div>
        <div className="kpi-card success">
          <div className="kpi-label">Resolved</div>
          <div className="kpi-value">{metrics?.resolvedIssues || 0}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Exposure</div>
          <div className="kpi-value">{formatCurrency(metrics?.totalExposure)}</div>
        </div>
        <div className="kpi-card danger">
          <div className="kpi-label">Open Exposure</div>
          <div className="kpi-value">{formatCurrency(metrics?.openExposure)}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <div 
          className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </div>
        <div 
          className={`tab ${activeTab === 'division' ? 'active' : ''}`}
          onClick={() => setActiveTab('division')}
        >
          By Division
        </div>
        <div 
          className={`tab ${activeTab === 'practice' ? 'active' : ''}`}
          onClick={() => setActiveTab('practice')}
        >
          By Practice Area
        </div>
        <div 
          className={`tab ${activeTab === 'client' ? 'active' : ''}`}
          onClick={() => setActiveTab('client')}
        >
          By Client
        </div>
        <div 
          className={`tab ${activeTab === 'workflow' ? 'active' : ''}`}
          onClick={() => setActiveTab('workflow')}
        >
          Workflow Analysis
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="grid-2">
          {/* Issues by Type */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Issues by Type</h3>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {[
                  { label: 'Service Delivery', value: metrics?.byIssueType?.serviceDelivery || 0, color: '#3b82f6' },
                  { label: 'Global Shared Services', value: metrics?.byIssueType?.gss || 0, color: '#8b5cf6' },
                  { label: 'tax.com', value: metrics?.byIssueType?.taxCom || 0, color: '#14b8a6' }
                ].map((item, idx) => {
                  const total = (metrics?.byIssueType?.serviceDelivery || 0) + 
                               (metrics?.byIssueType?.gss || 0) + 
                               (metrics?.byIssueType?.taxCom || 0);
                  const percentage = total > 0 ? (item.value / total) * 100 : 0;
                  
                  return (
                    <div key={idx}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ fontSize: '14px' }}>{item.label}</span>
                        <span style={{ fontSize: '14px', fontWeight: '600' }}>{item.value}</span>
                      </div>
                      <div style={{ 
                        width: '100%', 
                        height: '8px', 
                        background: 'var(--bg-tertiary)', 
                        borderRadius: '4px',
                        overflow: 'hidden'
                      }}>
                        <div style={{ 
                          width: `${percentage}%`, 
                          height: '100%', 
                          background: item.color,
                          borderRadius: '4px',
                          transition: 'width 0.3s ease'
                        }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Risk Distribution */}
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Risk Distribution</h3>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', height: '180px' }}>
                {[
                  { label: 'Very Low', value: metrics?.byRisk?.veryLow || 0, color: 'var(--risk-very-low)' },
                  { label: 'Low', value: metrics?.byRisk?.low || 0, color: 'var(--risk-low)' },
                  { label: 'Moderate', value: metrics?.byRisk?.moderate || 0, color: 'var(--risk-moderate)' },
                  { label: 'High', value: metrics?.byRisk?.high || 0, color: 'var(--risk-high)' },
                  { label: 'Very High', value: metrics?.byRisk?.veryHigh || 0, color: 'var(--risk-very-high)' }
                ].map((item, idx) => {
                  const maxValue = Math.max(
                    metrics?.byRisk?.veryLow || 0,
                    metrics?.byRisk?.low || 0,
                    metrics?.byRisk?.moderate || 0,
                    metrics?.byRisk?.high || 0,
                    metrics?.byRisk?.veryHigh || 0,
                    1
                  );
                  const height = (item.value / maxValue) * 100;
                  
                  return (
                    <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ fontWeight: '600', marginBottom: '8px' }}>{item.value}</div>
                      <div style={{ 
                        width: '100%', 
                        height: `${Math.max(height, 10)}%`,
                        background: item.color,
                        borderRadius: '4px 4px 0 0',
                        minHeight: '20px',
                        transition: 'height 0.3s ease'
                      }}></div>
                      <div style={{ fontSize: '11px', marginTop: '8px', color: 'var(--text-secondary)', textAlign: 'center' }}>
                        {item.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* By Division Tab */}
      {activeTab === 'division' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Issues by Division</h3>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Division</th>
                  <th>Total Issues</th>
                  <th>Open</th>
                  <th>High Risk</th>
                  <th>Total Exposure</th>
                  <th>Distribution</th>
                </tr>
              </thead>
              <tbody>
                {byDivision.map((item, idx) => {
                  const maxTotal = Math.max(...byDivision.map(d => d.total), 1);
                  const percentage = (item.total / maxTotal) * 100;
                  
                  return (
                    <tr key={idx}>
                      <td style={{ fontWeight: '500' }}>{item.division}</td>
                      <td>{item.total}</td>
                      <td>
                        <span style={{ color: item.open > 0 ? 'var(--risk-moderate)' : 'var(--text-muted)' }}>
                          {item.open}
                        </span>
                      </td>
                      <td>
                        <span style={{ color: item.highRisk > 0 ? 'var(--risk-high)' : 'var(--text-muted)' }}>
                          {item.highRisk}
                        </span>
                      </td>
                      <td style={{ fontWeight: '500' }}>{formatCurrency(item.exposure)}</td>
                      <td style={{ width: '150px' }}>
                        <div style={{ 
                          width: '100%', 
                          height: '8px', 
                          background: 'var(--bg-tertiary)', 
                          borderRadius: '4px',
                          overflow: 'hidden'
                        }}>
                          <div style={{ 
                            width: `${percentage}%`, 
                            height: '100%', 
                            background: 'var(--ryan-light-blue)',
                            borderRadius: '4px'
                          }}></div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* By Practice Tab */}
      {activeTab === 'practice' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Issues by Practice Area</h3>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Practice Area</th>
                  <th>Total Issues</th>
                  <th>Open</th>
                  <th>Total Exposure</th>
                  <th>Distribution</th>
                </tr>
              </thead>
              <tbody>
                {byPractice.map((item, idx) => {
                  const maxTotal = Math.max(...byPractice.map(p => p.total), 1);
                  const percentage = (item.total / maxTotal) * 100;
                  
                  return (
                    <tr key={idx}>
                      <td style={{ fontWeight: '500' }}>{item.practice}</td>
                      <td>{item.total}</td>
                      <td>
                        <span style={{ color: item.open > 0 ? 'var(--risk-moderate)' : 'var(--text-muted)' }}>
                          {item.open}
                        </span>
                      </td>
                      <td style={{ fontWeight: '500' }}>{formatCurrency(item.exposure)}</td>
                      <td style={{ width: '150px' }}>
                        <div style={{ 
                          width: '100%', 
                          height: '8px', 
                          background: 'var(--bg-tertiary)', 
                          borderRadius: '4px',
                          overflow: 'hidden'
                        }}>
                          <div style={{ 
                            width: `${percentage}%`, 
                            height: '100%', 
                            background: '#8b5cf6',
                            borderRadius: '4px'
                          }}></div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* By Client Tab */}
      {activeTab === 'client' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Issues by Client</h3>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {byClient.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px' }}>
                <div className="empty-state-title">No client data available</div>
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Total Issues</th>
                    <th>Open</th>
                    <th>Total Exposure</th>
                  </tr>
                </thead>
                <tbody>
                  {byClient.map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: '500' }}>{item.clientName}</td>
                      <td>{item.total}</td>
                      <td>
                        <span style={{ color: item.open > 0 ? 'var(--risk-moderate)' : 'var(--text-muted)' }}>
                          {item.open}
                        </span>
                      </td>
                      <td style={{ fontWeight: '500' }}>{formatCurrency(item.exposure)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Workflow Tab */}
      {activeTab === 'workflow' && workflowStats && (
        <div>
          {/* Stage Distribution */}
          <div className="card mb-4">
            <div className="card-header">
              <h3 className="card-title">Issues by Workflow Stage</h3>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                {Object.entries(workflowStats.byStage || {}).map(([stage, data]) => (
                  <div key={stage} style={{ 
                    padding: '20px', 
                    background: 'var(--bg-tertiary)', 
                    borderRadius: '8px',
                    minWidth: '160px',
                    borderLeft: `4px solid ${data.color}`,
                    flex: '1'
                  }}>
                    <div style={{ fontSize: '28px', fontWeight: '700' }}>{data.count}</div>
                    <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '4px' }}>{data.name}</div>
                    {data.totalExposure > 0 && (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        {formatCurrency(data.totalExposure)} exposure
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottlenecks */}
          {workflowStats.bottlenecks && workflowStats.bottlenecks.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="12" y1="8" x2="12" y2="12"></line>
                      <line x1="12" y1="16" x2="12.01" y2="16"></line>
                    </svg>
                    Workflow Bottlenecks
                  </span>
                </h3>
              </div>
              <div className="card-body">
                {workflowStats.bottlenecks.map((bottleneck, idx) => (
                  <div key={idx} className="ai-insight" style={{ background: 'rgba(239, 68, 68, 0.05)', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
                    <div className="ai-insight-content">
                      <div className="ai-insight-title" style={{ color: 'var(--risk-high)' }}>
                        {bottleneck.count} issues waiting in {bottleneck.name}
                      </div>
                      <div className="ai-insight-text">{bottleneck.recommendation}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Analytics;
