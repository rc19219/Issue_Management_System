/**
 * Approval Panel Component
 * Displays and manages approval workflows for an issue
 * Implements requirements: REQ 35, 46, 79-81, 83, 138
 */

import { useState, useEffect } from 'react';
import { approvalsApi } from '../services/api';

const ApprovalPanel = ({ issueId, onApprovalChange }) => {
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedApproval, setExpandedApproval] = useState(null);
  const [actionComment, setActionComment] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadApprovals();
  }, [issueId]);

  const loadApprovals = async () => {
    try {
      setLoading(true);
      const response = await approvalsApi.getByIssue(issueId);
      setApprovals(response.data || []);
    } catch (error) {
      console.error('Failed to load approvals:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (approvalId) => {
    try {
      setProcessing(true);
      await approvalsApi.approve(approvalId, actionComment);
      setActionComment('');
      setExpandedApproval(null);
      loadApprovals();
      onApprovalChange?.();
    } catch (error) {
      console.error('Failed to approve:', error);
      alert('Failed to process approval');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (approvalId) => {
    if (!actionComment.trim()) {
      alert('Please provide a reason for rejection');
      return;
    }

    try {
      setProcessing(true);
      await approvalsApi.reject(approvalId, actionComment);
      setActionComment('');
      setExpandedApproval(null);
      loadApprovals();
      onApprovalChange?.();
    } catch (error) {
      console.error('Failed to reject:', error);
      alert('Failed to process rejection');
    } finally {
      setProcessing(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Approved': return 'bg-green-100 text-green-800';
      case 'Rejected': return 'bg-red-100 text-red-800';
      case 'Pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getApprovalTypeIcon = (type) => {
    switch (type) {
      case 'Risk Rating': return '⚠️';
      case 'Remediation Plan': return '🔧';
      case 'Task Completion': return '✅';
      case 'Closure': return '🔒';
      case 'Credit Memo': return '💳';
      case 'Refund': return '💰';
      case 'Date Extension': return '📅';
      default: return '📋';
    }
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleString();
  };

  const currentUserId = localStorage.getItem('userId') || 'user-1';

  if (loading) {
    return <div className="p-4 text-center">Loading approvals...</div>;
  }

  const pendingApprovals = approvals.filter(a => a.status === 'Pending');
  const completedApprovals = approvals.filter(a => a.status !== 'Pending');

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-4 border-b">
        <h3 className="text-lg font-semibold">
          Approvals 
          {pendingApprovals.length > 0 && (
            <span className="ml-2 px-2 py-0.5 bg-yellow-100 text-yellow-800 rounded text-sm">
              {pendingApprovals.length} Pending
            </span>
          )}
        </h3>
      </div>

      {/* Pending Approvals */}
      {pendingApprovals.length > 0 && (
        <div className="border-b">
          <div className="p-2 bg-yellow-50 border-b">
            <span className="text-sm font-medium text-yellow-800">
              ⏳ Pending Approvals
            </span>
          </div>
          {pendingApprovals.map((approval) => {
            const isApprover = approval.currentApproverIds?.includes(currentUserId) || 
                               approval.approverId === currentUserId;
            const isExpanded = expandedApproval === approval.id;

            return (
              <div key={approval.id} className="border-b last:border-b-0">
                <div 
                  className={`p-4 ${isApprover ? 'bg-yellow-50' : ''} cursor-pointer hover:bg-gray-50`}
                  onClick={() => setExpandedApproval(isExpanded ? null : approval.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{getApprovalTypeIcon(approval.approvalType)}</span>
                      <div>
                        <h4 className="font-medium">{approval.approvalType}</h4>
                        <p className="text-sm text-gray-600">{approval.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-xs ${getStatusColor(approval.status)}`}>
                        {approval.status}
                      </span>
                      {isApprover && (
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-xs">
                          Your Action Required
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Approval Chain Progress */}
                  {approval.approvalChain && approval.approvalChain.length > 1 && (
                    <div className="mt-3 flex items-center gap-2">
                      {approval.approvalChain.map((step, idx) => (
                        <div key={idx} className="flex items-center">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs
                            ${step.status === 'Approved' ? 'bg-green-500 text-white' : 
                              step.status === 'Pending' ? 'bg-yellow-500 text-white' : 
                              'bg-gray-300 text-gray-600'}`}>
                            {idx + 1}
                          </div>
                          {idx < approval.approvalChain.length - 1 && (
                            <div className={`w-8 h-0.5 ${
                              step.status === 'Approved' ? 'bg-green-500' : 'bg-gray-300'
                            }`} />
                          )}
                        </div>
                      ))}
                      <span className="text-xs text-gray-500 ml-2">
                        Level {approval.currentLevel || 1} of {approval.approvalChain.length}
                      </span>
                    </div>
                  )}
                </div>

                {/* Expanded Action Panel */}
                {isExpanded && isApprover && (
                  <div className="p-4 bg-gray-50 border-t">
                    <div className="mb-3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Comments (required for rejection)
                      </label>
                      <textarea
                        value={actionComment}
                        onChange={(e) => setActionComment(e.target.value)}
                        placeholder="Add your comments..."
                        className="w-full px-3 py-2 border rounded-md"
                        rows={2}
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => handleReject(approval.id)}
                        disabled={processing}
                        className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                      >
                        {processing ? 'Processing...' : 'Reject'}
                      </button>
                      <button
                        onClick={() => handleApprove(approval.id)}
                        disabled={processing}
                        className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
                      >
                        {processing ? 'Processing...' : 'Approve'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Completed Approvals */}
      <div>
        {completedApprovals.length === 0 && pendingApprovals.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No approvals for this issue yet.
          </div>
        ) : completedApprovals.length > 0 && (
          <>
            <div className="p-2 bg-gray-100 border-b">
              <span className="text-sm font-medium text-gray-700">
                Completed Approvals
              </span>
            </div>
            {completedApprovals.map((approval) => (
              <div key={approval.id} className="p-4 border-b last:border-b-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{getApprovalTypeIcon(approval.approvalType)}</span>
                    <div>
                      <h4 className="font-medium">{approval.approvalType}</h4>
                      <p className="text-sm text-gray-600">{approval.description}</p>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-xs ${getStatusColor(approval.status)}`}>
                    {approval.status}
                  </span>
                </div>
                <div className="mt-2 text-xs text-gray-500">
                  {approval.status === 'Approved' ? (
                    <span>Approved by {approval.approvedByName} on {formatDate(approval.approvedAt)}</span>
                  ) : (
                    <span>Rejected by {approval.rejectedByName} on {formatDate(approval.rejectedAt)}</span>
                  )}
                  {approval.comments && (
                    <p className="mt-1 text-gray-600 italic">"{approval.comments}"</p>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};

export default ApprovalPanel;
