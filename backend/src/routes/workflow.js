/**
 * Workflow API Routes
 */

const express = require('express');
const router = express.Router();
const workflowService = require('../services/workflowService');
const dataStore = require('../models/enhancedDataStore');
const enhancedDataStore = require('../models/enhancedDataStore');
const emailService = require('../services/emailService');

// ============================================
// NOTIFICATION HELPER FUNCTIONS
// ============================================

/**
 * Get all stakeholders for an issue
 */
function getIssueStakeholders(issue) {
    const stakeholderIds = new Set();
    if (issue.reporterId) stakeholderIds.add(issue.reporterId);
    if (issue.issueOwnerId) stakeholderIds.add(issue.issueOwnerId);
    if (issue.cpId) stakeholderIds.add(issue.cpId);
    if (issue.epId) stakeholderIds.add(issue.epId);
    if (issue.emId) stakeholderIds.add(issue.emId);
    if (issue.teamMemberResponsible) stakeholderIds.add(issue.teamMemberResponsible);
    
    const stakeholders = [];
    stakeholderIds.forEach(id => {
        const user = enhancedDataStore.getUserById(id);
        if (user) stakeholders.push(user);
    });
    return stakeholders;
}

/**
 * Send notifications to users
 */
function notifyUsers(recipients, notification) {
    recipients.forEach(recipient => {
        if (recipient && recipient.id) {
            enhancedDataStore.addNotification({
                ...notification,
                recipientId: recipient.id,
                recipientName: recipient.name,
                recipientEmail: recipient.email
            });
        }
    });
}

/**
 * Notify stakeholders about stage change
 */
async function notifyStageChange(issue, previousStage, newStage, userId) {
    const user = enhancedDataStore.getUserById(userId);
    const userName = user ? user.name : 'System';
    const stakeholders = getIssueStakeholders(issue);
    const recipients = stakeholders.filter(s => s.id !== userId);
    
    // In-app notification
    notifyUsers(recipients, {
        type: 'stage_change',
        issueId: issue.id,
        title: `Issue ${issue.id} moved to ${newStage}`,
        message: `${userName} moved "${issue.title}" from ${previousStage} to ${newStage}`,
        link: `/issues/${issue.id}`,
        priority: 'normal'
    });
    
    // Email notification to groups
    try {
        console.log(`[Workflow] Sending email for stage change: ${previousStage} -> ${newStage}`);
        await emailService.notifyStageChange(issue, previousStage, newStage, userName);
        console.log(`[Workflow] Email sent successfully for stage change`);
    } catch (emailError) {
        console.error(`[Workflow] Failed to send email for stage change: ${emailError.message}`);
    }
    
    console.log(`📬 Notified ${recipients.length} users about stage change for ${issue.id}`);
}

// GET /api/workflow/definition - Get workflow definition
router.get('/definition', (req, res) => {
    try {
        const definition = workflowService.getWorkflowDefinition();
        res.json({
            success: true,
            data: definition
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/workflow/stats - Get workflow statistics
router.get('/stats', (req, res) => {
    try {
        const stats = workflowService.getWorkflowStats();
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/workflow/:issueId/actions - Get available actions for an issue
router.get('/:issueId/actions', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.issueId);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const actions = workflowService.getAvailableActions(issue);
        res.json({
            success: true,
            data: actions,
            currentStage: issue.currentStage,
            currentStatus: issue.status
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/workflow/:issueId/path - Get expected workflow path
router.get('/:issueId/path', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.issueId);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const path = workflowService.getExpectedWorkflowPath(issue);
        res.json({
            success: true,
            data: path,
            currentStage: issue.currentStage
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/workflow/:issueId/history - Get workflow history
router.get('/:issueId/history', (req, res) => {
    try {
        const history = dataStore.getWorkflowHistory(req.params.issueId);
        res.json({
            success: true,
            data: history
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/workflow/:issueId/advance - Advance issue to next stage
router.post('/:issueId/advance', async (req, res) => {
    try {
        const { targetStage, userId, comments } = req.body;
        
        console.log(`[Workflow] Advancing issue ${req.params.issueId} to ${targetStage} by ${userId}`);
        
        if (!targetStage || !userId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: targetStage, userId' 
            });
        }
        
        // Get issue before advancing to capture previous stage
        const issueBefore = dataStore.getIssueById(req.params.issueId);
        if (!issueBefore) {
            return res.status(404).json({ 
                success: false, 
                error: 'Issue not found' 
            });
        }
        const previousStage = issueBefore.currentStage || 'unknown';

        // Check if moving to resolved stage
        if (targetStage === 'resolved') {
            // Check if resolution approval exists and is approved
            const resolutionApproval = dataStore.getApprovals().find(
                a => a.issueId === req.params.issueId && 
                     a.approvalType === 'Resolution' && 
                     a.status !== 'Cancelled'
            );

            if (!resolutionApproval) {
                return res.status(400).json({
                    success: false,
                    error: 'Cannot resolve issue without resolution approval. Please assign approvers first.',
                    code: 'NO_RESOLUTION_APPROVAL'
                });
            }

            if (resolutionApproval.status !== 'Approved') {
                return res.status(400).json({
                    success: false,
                    error: 'Cannot resolve issue. Resolution approval is pending approval from assigned approvers.',
                    code: 'RESOLUTION_APPROVAL_PENDING',
                    approvalData: {
                        approvers: resolutionApproval.approvers,
                        approvedBy: resolutionApproval.approvedBy || [],
                        status: resolutionApproval.status
                    }
                });
            }

            console.log(`✅ Resolution approval verified for issue ${req.params.issueId}`);
        }
        
        const result = workflowService.advanceIssue(
            req.params.issueId, 
            targetStage, 
            userId, 
            comments
        );
        
        // Get updated issue and send notification (non-blocking)
        const issueAfter = dataStore.getIssueById(req.params.issueId);
        if (issueAfter) {
            // Don't await - let it run in background to avoid blocking response
            notifyStageChange(issueAfter, previousStage, targetStage, userId)
                .catch(err => console.error('[Workflow] Notification error:', err.message));
        }
        
        console.log(`[Workflow] Successfully advanced issue ${req.params.issueId} from ${previousStage} to ${targetStage}`);
        
        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        console.error(`[Workflow] Error advancing issue: ${error.message}`);
        res.status(400).json({ success: false, error: error.message });
    }
});

// POST /api/workflow/:issueId/approval - Create approval request
router.post('/:issueId/approval', (req, res) => {
    try {
        const { approvalType, approverId } = req.body;
        
        const approval = workflowService.createApprovalRequest(
            req.params.issueId,
            approvalType,
            approverId
        );
        
        res.status(201).json({
            success: true,
            data: approval
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/workflow/approval/:approvalId - Process approval
router.put('/approval/:approvalId', (req, res) => {
    try {
        const { decision, comments } = req.body;
        
        if (!decision || !['Approved', 'Rejected'].includes(decision)) {
            return res.status(400).json({ 
                success: false, 
                error: 'Invalid decision. Must be Approved or Rejected' 
            });
        }
        
        const approval = workflowService.processApproval(
            req.params.approvalId,
            decision,
            comments
        );
        
        res.json({
            success: true,
            data: approval
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
