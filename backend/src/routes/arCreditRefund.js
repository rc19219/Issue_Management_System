/**
 * AR (Accounts Receivable) & Credit/Refund Workflow Routes
 * Implements REQ 139-141
 * 
 * Features:
 * - Credit memo workflow with DOA approval
 * - Refund workflow with DOA approval
 * - AR task tracking and invoice tracking
 * - Automated notifications to AR personnel
 * - Workday approval integration
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const integrations = require('../services/externalIntegrations');

// ============================================
// DOA (DELEGATION OF AUTHORITY) RULES (REQ 138-139)
// ============================================

const DOA_RULES = {
    creditMemo: {
        thresholds: [
            { maxAmount: 5000, requiredApprovers: ['CP'], levels: 1 },
            { maxAmount: 25000, requiredApprovers: ['CP', 'VPL'], levels: 2 },
            { maxAmount: 100000, requiredApprovers: ['CP', 'VPL', 'PL'], levels: 3 },
            { maxAmount: Infinity, requiredApprovers: ['CP', 'VPL', 'PL', 'President'], levels: 4 }
        ]
    },
    refund: {
        thresholds: [
            { maxAmount: 10000, requiredApprovers: ['CP'], levels: 1 },
            { maxAmount: 50000, requiredApprovers: ['CP', 'VPL'], levels: 2 },
            { maxAmount: 200000, requiredApprovers: ['CP', 'VPL', 'PL'], levels: 3 },
            { maxAmount: Infinity, requiredApprovers: ['CP', 'VPL', 'PL', 'President'], levels: 4 }
        ]
    }
};

/**
 * Determine DOA approval levels based on amount
 */
function getDOAApprovalLevels(type, amount) {
    const rules = DOA_RULES[type];
    if (!rules) return null;
    
    for (const threshold of rules.thresholds) {
        if (amount <= threshold.maxAmount) {
            return {
                levels: threshold.levels,
                requiredApprovers: threshold.requiredApprovers,
                threshold: threshold.maxAmount
            };
        }
    }
    return null;
}

// ============================================
// CREDIT MEMO WORKFLOW (REQ 139-141)
// ============================================

/**
 * POST /api/ar/credit-memo/request
 * Request a credit memo (REQ 40, 139)
 */
