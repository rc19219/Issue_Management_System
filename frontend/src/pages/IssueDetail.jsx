import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { issuesApi, workflowApi, aiApi, enhancedIssuesApi, lookupsApi, approvalsApi } from '../services/api';
import { 
  TasksPanel, 
  CommentsSection, 
  AttachmentsPanel, 
  ApprovalPanel,
  UrgencyIndicator,
  LegalHoldBadge,
  RiskBadge,
  StatusBadge
} from '../components';

function IssueDetail({ currentUser }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [issue, setIssue] = useState(null);
  const [aiSummary, setAiSummary] = useState(null);
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [selectedAction, setSelectedAction] = useState(null);
  const [advanceComments, setAdvanceComments] = useState('');
  const [advancing, setAdvancing] = useState(false);
  const [activeTab, setActiveTab] = useState('details');
  const [showUrgentModal, setShowUrgentModal] = useState(false);
  const [urgentReason, setUrgentReason] = useState('');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [users, setUsers] = useState([]);
  const [selectedOwnerId, setSelectedOwnerId] = useState('');
  const [showResolutionApprovalModal, setShowResolutionApprovalModal] = useState(false);
  const [resolutionApproval, setResolutionApproval] = useState(null);
  const [selectedApproverIds, setSelectedApproverIds] = useState([]);

  useEffect(() => {
    loadIssue();
    loadUsers();
    loadResolutionApproval();
  }, [id]);

  async function loadIssue() {
    try {
      setLoading(true);
      const [issueRes, summaryRes] = await Promise.all([
        issuesApi.getById(id),
        aiApi.getSummary(id)
      ]);
      setIssue(issueRes.data);
      setAiSummary(summaryRes.data);
      setSelectedOwnerId(issueRes.data.issueOwnerId || '');
    } catch (error) {
      console.error('Failed to load issue:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadUsers() {
    try {
      const res = await lookupsApi.getUsers();
      setUsers(res.data || []);
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  }

  async function loadResolutionApproval() {
    try {
      const res = await approvalsApi.getResolutionApproval(id);
      setResolutionApproval(res.data);
    } catch (error) {
      console.error('Failed to load resolution approval:', error);
    }
  }

  async function handleAdvance() {
    if (!selectedAction) return;
    
    try {
      setAdvancing(true);
      await workflowApi.advance(
        id,
        selectedAction.stageId,
        currentUser.id,
        advanceComments
      );
      setShowAdvanceModal(false);
      setAdvanceComments('');
      setSelectedAction(null);
      await loadIssue();
      await loadResolutionApproval();
    } catch (error) {
      console.error('Failed to advance issue:', error);
      
      // Check for resolution approval requirement
      if (error.code === 'NO_RESOLUTION_APPROVAL') {
        alert(error.error + '\n\nPlease assign resolution approvers before proceeding.');
        setShowAdvanceModal(false);
        setShowResolutionApprovalModal(true);
      } else if (error.code === 'RESOLUTION_APPROVAL_PENDING') {
        const approvedCount = error.approvalData?.approvedBy?.length || 0;
        const totalCount = error.approvalData?.approvers?.length || 0;
        alert(`${error.error}\n\nApproved by: ${approvedCount}/${totalCount} approvers`);
      } else {
        alert('Failed to advance issue: ' + (error.error || error.message));
      }
    } finally {
      setAdvancing(false);
    }
  }

  async function handleToggleUrgent() {
    try {
      await enhancedIssuesApi.markUrgent(id, !issue.isUrgent, urgentReason);
      setShowUrgentModal(false);
      setUrgentReason('');
      await loadIssue();
    } catch (error) {
      console.error('Failed to update urgency:', error);
      alert('Failed to update urgency');
    }
  }

  async function handleAssignOwner() {
    if (!selectedOwnerId) {
      alert('Please select a user to assign');
      return;
    }
    
    try {
      const selectedUser = users.find(u => u.id === selectedOwnerId);
      await issuesApi.update(id, {
        issueOwnerId: selectedOwnerId,
        issueOwnerName: selectedUser?.name || ''
      });
      setShowAssignModal(false);
      await loadIssue();
    } catch (error) {
      console.error('Failed to assign owner:', error);
      alert('Failed to assign owner: ' + (error.error || error.message));
    }
  }

  async function handleAssignResolutionApprovers() {
    if (selectedApproverIds.length === 0) {
      alert('Please select at least one approver');
      return;
    }

    try {
      await approvalsApi.assignResolutionApprovers(
        id,
        selectedApproverIds,
        currentUser.id,
        currentUser.name,
        'Resolution approval required before closing this issue'
      );
      setShowResolutionApprovalModal(false);
      setSelectedApproverIds([]);
      await loadResolutionApproval();
      alert('Resolution approvers assigned successfully!');
    } catch (error) {
      console.error('Failed to assign resolution approvers:', error);
      alert('Failed to assign approvers: ' + (error.error || error.message));
    }
  }

  async function handleResolutionDecision(decision) {
    if (!resolutionApproval) return;

    const confirmMessage = decision === 'Approved' 
      ? 'Are you sure you want to approve the resolution of this issue?'
      : 'Are you sure you want to reject the resolution of this issue?';

    if (!confirm(confirmMessage)) return;

    try {
      await approvalsApi.decide(
        resolutionApproval.id,
        decision,
        currentUser.id,
        currentUser.name,
        decision === 'Rejected' ? 'Needs more work' : 'Approved for resolution'
      );
      await loadResolutionApproval();
      await loadIssue();
      alert(`Resolution ${decision.toLowerCase()} successfully!`);
    } catch (error) {
      console.error('Failed to process resolution decision:', error);
      alert('Failed to process decision: ' + (error.error || error.message));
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
    if (!amount) return '$0';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0
    }).format(amount);
  }

  function formatDate(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getStageStatus(stage, currentStage, workflowHistory) {
    const stageOrder = ['submitted', 'triage', 'investigation', 'rca', 'qa_review', 'legal_review', 'ar_review', 'leadership_approval', 'sustainability_testing', 'resolved'];
    const currentIndex = stageOrder.indexOf(currentStage);
    const stageIndex = stageOrder.indexOf(stage.stageId);
    
    const historyStages = workflowHistory?.map(h => h.stage) || [];
    
    if (historyStages.includes(stage.stageId)) {
      return 'completed';
    }
    if (stage.stageId === currentStage) {
      return 'current';
    }
    if (stage.isConditional && !historyStages.includes(stage.stageId) && stageIndex < currentIndex) {
      return 'skipped';
    }
    return 'upcoming';
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        Loading issue details...
      </div>
    );
  }

  if (!issue) {
    return (
      <div className="empty-state">
        <div className="empty-state-title">Issue not found</div>
        <button className="btn btn-primary mt-3" onClick={() => navigate('/issues')}>
          Back to Issues
        </button>
      </div>
    );
  }

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <button 
              className="btn btn-secondary btn-sm" 
              onClick={() => navigate('/issues')}
              style={{ padding: '6px 10px' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>
            <h1 className="page-title">{issue.id}</h1>
            <span className={`risk-badge ${getRiskClass(issue.riskRating)}`}>
              {issue.riskRating}
            </span>
            <span className={`status-badge ${issue.currentStage === 'resolved' ? 'resolved' : 'active'}`}>
              {issue.status}
            </span>
            {issue.isUrgent && <UrgencyIndicator isUrgent={true} reason={issue.urgentReason} />}
            {issue.isLegalHold && <LegalHoldBadge isLegalHold={true} />}
            {issue.isCancelled && (
              <span style={{ padding: '4px 10px', background: '#6B7280', color: 'white', borderRadius: '4px', fontSize: '12px' }}>
                CANCELLED
              </span>
            )}
          </div>
          <p className="page-subtitle">{issue.title}</p>
        </div>
        
        {issue.availableActions && issue.availableActions.length > 0 && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className={`btn ${issue.isUrgent ? 'btn-warning' : 'btn-secondary'}`}
              onClick={() => setShowUrgentModal(true)}
              title={issue.isUrgent ? 'Remove urgent status' : 'Mark as urgent'}
            >
              🚨 {issue.isUrgent ? 'Remove Urgent' : 'Mark Urgent'}
            </button>
            {issue.availableActions.map((action, idx) => (
              <button 
                key={idx}
                className={`btn ${idx === 0 ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  setSelectedAction(action);
                  setShowAdvanceModal(true);
                }}
              >
                Move to {action.stageName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* AI Summary */}
      {aiSummary && (
        <div className="ai-insight mb-4">
          <div className="ai-insight-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
          </div>
          <div className="ai-insight-content">
            <div className="ai-insight-title">AI Executive Summary</div>
            <div className="ai-insight-text">{aiSummary.summary}</div>
          </div>
        </div>
      )}

      {/* Workflow Visualization */}
      <div className="card mb-4">
        <div className="card-header">
          <h3 className="card-title">Workflow Progress</h3>
        </div>
        <div className="workflow-path">
          {issue.expectedPath?.map((stage, idx) => {
            const status = getStageStatus(stage, issue.currentStage, issue.workflowHistory);
            return (
              <React.Fragment key={stage.stageId}>
                <div className="workflow-stage">
                  <div className={`workflow-stage-dot ${status}`}>
                    {status === 'completed' ? '✓' : 
                     status === 'current' ? (idx + 1) :
                     status === 'skipped' ? '-' : (idx + 1)}
                  </div>
                  <div className="workflow-stage-label">{stage.name}</div>
                </div>
                {idx < issue.expectedPath.length - 1 && (
                  <div className={`workflow-connector ${status === 'completed' ? 'completed' : ''}`}></div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      <div className="grid-2">
        {/* Issue Details */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Issue Details</h3>
          </div>
          <div className="card-body">
            <div style={{ display: 'grid', gap: '16px' }}>
              <div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Description</div>
                <div style={{ fontSize: '14px', lineHeight: '1.6' }}>{issue.description}</div>
              </div>
              
              <div className="grid-2">
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Issue Type</div>
                  <div style={{ fontSize: '14px', fontWeight: '500' }}>
                    {issue.issueType === 'service_delivery' ? 'Service Delivery' :
                     issue.issueType === 'gss' ? 'Global Shared Services' : 'tax.com'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Division</div>
                  <div style={{ fontSize: '14px', fontWeight: '500' }}>{issue.reportingDivision}</div>
                </div>
              </div>

              {issue.clientName && (
                <div className="grid-2">
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Client</div>
                    <div style={{ fontSize: '14px', fontWeight: '500' }}>{issue.clientName}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Engagement</div>
                    <div style={{ fontSize: '14px', fontWeight: '500' }}>{issue.engagementName || '-'}</div>
                  </div>
                </div>
              )}

              <div className="grid-2">
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Financial Exposure</div>
                  <div style={{ fontSize: '18px', fontWeight: '600', color: issue.financialExposure > 50000 ? 'var(--risk-high)' : 'var(--text-primary)' }}>
                    {formatCurrency(issue.financialExposure)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Practice Area</div>
                  <div style={{ fontSize: '14px', fontWeight: '500' }}>{issue.practiceArea || '-'}</div>
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Reporter</div>
                  <div style={{ fontSize: '14px' }}>{issue.reporterName}</div>
                </div>
                <div>
                  <div style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    marginBottom: '4px'
                  }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Issue Owner</div>
                    <button 
                      className="btn btn-sm btn-secondary"
                      onClick={() => setShowAssignModal(true)}
                      style={{ padding: '2px 8px', fontSize: '11px' }}
                      title={issue.issueOwnerId ? 'Reassign' : 'Assign'}
                    >
                      {issue.issueOwnerId ? '↻ Reassign' : '+ Assign'}
                    </button>
                  </div>
                  <div style={{ fontSize: '14px' }}>{issue.issueOwnerName || 'Unassigned'}</div>
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Created</div>
                  <div style={{ fontSize: '14px' }}>{formatDate(issue.createdAt)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Last Updated</div>
                  <div style={{ fontSize: '14px' }}>{formatDate(issue.updatedAt)}</div>
                </div>
              </div>

              {/* AI Classification */}
              {issue.aiSuggestedCategory && (
                <div style={{ 
                  padding: '12px 16px', 
                  background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.05), rgba(139, 92, 246, 0.05))',
                  borderRadius: '8px',
                  border: '1px solid rgba(99, 102, 241, 0.2)'
                }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    AI-Suggested Category
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: '500', color: '#6366f1' }}>
                    {issue.aiSuggestedCategory}
                  </div>
                </div>
              )}

              {/* Requirements Badges */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {issue.requiresRCA && (
                  <span style={{ 
                    padding: '4px 10px', 
                    background: 'rgba(245, 158, 11, 0.1)', 
                    color: 'var(--risk-moderate)',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: '500'
                  }}>
                    Requires RCA
                  </span>
                )}
                {issue.requiresSustainabilityTesting && (
                  <span style={{ 
                    padding: '4px 10px', 
                    background: 'rgba(20, 184, 166, 0.1)', 
                    color: '#14b8a6',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: '500'
                  }}>
                    Requires Sustainability Testing
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Resolution Approval Panel */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Resolution Approval</h3>
            {!resolutionApproval && issue.currentStage !== 'resolved' && (
              <button 
                className="btn btn-sm btn-primary"
                onClick={() => setShowResolutionApprovalModal(true)}
              >
                + Assign Approvers
              </button>
            )}
          </div>
          <div className="card-body">
            {!resolutionApproval ? (
              <div style={{ textAlign: 'center', padding: '20px' }}>
                <div style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                  No resolution approvers assigned yet
                </div>
                {issue.currentStage !== 'resolved' && (
                  <button 
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowResolutionApprovalModal(true)}
                  >
                    Assign Approvers
                  </button>
                )}
              </div>
            ) : (
              <div>
                {/* Approval Status */}
                <div style={{
                  padding: '12px 16px',
                  background: resolutionApproval.status === 'Approved' ? '#d4edda' : '#fff3cd',
                  border: `1px solid ${resolutionApproval.status === 'Approved' ? '#c3e6cb' : '#ffc107'}`,
                  borderRadius: '6px',
                  marginBottom: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '18px' }}>
                      {resolutionApproval.status === 'Approved' ? '✅' : '⏳'}
                    </span>
                    <div>
                      <div style={{ fontWeight: '600', marginBottom: '2px' }}>
                        {resolutionApproval.status === 'Approved' ? 'Approved' : 'Pending Approval'}
                      </div>
                      <div style={{ fontSize: '13px', color: '#666' }}>
                        {resolutionApproval.status === 'Approved' 
                          ? `Approved by ${resolutionApproval.approvedBy?.length || 0} approver(s)`
                          : `Waiting for at least one approver to accept`
                        }
                      </div>
                    </div>
                  </div>
                </div>

                {/* Assigned Approvers */}
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                    ASSIGNED APPROVERS
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {resolutionApproval.approvers?.map((approver, idx) => {
                      const hasApproved = resolutionApproval.approvedBy?.some(a => a.approverId === approver.id);
                      const canApprove = currentUser && approver.id === currentUser.id && !hasApproved;

                      return (
                        <div 
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '10px 12px',
                            background: hasApproved ? '#f0fdf4' : 'var(--bg-secondary)',
                            border: hasApproved ? '1px solid #86efac' : '1px solid var(--border)',
                            borderRadius: '6px'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '50%',
                              background: hasApproved ? '#22c55e' : 'var(--primary)',
                              color: 'white',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '14px',
                              fontWeight: '600'
                            }}>
                              {hasApproved ? '✓' : approver.name.charAt(0)}
                            </div>
                            <div>
                              <div style={{ fontWeight: '500', fontSize: '14px' }}>
                                {approver.name}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                {approver.email}
                              </div>
                            </div>
                          </div>
                          <div>
                            {hasApproved ? (
                              <span style={{
                                padding: '4px 10px',
                                background: '#22c55e',
                                color: 'white',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: '500'
                              }}>
                                Approved
                              </span>
                            ) : canApprove ? (
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  className="btn btn-sm btn-success"
                                  onClick={() => handleResolutionDecision('Approved')}
                                  style={{ padding: '4px 12px', fontSize: '12px' }}
                                >
                                  Approve
                                </button>
                                <button
                                  className="btn btn-sm btn-danger"
                                  onClick={() => handleResolutionDecision('Rejected')}
                                  style={{ padding: '4px 12px', fontSize: '12px' }}
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span style={{
                                padding: '4px 10px',
                                background: '#fef3c7',
                                color: '#92400e',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: '500'
                              }}>
                                Pending
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Approval History */}
                {resolutionApproval.approvalHistory && resolutionApproval.approvalHistory.length > 0 && (
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                      APPROVAL HISTORY
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {resolutionApproval.approvalHistory.map((entry, idx) => (
                        <div 
                          key={idx}
                          style={{
                            padding: '8px 12px',
                            background: 'var(--bg-secondary)',
                            borderRadius: '4px',
                            fontSize: '13px'
                          }}
                        >
                          <span style={{ fontWeight: '500' }}>{entry.approverName}</span>
                          {' '}<span style={{ 
                            color: entry.decision === 'Approved' ? '#22c55e' : '#ef4444'
                          }}>
                            {entry.decision}
                          </span>
                          {' '}on {formatDate(entry.timestamp)}
                          {entry.comments && (
                            <div style={{ marginTop: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                              "{entry.comments}"
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Timeline */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Activity Timeline</h3>
          </div>
          <div className="card-body">
            {issue.workflowHistory && issue.workflowHistory.length > 0 ? (
              <div className="timeline">
                {issue.workflowHistory.map((entry, idx) => (
                  <div key={idx} className={`timeline-item ${idx === issue.workflowHistory.length - 1 ? '' : 'completed'}`}>
                    <div className="timeline-date">{formatDate(entry.timestamp)}</div>
                    <div className="timeline-title">{entry.action}</div>
                    <div className="timeline-description">
                      by {entry.performedByName}
                      {entry.comments && ` - "${entry.comments}"`}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                No activity recorded yet
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Similar Issues */}
      {issue.similarIssues && issue.similarIssues.length > 0 && (
        <div className="card mt-4">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
              Similar Issues (AI-Detected)
            </h3>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Status</th>
                  <th>Similarity</th>
                </tr>
              </thead>
              <tbody>
                {issue.similarIssues.map(similar => (
                  <tr key={similar.id} onClick={() => navigate(`/issues/${similar.id}`)}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{similar.id}</div>
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                        {similar.title.substring(0, 50)}...
                      </div>
                    </td>
                    <td>
                      <span className={`status-badge ${similar.currentStage === 'resolved' ? 'resolved' : 'active'}`}>
                        {similar.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '8px' 
                      }}>
                        <div style={{ 
                          width: '60px', 
                          height: '6px', 
                          background: 'var(--bg-tertiary)', 
                          borderRadius: '3px',
                          overflow: 'hidden'
                        }}>
                          <div style={{ 
                            width: `${similar.similarityScore}%`, 
                            height: '100%', 
                            background: '#6366f1',
                            borderRadius: '3px'
                          }}></div>
                        </div>
                        <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                          {similar.similarityScore}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tabs Section */}
      <div className="card mt-4">
        <div style={{ borderBottom: '1px solid var(--border-color)', padding: '0 20px' }}>
          <div style={{ display: 'flex', gap: '4px' }}>
            {[
              { id: 'tasks', label: 'Tasks', icon: '📋' },
              { id: 'comments', label: 'Comments', icon: '💬' },
              { id: 'attachments', label: 'Attachments', icon: '📎' },
              { id: 'approvals', label: 'Approvals', icon: '✅' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '12px 20px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  borderBottom: activeTab === tab.id ? '2px solid #3b82f6' : '2px solid transparent',
                  color: activeTab === tab.id ? '#3b82f6' : 'var(--text-secondary)',
                  fontWeight: activeTab === tab.id ? '600' : '400',
                  transition: 'all 0.2s'
                }}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>
        </div>
        
        <div style={{ padding: '20px' }}>
          {activeTab === 'tasks' && (
            <TasksPanel issueId={id} onTaskUpdate={loadIssue} />
          )}
          {activeTab === 'comments' && (
            <CommentsSection issueId={id} />
          )}
          {activeTab === 'attachments' && (
            <AttachmentsPanel issueId={id} canViewACP={currentUser?.role === 'System Admin' || currentUser?.role === 'QA Admin'} />
          )}
          {activeTab === 'approvals' && (
            <ApprovalPanel issueId={id} onApprovalChange={loadIssue} />
          )}
        </div>
      </div>

      {/* Urgent Modal */}
      {showUrgentModal && (
        <div className="modal-overlay" onClick={() => setShowUrgentModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {issue.isUrgent ? 'Remove Urgent Status' : 'Mark as Urgent'}
              </h3>
              <button className="modal-close" onClick={() => setShowUrgentModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              {!issue.isUrgent && (
                <div className="form-group">
                  <label className="form-label">Reason for urgency *</label>
                  <textarea
                    className="form-control"
                    placeholder="Explain why this issue is urgent..."
                    value={urgentReason}
                    onChange={(e) => setUrgentReason(e.target.value)}
                    rows={3}
                  />
                </div>
              )}
              {issue.isUrgent && (
                <p>Are you sure you want to remove the urgent status from this issue?</p>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowUrgentModal(false)}>
                Cancel
              </button>
              <button 
                className={`btn ${issue.isUrgent ? 'btn-secondary' : 'btn-danger'}`}
                onClick={handleToggleUrgent}
                disabled={!issue.isUrgent && !urgentReason.trim()}
              >
                {issue.isUrgent ? 'Remove Urgent' : 'Mark as Urgent'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Advance Modal */}
      {showAdvanceModal && (
        <div className="modal-overlay" onClick={() => setShowAdvanceModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Advance Issue</h3>
              <button className="modal-close" onClick={() => setShowAdvanceModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '16px' }}>
                Move this issue to <strong>{selectedAction?.stageName}</strong>?
              </p>
              <div className="form-group">
                <label className="form-label">Comments (optional)</label>
                <textarea
                  className="form-control"
                  placeholder="Add any notes about this transition..."
                  value={advanceComments}
                  onChange={(e) => setAdvanceComments(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button 
                className="btn btn-secondary" 
                onClick={() => setShowAdvanceModal(false)}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleAdvance}
                disabled={advancing}
              >
                {advancing ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Owner Modal */}
      {showAssignModal && (
        <div className="modal-overlay" onClick={() => setShowAssignModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {issue.issueOwnerId ? 'Reassign Issue Owner' : 'Assign Issue Owner'}
              </h3>
              <button className="modal-close" onClick={() => setShowAssignModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Select Owner *</label>
                <select
                  className="form-control"
                  value={selectedOwnerId}
                  onChange={(e) => setSelectedOwnerId(e.target.value)}
                  style={{ fontSize: '14px' }}
                >
                  <option value="">-- Select a user --</option>
                  {users.map(user => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({user.role})
                    </option>
                  ))}
                </select>
              </div>
              {issue.issueOwnerId && (
                <div style={{ 
                  padding: '12px', 
                  background: 'var(--bg-secondary)', 
                  borderRadius: '6px',
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                  marginTop: '12px'
                }}>
                  <strong>Current Owner:</strong> {issue.issueOwnerName}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowAssignModal(false)}>
                Cancel
              </button>
              <button 
                className="btn btn-primary"
                onClick={handleAssignOwner}
                disabled={!selectedOwnerId}
              >
                {issue.issueOwnerId ? 'Reassign' : 'Assign'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resolution Approval Modal */}
      {showResolutionApprovalModal && (
        <div className="modal-overlay" onClick={() => setShowResolutionApprovalModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Assign Resolution Approvers</h3>
              <button className="modal-close" onClick={() => setShowResolutionApprovalModal(false)}>&times;</button>
            </div>
            <div className="modal-body">
              <div style={{
                padding: '12px',
                background: '#e8f4f8',
                border: '1px solid #0288d1',
                borderRadius: '6px',
                marginBottom: '16px',
                fontSize: '13px',
                color: '#01579b'
              }}>
                <strong>ℹ️ Note:</strong> At least one approver must accept before this issue can be resolved.
              </div>
              
              <div className="form-group">
                <label className="form-label">Select Approvers *</label>
                <div style={{
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  maxHeight: '250px',
                  overflowY: 'auto',
                  padding: '8px'
                }}>
                  {users.map(user => (
                    <div 
                      key={user.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px',
                        cursor: 'pointer',
                        borderRadius: '4px',
                        transition: 'background 0.2s'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-secondary)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      onClick={() => {
                        setSelectedApproverIds(prev => 
                          prev.includes(user.id) 
                            ? prev.filter(id => id !== user.id)
                            : [...prev, user.id]
                        );
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedApproverIds.includes(user.id)}
                        onChange={() => {}}
                        style={{ cursor: 'pointer' }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: '500', fontSize: '14px' }}>
                          {user.name}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {user.email} • {user.role}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {selectedApproverIds.length > 0 && (
                <div style={{
                  marginTop: '12px',
                  padding: '10px 12px',
                  background: 'var(--bg-secondary)',
                  borderRadius: '6px',
                  fontSize: '13px'
                }}>
                  <strong>{selectedApproverIds.length}</strong> approver(s) selected
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button 
                className="btn btn-secondary" 
                onClick={() => setShowResolutionApprovalModal(false)}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary"
                onClick={handleAssignResolutionApprovers}
                disabled={selectedApproverIds.length === 0}
              >
                Assign Approvers
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default IssueDetail;
