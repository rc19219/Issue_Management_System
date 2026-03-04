import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { issuesApi, lookupsApi } from '../services/api';

function IssuesList() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [issues, setIssues] = useState([]);
  const [filters, setFilters] = useState({
    status: '',
    riskRating: '',
    division: ''
  });
  const [divisions, setDivisions] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    loadData();
  }, [filters]);

  async function loadData() {
    try {
      setLoading(true);
      const [issuesRes, divisionsRes] = await Promise.all([
        issuesApi.getAll(filters),
        lookupsApi.getDivisions()
      ]);
      setIssues(issuesRes.data);
      setDivisions(divisionsRes.data);
    } catch (error) {
      console.error('Failed to load issues:', error);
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
    if (!amount) return '-';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(amount);
  }

  function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  const filteredIssues = issues.filter(issue => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      issue.id.toLowerCase().includes(search) ||
      issue.title.toLowerCase().includes(search) ||
      issue.clientName?.toLowerCase().includes(search) ||
      issue.reportingDivision?.toLowerCase().includes(search)
    );
  });

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">All Issues</h1>
          <p className="page-subtitle">{filteredIssues.length} issues found</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/issues/new')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="16"></line>
            <line x1="8" y1="12" x2="16" y2="12"></line>
          </svg>
          Report New Issue
        </button>
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="card-body" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
            {/* Search */}
            <div style={{ flex: '1', minWidth: '250px' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Search issues by ID, title, client..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            {/* Status Filter */}
            <select 
              className="form-control" 
              style={{ width: '160px' }}
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="">All Statuses</option>
              <option value="Submitted">Submitted</option>
              <option value="Triage">Triage</option>
              <option value="Investigation">Investigation</option>
              <option value="RCA">RCA</option>
              <option value="QA Review">QA Review</option>
              <option value="Legal Review">Legal Review</option>
              <option value="Resolved">Resolved</option>
            </select>
            
            {/* Risk Filter */}
            <select 
              className="form-control" 
              style={{ width: '160px' }}
              value={filters.riskRating}
              onChange={(e) => setFilters({ ...filters, riskRating: e.target.value })}
            >
              <option value="">All Risk Levels</option>
              <option value="Very Low">Very Low</option>
              <option value="Low">Low</option>
              <option value="Moderate">Moderate</option>
              <option value="High">High</option>
              <option value="Very High">Very High</option>
            </select>
            
            {/* Division Filter */}
            <select 
              className="form-control" 
              style={{ width: '180px' }}
              value={filters.division}
              onChange={(e) => setFilters({ ...filters, division: e.target.value })}
            >
              <option value="">All Divisions</option>
              {divisions.map(div => (
                <option key={div} value={div}>{div}</option>
              ))}
            </select>
            
            {/* Clear Filters */}
            {(filters.status || filters.riskRating || filters.division || searchTerm) && (
              <button 
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setFilters({ status: '', riskRating: '', division: '' });
                  setSearchTerm('');
                }}
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Issues Table */}
      <div className="card">
        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
            Loading issues...
          </div>
        ) : filteredIssues.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📋</div>
            <div className="empty-state-title">No issues found</div>
            <p>Try adjusting your filters or search term</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Issue ID</th>
                <th>Title</th>
                <th>Client</th>
                <th>Division</th>
                <th>Risk</th>
                <th>Exposure</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {filteredIssues.map(issue => (
                <tr key={issue.id} onClick={() => navigate(`/issues/${issue.id}`)}>
                  <td>
                    <span style={{ fontWeight: 600, color: 'var(--ryan-light-blue)' }}>
                      {issue.id}
                    </span>
                  </td>
                  <td style={{ maxWidth: '250px' }}>
                    <div style={{ fontWeight: 500 }}>{issue.title}</div>
                    {issue.aiSuggestedCategory && (
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {issue.aiSuggestedCategory}
                      </div>
                    )}
                  </td>
                  <td>
                    {issue.clientName || (
                      <span style={{ color: 'var(--text-muted)' }}>-</span>
                    )}
                  </td>
                  <td>{issue.reportingDivision}</td>
                  <td>
                    <span className={`risk-badge ${getRiskClass(issue.riskRating)}`}>
                      {issue.riskRating}
                    </span>
                  </td>
                  <td>{formatCurrency(issue.financialExposure)}</td>
                  <td>
                    <span className={`status-badge ${issue.currentStage === 'resolved' ? 'resolved' : 'active'}`}>
                      {issue.status}
                    </span>
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                    {formatDate(issue.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default IssuesList;
