import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { aiApi, issuesApi } from '../services/api';

function AIInsights() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [patterns, setPatterns] = useState([]);
  const [analyzedCount, setAnalyzedCount] = useState(0);
  const [issues, setIssues] = useState([]);

  useEffect(() => {
    loadInsights();
  }, []);

  async function loadInsights() {
    try {
      setLoading(true);
      const [patternsRes, issuesRes] = await Promise.all([
        aiApi.getPatterns(),
        issuesApi.getAll()
      ]);
      setPatterns(patternsRes.data.patterns || []);
      setAnalyzedCount(patternsRes.data.analyzedIssues || 0);
      setIssues(issuesRes.data);
    } catch (error) {
      console.error('Failed to load AI insights:', error);
    } finally {
      setLoading(false);
    }
  }

  function getSeverityColor(severity) {
    switch (severity) {
      case 'Critical': return 'var(--risk-very-high)';
      case 'High': return 'var(--risk-high)';
      case 'Medium': return 'var(--risk-moderate)';
      case 'Low': return 'var(--risk-low)';
      default: return 'var(--text-secondary)';
    }
  }

  function getPatternIcon(type) {
    switch (type) {
      case 'Division Concentration':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
          </svg>
        );
      case 'Root Cause Pattern':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
          </svg>
        );
      case 'High Exposure Cluster':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="1" x2="12" y2="23"></line>
            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
          </svg>
        );
      case 'Aging Issues':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <polyline points="12 6 12 12 16 14"></polyline>
          </svg>
        );
      default:
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
        );
    }
  }

  // Calculate category distribution
  const categoryStats = issues.reduce((acc, issue) => {
    const category = issue.aiSuggestedCategory || 'Uncategorized';
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});

  const sortedCategories = Object.entries(categoryStats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        Running AI analysis...
      </div>
    );
  }

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
            AI Insights
          </h1>
          <p className="page-subtitle">Intelligent pattern detection and recommendations</p>
        </div>
        <button className="btn btn-secondary" onClick={loadInsights}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="23 4 23 10 17 10"></polyline>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
          </svg>
          Refresh Analysis
        </button>
      </div>

      {/* Analysis Summary */}
      <div className="ai-insight mb-4" style={{ background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(139, 92, 246, 0.1))' }}>
        <div className="ai-insight-icon" style={{ width: '48px', height: '48px' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
          </svg>
        </div>
        <div className="ai-insight-content">
          <div className="ai-insight-title" style={{ fontSize: '16px' }}>AI Analysis Complete</div>
          <div className="ai-insight-text" style={{ fontSize: '14px' }}>
            Analyzed <strong>{analyzedCount}</strong> issues and detected <strong>{patterns.length}</strong> patterns 
            requiring attention. The AI has identified potential root causes, workflow bottlenecks, and 
            opportunities for process improvement.
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Detected Patterns */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Detected Patterns</h3>
            <span style={{ 
              background: 'var(--bg-tertiary)', 
              padding: '4px 10px', 
              borderRadius: '12px', 
              fontSize: '13px',
              fontWeight: '500'
            }}>
              {patterns.length} found
            </span>
          </div>
          <div className="card-body">
            {patterns.length === 0 ? (
              <div className="empty-state" style={{ padding: '40px' }}>
                <div style={{ fontSize: '40px', marginBottom: '12px' }}>✨</div>
                <div className="empty-state-title">No Patterns Detected</div>
                <p style={{ color: 'var(--text-muted)' }}>
                  Great news! No concerning patterns found in the current data.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {patterns.map((pattern, idx) => (
                  <div 
                    key={idx} 
                    style={{ 
                      padding: '16px',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      borderLeft: `4px solid ${getSeverityColor(pattern.severity)}`
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <div style={{ 
                        padding: '8px', 
                        background: 'var(--bg-tertiary)', 
                        borderRadius: '8px',
                        color: getSeverityColor(pattern.severity)
                      }}>
                        {getPatternIcon(pattern.type)}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                          <span style={{ fontWeight: '600', fontSize: '15px' }}>{pattern.type}</span>
                          <span style={{ 
                            padding: '2px 8px', 
                            borderRadius: '10px', 
                            fontSize: '12px',
                            fontWeight: '500',
                            background: `${getSeverityColor(pattern.severity)}20`,
                            color: getSeverityColor(pattern.severity)
                          }}>
                            {pattern.severity}
                          </span>
                        </div>
                        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                          {pattern.description}
                        </p>
                        <div style={{ 
                          padding: '10px 12px', 
                          background: 'var(--bg-tertiary)', 
                          borderRadius: '6px',
                          fontSize: '13px',
                          color: 'var(--ryan-light-blue)'
                        }}>
                          💡 {pattern.recommendation}
                        </div>
                        {pattern.affectedIssues && pattern.affectedIssues.length > 0 && (
                          <div style={{ marginTop: '12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {pattern.affectedIssues.slice(0, 3).map(issueId => (
                              <button
                                key={issueId}
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '4px 8px', fontSize: '12px' }}
                                onClick={() => navigate(`/issues/${issueId}`)}
                              >
                                {issueId}
                              </button>
                            ))}
                            {pattern.affectedIssues.length > 3 && (
                              <span style={{ fontSize: '12px', color: 'var(--text-muted)', alignSelf: 'center' }}>
                                +{pattern.affectedIssues.length - 3} more
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* AI Category Distribution */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">AI-Suggested Categories</h3>
          </div>
          <div className="card-body">
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              Issues automatically categorized by AI based on title and description analysis
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {sortedCategories.map(([category, count], idx) => {
                const maxCount = sortedCategories[0][1];
                const percentage = (count / maxCount) * 100;
                const colors = [
                  '#3b82f6', '#8b5cf6', '#14b8a6', '#f59e0b', 
                  '#ef4444', '#ec4899', '#6366f1', '#22c55e'
                ];
                
                return (
                  <div key={idx}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ fontSize: '14px' }}>{category}</span>
                      <span style={{ fontSize: '14px', fontWeight: '600' }}>{count}</span>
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
                        background: colors[idx % colors.length],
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
      </div>

      {/* AI Capabilities Info */}
      <div className="card mt-4">
        <div className="card-header">
          <h3 className="card-title">AI Capabilities</h3>
        </div>
        <div className="card-body">
          <div className="grid-3">
            <div style={{ padding: '20px', background: 'var(--bg-tertiary)', borderRadius: '8px' }}>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                marginBottom: '12px'
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '8px' }}>Intelligent Triage</h4>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Automatically suggests risk ratings, categories, and workflow paths based on issue content
              </p>
            </div>

            <div style={{ padding: '20px', background: 'var(--bg-tertiary)', borderRadius: '8px' }}>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                background: 'linear-gradient(135deg, #8b5cf6, #a855f7)',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                marginBottom: '12px'
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '8px' }}>Pattern Detection</h4>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Identifies recurring issues, root cause patterns, and systemic problems across divisions
              </p>
            </div>

            <div style={{ padding: '20px', background: 'var(--bg-tertiary)', borderRadius: '8px' }}>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                background: 'linear-gradient(135deg, #14b8a6, #22c55e)',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                marginBottom: '12px'
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                </svg>
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '8px' }}>Smart Summaries</h4>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Generates executive summaries and recommends next actions for faster resolution
              </p>
            </div>

            <div style={{ padding: '20px', background: 'var(--bg-tertiary)', borderRadius: '8px' }}>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                background: 'linear-gradient(135deg, #f59e0b, #f97316)',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                marginBottom: '12px'
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                  <polyline points="2 17 12 22 22 17"></polyline>
                  <polyline points="2 12 12 17 22 12"></polyline>
                </svg>
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '8px' }}>Similar Issue Detection</h4>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Finds related issues to help identify trends and leverage past resolutions
              </p>
            </div>

            <div style={{ padding: '20px', background: 'var(--bg-tertiary)', borderRadius: '8px' }}>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                background: 'linear-gradient(135deg, #ec4899, #f43f5e)',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                marginBottom: '12px'
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 20V10"></path>
                  <path d="M12 20V4"></path>
                  <path d="M6 20v-6"></path>
                </svg>
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '8px' }}>Workflow Analytics</h4>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Identifies bottlenecks and suggests resource allocation improvements
              </p>
            </div>

            <div style={{ padding: '20px', background: 'var(--bg-tertiary)', borderRadius: '8px' }}>
              <div style={{ 
                width: '40px', 
                height: '40px', 
                background: 'linear-gradient(135deg, #6366f1, #818cf8)',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
                marginBottom: '12px'
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
              </div>
              <h4 style={{ fontWeight: '600', marginBottom: '8px' }}>Predictive Insights</h4>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                Forecasts potential delays and suggests proactive interventions
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AIInsights;