router.post('/credit-memo/request', async (req, res) => {
    try {
        const {
            issueId,
            engagementId,
            taskId, // Optional - if requesting from a remediation task
            
            // Credit memo details
            amount,
            currency = 'USD',
            reason,
            clientId,
            clientName,
            invoiceNumber,
            invoiceDate,
            requestedBy,
            requestedByName,
            
            // Supporting documentation
            supportingDocs,
            justification
        } = req.body;
        
        if (!issueId || !amount || !reason || !requestedBy) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: issueId, amount, reason, requestedBy'
            });
        }
        
        // Determine DOA approval levels (REQ 138-139)
        const doaLevels = getDOAApprovalLevels('creditMemo', amount);
        
        if (!doaLevels) {
            return res.status(400).json({ 
                success: false, 
                error: 'Could not determine approval levels'
            });
        }
        
        // Get issue to fetch approvers from hierarchy
        const issue = dataStore.getIssueById(issueId);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Build approval chain based on DOA (REQ 138)
        const approvalChain = [];
        let level = 1;
        
        for (const approverRole of doaLevels.requiredApprovers) {
            let approverId = null;
            
            // Map role to issue field
            if (approverRole === 'CP') approverId = issue.cpId;
            else if (approverRole === 'VPL') approverId = issue.vicePracticeLeader || issue.practiceLeader;
            else if (approverRole === 'PL') approverId = issue.practiceLeader;
            else if (approverRole === 'President') approverId = issue.president;
            
            if (!approverId) {
                // Fallback to leadership role
                const leaders = dataStore.getUsersByRole('Leadership');
                if (leaders.length > 0) approverId = leaders[0].id;
            }
            
            const approver = dataStore.getUserById(approverId);
            
            approvalChain.push({
                level: level++,
                approverId: approverId,
                approverName: approver ? approver.name : 'Pending Assignment',
                approverRole: approverRole,
                status: level === 2 ? 'Pending' : 'Waiting', // First level is Pending
                decision: null,
                comments: null,
                decidedAt: null
            });
        }
        
        // Create approval request record
        const approvalData = {
            issueId,
            engagementId,
            taskId,
            approvalType: 'Credit Memo',
            arRequestType: 'credit_memo',
            amount,
            currency,
            reason,
            clientId,
            clientName,
            invoiceNumber,
            invoiceDate,
            justification,
            supportingDocs: supportingDocs || [],
            
            // DOA approval chain
            approvalChain,
            currentLevel: 1,
            totalLevels: doaLevels.levels,
            
            // Status tracking
            status: 'Pending',
            requestedBy,
            requestedByName,
            requestedAt: new Date().toISOString(),
            
            // AR tracking
            arStatus: 'Pending Approval',
            arAssignedTo: null,
            arProcessedAt: null,
            workdayUploadStatus: null
        };
        
        const approval = dataStore.createApproval(approvalData);
        
        // Notify first approver (REQ 139)
        const firstApprover = dataStore.getUserById(approvalChain[0].approverId);
        if (firstApprover) {
            dataStore.addNotification({
                type: 'credit_memo_approval_required',
                issueId,
                recipientId: firstApprover.id,
                recipientName: firstApprover.name,
                recipientEmail: firstApprover.email,
                title: `Credit Memo Approval Required - Level 1 of ${doaLevels.levels}`,
                message: `Credit memo request for ${currency} ${amount.toLocaleString()} requires your approval. Invoice: ${invoiceNumber}`,
                link: `/approvals/${approval.id}`,
                priority: 'high'
            });
        }
        
        // Update task if associated (mark as waiting for approval)
        if (taskId) {
            dataStore.updateTask(taskId, {
                status: 'Waiting for Approval',
                pendingApprovalId: approval.id
            });
        }
        
        res.json({
            success: true,
            data: approval,
            message: `Credit memo request created. Requires ${doaLevels.levels} level(s) of approval.`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/ar/credit-memo/:approvalId/approve-level
 * Approve credit memo at a specific DOA level (REQ 138-139)
 */
router.post('/credit-memo/:approvalId/approve-level', async (req, res) => {
    try {
        const {
            level,
            decision, // 'Approved', 'Rejected', 'Approved with Revisions'
            comments,
            approverId,
            approverName
        } = req.body;
        
        if (!level || !decision || !approverId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: level, decision, approverId'
            });
        }
        
        const approval = dataStore.processApprovalLevel(
            req.params.approvalId,
            level,
            decision,
            comments,
            approverId
        );
        
        if (!approval) {
            return res.status(404).json({ 
                success: false, 
                error: 'Approval not found'
            });
        }
        
        // If approved and not final level, notify next approver
        if (decision === 'Approved' && approval.status === 'Pending') {
            const nextLevel = approval.approvalChain.find(l => l.status === 'Pending');
            if (nextLevel) {
                const nextApprover = dataStore.getUserById(nextLevel.approverId);
                if (nextApprover) {
                    dataStore.addNotification({
                        type: 'credit_memo_approval_required',
                        issueId: approval.issueId,
                        recipientId: nextApprover.id,
                        recipientName: nextApprover.name,
                        recipientEmail: nextApprover.email,
                        title: `Credit Memo Approval Required - Level ${nextLevel.level} of ${approval.totalLevels}`,
                        message: `Credit memo request for ${approval.currency} ${approval.amount.toLocaleString()} requires your approval.`,
                        link: `/approvals/${approval.id}`,
                        priority: 'high'
                    });
                }
            }
        }
        
        // If fully approved, notify AR (REQ 140)
        if (approval.status === 'Approved') {
            const arTeam = dataStore.getUsersByRole('AR');
            arTeam.forEach(arUser => {
                dataStore.addNotification({
                    type: 'credit_memo_ready_for_ar',
                    issueId: approval.issueId,
                    recipientId: arUser.id,
                    recipientName: arUser.name,
                    recipientEmail: arUser.email,
                    title: `Credit Memo Ready for Processing`,
                    message: `Credit memo for ${approval.currency} ${approval.amount.toLocaleString()} has been fully approved and is ready for upload to Workday.`,
                    link: `/ar/credit-memos/${approval.id}`,
                    priority: 'high'
                });
            });
            
            // Update approval with AR assignment
            dataStore.updateApprovalStatus(req.params.approvalId, 'Approved', approverId, approverName, 'Fully approved - ready for AR processing');
        }
        
        // If rejected, notify requestor
        if (approval.status === 'Rejected') {
            const requestor = dataStore.getUserById(approval.requestedBy);
            if (requestor) {
                dataStore.addNotification({
                    type: 'credit_memo_rejected',
                    issueId: approval.issueId,
                    recipientId: requestor.id,
                    recipientName: requestor.name,
                    recipientEmail: requestor.email,
                    title: `Credit Memo Request Rejected`,
                    message: `Your credit memo request for ${approval.currency} ${approval.amount.toLocaleString()} was rejected. ${comments || ''}`,
                    link: `/approvals/${approval.id}`,
                    priority: 'high'
                });
            }
        }
        
        res.json({
            success: true,
            data: approval,
            message: `Level ${level} ${decision.toLowerCase()}`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// REFUND WORKFLOW (REQ 139-141)
// ============================================

/**
 * POST /api/ar/refund/request
 * Request a refund (similar to credit memo with different DOA)
 */
router.post('/refund/request', async (req, res) => {
    try {
        const {
            issueId,
            engagementId,
            taskId,
            amount,
            currency = 'USD',
            reason,
            clientId,
            clientName,
            paymentMethod,
            bankDetails,
            requestedBy,
            requestedByName,
            justification
        } = req.body;
        
        if (!issueId || !amount || !reason || !requestedBy) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields'
            });
        }
        
        // Determine DOA approval levels for refund (REQ 138-139)
        const doaLevels = getDOAApprovalLevels('refund', amount);
        
        // Get issue for hierarchy
        const issue = dataStore.getIssueById(issueId);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Build approval chain
        const approvalChain = [];
        let level = 1;
        
        for (const approverRole of doaLevels.requiredApprovers) {
            let approverId = null;
            
            if (approverRole === 'CP') approverId = issue.cpId;
            else if (approverRole === 'VPL') approverId = issue.vicePracticeLeader || issue.practiceLeader;
            else if (approverRole === 'PL') approverId = issue.practiceLeader;
            else if (approverRole === 'President') approverId = issue.president;
            
            if (!approverId) {
                const leaders = dataStore.getUsersByRole('Leadership');
                if (leaders.length > 0) approverId = leaders[0].id;
            }
            
            const approver = dataStore.getUserById(approverId);
            
            approvalChain.push({
                level: level++,
                approverId,
                approverName: approver ? approver.name : 'Pending Assignment',
                approverRole,
                status: level === 2 ? 'Pending' : 'Waiting',
                decision: null,
                comments: null,
                decidedAt: null
            });
        }
        
        // Create approval
        const approvalData = {
            issueId,
            engagementId,
            taskId,
            approvalType: 'Refund',
            arRequestType: 'refund',
            amount,
            currency,
            reason,
            clientId,
            clientName,
            paymentMethod,
            bankDetails,
            justification,
            approvalChain,
            currentLevel: 1,
            totalLevels: doaLevels.levels,
            status: 'Pending',
            requestedBy,
            requestedByName,
            requestedAt: new Date().toISOString(),
            arStatus: 'Pending Approval',
            arAssignedTo: null,
            arProcessedAt: null
        };
        
        const approval = dataStore.createApproval(approvalData);
        
        // Notify first approver
        const firstApprover = dataStore.getUserById(approvalChain[0].approverId);
        if (firstApprover) {
            dataStore.addNotification({
                type: 'refund_approval_required',
                issueId,
                recipientId: firstApprover.id,
                recipientName: firstApprover.name,
                recipientEmail: firstApprover.email,
                title: `Refund Approval Required - Level 1 of ${doaLevels.levels}`,
                message: `Refund request for ${currency} ${amount.toLocaleString()} requires your approval. Client: ${clientName}`,
                link: `/approvals/${approval.id}`,
                priority: 'high'
            });
        }
        
        res.json({
            success: true,
            data: approval,
            message: `Refund request created. Requires ${doaLevels.levels} level(s) of approval.`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// AR TASK TRACKING (REQ 140-141)
// ============================================

/**
 * GET /api/ar/pending-items
 * Get all items pending AR processing (REQ 140)
 */
router.get('/pending-items', (req, res) => {
    try {
        const { arUserId } = req.query;
        
        // Get all approved credit memos and refunds pending AR processing
        const allApprovals = dataStore.getApprovalsByIssueId?.('') || [];
        
        const pendingItems = [];
        const issues = dataStore.getIssues();
        
        issues.forEach(issue => {
            const approvals = dataStore.getApprovalsByIssueId(issue.id);
            approvals.forEach(approval => {
                if (
                    approval.status === 'Approved' && 
                    (approval.arRequestType === 'credit_memo' || approval.arRequestType === 'refund') &&
                    approval.arStatus === 'Pending AR Processing'
                ) {
                    pendingItems.push({
                        ...approval,
                        issue: {
                            id: issue.id,
                            title: issue.title,
                            clientName: issue.clientName
                        }
                    });
                }
            });
        });
        
        res.json({
            success: true,
            data: pendingItems,
            count: pendingItems.length
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/ar/:approvalId/upload-to-workday
 * Mark as uploaded to Workday (REQ 140)
 */
router.post('/:approvalId/upload-to-workday', async (req, res) => {
    try {
        const { arUserId, arUserName, workdayReferenceNumber } = req.body;
        
        if (!arUserId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required field: arUserId'
            });
        }
        
        const approval = dataStore.getApprovalById(req.params.approvalId);
        if (!approval) {
            return res.status(404).json({ success: false, error: 'Approval not found' });
        }
        
        // Mock Workday upload (REQ 94-95)
        const workdayResult = await integrations.Workday.submitApprovalRequest({
            type: approval.arRequestType,
            amount: approval.amount,
            currency: approval.currency,
            clientName: approval.clientName,
            reason: approval.reason
        });
        
        // Update approval
        dataStore.updateApprovalStatus(
            req.params.approvalId,
            approval.status, // Keep as Approved
            arUserId,
            arUserName,
            `Uploaded to Workday: ${workdayReferenceNumber || workdayResult.workdayRequestId}`
        );
        
        // Update AR tracking fields
        const updatedApproval = dataStore.getApprovalById(req.params.approvalId);
        if (updatedApproval) {
            updatedApproval.arStatus = 'Uploaded to Workday';
            updatedApproval.arAssignedTo = arUserId;
            updatedApproval.arProcessedAt = new Date().toISOString();
            updatedApproval.workdayUploadStatus = 'Success';
            updatedApproval.workdayReferenceNumber = workdayReferenceNumber || workdayResult.workdayRequestId;
        }
        
        // Notify requestor
        const requestor = dataStore.getUserById(approval.requestedBy);
        if (requestor) {
            dataStore.addNotification({
                type: 'ar_processed',
                issueId: approval.issueId,
                recipientId: requestor.id,
                recipientName: requestor.name,
                recipientEmail: requestor.email,
                title: `${approval.approvalType} Processed`,
                message: `Your ${approval.approvalType.toLowerCase()} for ${approval.currency} ${approval.amount.toLocaleString()} has been uploaded to Workday.`,
                link: `/approvals/${approval.id}`,
                priority: 'normal'
            });
        }
        
        res.json({
            success: true,
            data: updatedApproval,
            message: `${approval.approvalType} uploaded to Workday successfully`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/ar/invoice-tracking
 * AR-specific invoice tracking report (REQ 140)
 */
router.get('/invoice-tracking', (req, res) => {
    try {
        const { startDate, endDate, status } = req.query;
        
        const issues = dataStore.getIssues();
        const report = [];
        
        issues.forEach(issue => {
            const approvals = dataStore.getApprovalsByIssueId(issue.id);
            approvals.forEach(approval => {
                if (approval.arRequestType === 'credit_memo' || approval.arRequestType === 'refund') {
                    report.push({
                        issueId: issue.id,
                        issueTitle: issue.title,
                        approvalId: approval.id,
                        type: approval.arRequestType,
                        amount: approval.amount,
                        currency: approval.currency,
                        clientName: approval.clientName,
                        invoiceNumber: approval.invoiceNumber,
                        status: approval.status,
                        arStatus: approval.arStatus,
                        requestedAt: approval.requestedAt,
                        approvedAt: approval.approvedAt,
                        arProcessedAt: approval.arProcessedAt,
                        workdayReferenceNumber: approval.workdayReferenceNumber
                    });
                }
            });
        });
        
        res.json({
            success: true,
            data: report,
            count: report.length,
            totalAmount: report.reduce((sum, item) => sum + item.amount, 0)
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
