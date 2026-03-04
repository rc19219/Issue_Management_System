/**
 * Approvals API Routes
 * Implements requirements: REQ 35, 46, 79-81, 83, 138
 * 
 * Features:
 * - Hierarchical approval workflows (REQ 46)
 * - Risk rating approval (REQ 35, 72)
 * - DOA approval rules (REQ 138)
 * - Email action support (REQ 80, 86)
 * - Bulk approvals (REQ 54, 59)
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const notificationService = require('../services/notificationService');

// Approval type configurations
const APPROVAL_CONFIGS = {
    'Risk Rating': {
        forRatings: ['Low', 'Very Low'],
        approverRoles: ['VPL', 'PL'],
        levels: 1
    },
    'Remediation Plan': {
        approverRoles: ['Issue Owner', 'QA'],
        levels: 2
    },
    'Task Completion': {
        approverRoles: ['Issue Owner'],
        levels: 1
    },
    'Closure': {
        approverRoles: ['Issue Owner', 'QA', 'Legal', 'Leadership'],
        levels: 4,
        hierarchical: true
    },
    'Credit Memo': {
        approverRoles: ['Finance', 'Leadership'],
        thresholds: [
            { maxAmount: 5000, levels: 1 },
            { maxAmount: 25000, levels: 2 },
            { maxAmount: 100000, levels: 3 },
            { maxAmount: Infinity, levels: 4 }
        ]
    },
    'Refund': {
        approverRoles: ['Finance', 'Leadership', 'President'],
        thresholds: [
            { maxAmount: 10000, levels: 1 },
            { maxAmount: 50000, levels: 2 },
            { maxAmount: 200000, levels: 3 },
            { maxAmount: Infinity, levels: 4 }
        ]
    },
    'Date Extension': {
        approverRoles: ['Issue Owner', 'QA'],
        levels: 2
    }
};

// ==== IN-APP NOTIFICATION HELPERS ====

// Notify approver that approval is required (REQ 79)
function notifyApprovalRequired(approval, issue, approver, level) {
    dataStore.addNotification({
        type: 'approval_required',
        issueId: issue.id,
        recipientId: approver.id,
        recipientName: approver.name,
        recipientEmail: approver.email,
        title: `Approval Required: ${approval.approvalType}`,
        message: `Your approval is required for ${approval.approvalType} on issue ${issue.id}: ${issue.title}. Level ${level} of ${approval.totalLevels}.`,
        link: `/issues/${issue.id}`,
        priority: 'high'
    });
}

// Notify requestor and stakeholders that approval was granted
function notifyApprovalGranted(approval, issue, recipients) {
    recipients.forEach(user => {
        dataStore.addNotification({
            type: 'approval_granted',
            issueId: issue.id,
            recipientId: user.id,
            recipientName: user.name,
            recipientEmail: user.email,
            title: `${approval.approvalType} Approved`,
            message: `The ${approval.approvalType} request for issue ${issue.id} has been fully approved.`,
            link: `/issues/${issue.id}`,
            priority: 'normal'
        });
    });
}

// Notify requestor and stakeholders that approval was rejected
function notifyApprovalRejected(approval, issue, recipients, rejectionComments) {
    recipients.forEach(user => {
        dataStore.addNotification({
            type: 'approval_rejected',
            issueId: issue.id,
            recipientId: user.id,
            recipientName: user.name,
            recipientEmail: user.email,
            title: `${approval.approvalType} Rejected`,
            message: `The ${approval.approvalType} request for issue ${issue.id} was rejected.${rejectionComments ? ' Reason: ' + rejectionComments : ''}`,
            link: `/issues/${issue.id}`,
            priority: 'high'
        });
    });
}

// Notify requestor that approval moved to next level
function notifyApprovalProgress(approval, issue, requestor, currentLevel, totalLevels) {
    if (!requestor) return;
    
    dataStore.addNotification({
        type: 'approval_progress',
        issueId: issue.id,
        recipientId: requestor.id,
        recipientName: requestor.name,
        recipientEmail: requestor.email,
        title: `${approval.approvalType} Progress`,
        message: `Level ${currentLevel} of ${totalLevels} approved for ${approval.approvalType} on issue ${issue.id}. Moving to next level.`,
        link: `/issues/${issue.id}`,
        priority: 'normal'
    });
}

// GET /api/approvals - Get all approvals with filters
router.get('/', (req, res) => {
    try {
        const { issueId, approverId, status, type } = req.query;
        
        let approvals = [];
        
        if (issueId) {
            approvals = dataStore.getApprovalsByIssueId(issueId);
        } else if (approverId) {
            approvals = dataStore.getPendingApprovalsByApprover(approverId);
        } else {
            // Get all approvals (normally would be paginated)
            const issues = dataStore.getIssues();
            issues.forEach(issue => {
                approvals.push(...dataStore.getApprovalsByIssueId(issue.id));
            });
        }
        
        if (status) {
            approvals = approvals.filter(a => a.status === status);
        }
        if (type) {
            approvals = approvals.filter(a => a.approvalType === type);
        }
        
        res.json({
            success: true,
            data: approvals,
            count: approvals.length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/approvals/:id - Get single approval
router.get('/:id', (req, res) => {
    try {
        const approval = dataStore.getApprovalById(req.params.id);
        
        if (!approval) {
            return res.status(404).json({ success: false, error: 'Approval not found' });
        }
        
        // Get related issue
        const issue = dataStore.getIssueById(approval.issueId);
        
        res.json({
            success: true,
            data: {
                ...approval,
                issue: issue ? {
                    id: issue.id,
                    title: issue.title,
                    status: issue.status,
                    riskRating: issue.riskRating,
                    financialExposure: issue.financialExposure
                } : null
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/approvals - Create approval request (REQ 79)
router.post('/', (req, res) => {
    try {
        const {
            issueId,
            approvalType,
            requestedBy,
            requestedByName,
            amount, // For DOA approvals
            comments
        } = req.body;
        
        if (!issueId || !approvalType || !requestedBy) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: issueId, approvalType, requestedBy'
            });
        }
        
        // Verify issue exists
        const issue = dataStore.getIssueById(issueId);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Get approval configuration
        const config = APPROVAL_CONFIGS[approvalType];
        if (!config) {
            return res.status(400).json({
                success: false,
                error: `Invalid approval type: ${approvalType}`
            });
        }
        
        // Determine number of levels based on amount (for DOA approvals)
        let levels = config.levels || 1;
        let doaLevel = null;
        
        if (config.thresholds && amount) {
            const threshold = config.thresholds.find(t => amount <= t.maxAmount);
            levels = threshold ? threshold.levels : config.thresholds[config.thresholds.length - 1].levels;
            doaLevel = levels;
        }
        
        // Build approval chain (REQ 46)
        const approvalChain = [];
        const approverRoles = config.approverRoles.slice(0, levels);
        
        for (let i = 0; i < levels; i++) {
            const role = approverRoles[i] || approverRoles[approverRoles.length - 1];
            let approver;
            
            // Find appropriate approver based on role
            if (role === 'Issue Owner') {
                approver = dataStore.getUserById(issue.issueOwnerId);
            } else if (role === 'Leadership' || role === 'VPL' || role === 'PL') {
                approver = dataStore.getUserById(issue.vplId || issue.plId);
            } else {
                const roleUsers = dataStore.getUsersByRole(role);
                approver = roleUsers[0]; // In production, would use assignment rules
            }
            
            if (approver) {
                approvalChain.push({
                    level: i + 1,
                    approverId: approver.id,
                    approverName: approver.name,
                    role,
                    status: i === 0 ? 'Pending' : 'Waiting', // Only first level is pending
                    decision: null,
                    comments: null,
                    decidedAt: null
                });
            }
        }
        
        if (approvalChain.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No approvers found for this approval type'
            });
        }
        
        const approval = dataStore.createApproval({
            issueId,
            approvalType,
            requestedBy,
            requestedByName,
            requestedAt: new Date().toISOString(),
            approvalChain,
            totalLevels: approvalChain.length,
            amount,
            doaLevel,
            comments
        });
        
        // Send notification to first approver (REQ 79)
        const firstApprover = dataStore.getUserById(approvalChain[0].approverId);
        if (firstApprover) {
            // In-app notification
            notifyApprovalRequired(approval, issue, firstApprover, 1);
            // Email notification
            notificationService.notifyApprovalRequired(approval, issue, firstApprover);
        }
        
        res.status(201).json({
            success: true,
            data: approval
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/approvals/:id/decide - Process approval decision (REQ 46, 80)
router.put('/:id/decide', (req, res) => {
    try {
        const { decision, comments, approverId, approverName } = req.body;
        
        if (!decision || !['Approved', 'Rejected'].includes(decision) || !approverId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: decision (Approved/Rejected), approverId'
            });
        }
        
        const approval = dataStore.getApprovalById(req.params.id);
        if (!approval) {
            return res.status(404).json({ success: false, error: 'Approval not found' });
        }

        const issue = dataStore.getIssueById(approval.issueId);
        
        // Handle Resolution approval (special case with multiple approvers)
        if (approval.approvalType === 'Resolution' && approval.requiresAtLeastOne) {
            // Check if this user is one of the assigned approvers
            if (!approval.approverIds.includes(approverId)) {
                return res.status(400).json({
                    success: false,
                    error: 'You are not assigned as an approver for this resolution'
                });
            }

            // Check if user already decided
            const alreadyApproved = approval.approvedBy && approval.approvedBy.some(a => a.approverId === approverId);
            if (alreadyApproved) {
                return res.status(400).json({
                    success: false,
                    error: 'You have already provided your decision'
                });
            }

            // Record the approval history
            if (!approval.approvalHistory) {
                approval.approvalHistory = [];
            }
            
            approval.approvalHistory.push({
                approverId,
                approverName: approverName || dataStore.getUserById(approverId)?.name || 'Unknown',
                decision,
                comments,
                timestamp: new Date().toISOString()
            });

            if (decision === 'Approved') {
                // Add to approved list
                if (!approval.approvedBy) {
                    approval.approvedBy = [];
                }
                
                approval.approvedBy.push({
                    approverId,
                    approverName: approverName || dataStore.getUserById(approverId)?.name || 'Unknown',
                    approvedAt: new Date().toISOString()
                });

                // Mark as approved since we have at least one approval
                approval.status = 'Approved';
                approval.approvedAt = new Date().toISOString();

                console.log(`✅ Resolution approved by ${approverName} for issue ${approval.issueId}`);

                // Notify stakeholders
                const recipients = [
                    dataStore.getUserById(issue.issueOwnerId),
                    dataStore.getUserById(issue.reporterId),
                    ...dataStore.getUsersByRole('IM')
                ].filter(Boolean);
                
                notifyApprovalGranted(approval, issue, recipients);
                notificationService.notifyApprovalGranted(approval, issue, recipients);

            } else {
                // One rejection doesn't fail the whole approval (others can still approve)
                console.log(`⚠️  Resolution rejected by ${approverName} for issue ${approval.issueId} (others can still approve)`);
                
                // Notify requestor
                const requestor = dataStore.getUserById(approval.requestedBy);
                if (requestor) {
                    dataStore.addNotification({
                        type: 'approval_info',
                        issueId: issue.id,
                        recipientId: requestor.id,
                        recipientName: requestor.name,
                        recipientEmail: requestor.email,
                        title: `Resolution approval rejected by ${approverName}`,
                        message: `${approverName} rejected the resolution for issue ${issue.id}, but other approvers can still approve.`,
                        link: `/issues/${issue.id}`,
                        priority: 'normal'
                    });
                }
            }

            // Update the approval record
            dataStore.updateApproval(approval.id, approval);

            res.json({
                success: true,
                data: approval
            });
            return;
        }
        
        // Standard approval chain logic for other approval types
        const currentLevelItem = approval.approvalChain.find(l => 
            l.approverId === approverId && l.status === 'Pending'
        );
        
        if (!currentLevelItem) {
            return res.status(400).json({
                success: false,
                error: 'You are not the current approver or have already decided'
            });
        }
        
        // Process the decision
        const updatedApproval = dataStore.processApprovalLevel(
            req.params.id,
            currentLevelItem.level,
            decision,
            comments,
            approverId
        );
        
        // Send appropriate notifications
        if (decision === 'Approved' && updatedApproval.status === 'Pending') {
            // Move to next level (REQ 46)
            const nextLevel = updatedApproval.approvalChain.find(l => l.status === 'Waiting');
            if (nextLevel) {
                nextLevel.status = 'Pending';
                const nextApprover = dataStore.getUserById(nextLevel.approverId);
                if (nextApprover) {
                    // In-app notification for next approver
                    notifyApprovalRequired(updatedApproval, issue, nextApprover, nextLevel.level);
                    // Email notification
                    notificationService.notifyApprovalRequired(updatedApproval, issue, nextApprover);
                }
            }
            
            // Notify requestor of progress
            const requestor = dataStore.getUserById(approval.requestedBy);
            notifyApprovalProgress(updatedApproval, issue, requestor, currentLevelItem.level, approval.totalLevels);
        }
        
        // Send final decision notifications
        if (updatedApproval.status === 'Approved') {
            const recipients = [
                dataStore.getUserById(issue.issueOwnerId),
                ...dataStore.getUsersByRole('IM'),
                dataStore.getUserById(approval.requestedBy)
            ].filter(Boolean);
            // In-app notifications
            notifyApprovalGranted(updatedApproval, issue, recipients);
            // Email notification
            notificationService.notifyApprovalGranted(updatedApproval, issue, recipients);
        } else if (updatedApproval.status === 'Rejected') {
            const recipients = [
                dataStore.getUserById(issue.issueOwnerId),
                ...dataStore.getUsersByRole('IM'),
                dataStore.getUserById(approval.requestedBy)
            ].filter(Boolean);
            // In-app notifications
            notifyApprovalRejected(updatedApproval, issue, recipients, comments);
            // Email notification
            notificationService.notifyApprovalRejected(updatedApproval, issue, recipients);
        }
        
        res.json({
            success: true,
            data: updatedApproval
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/approvals/email-action - Process email action (REQ 80, 86)
router.post('/email-action', (req, res) => {
    try {
        const { token, decision, comments } = req.body;
        
        if (!token) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: token'
            });
        }
        
        // Validate token
        const tokenResult = notificationService.processEmailAction(token);
        
        if (!tokenResult || !tokenResult.valid) {
            return res.status(400).json({
                success: false,
                error: tokenResult?.reason || 'Invalid or expired token'
            });
        }
        
        // Process the approval based on token data
        const { issueId, action, approverId } = tokenResult;
        
        // Find pending approval for this issue and approver
        const approvals = dataStore.getApprovalsByIssueId(issueId);
        const pendingApproval = approvals.find(a => 
            a.status === 'Pending' &&
            a.approvalChain.some(l => l.approverId === approverId && l.status === 'Pending')
        );
        
        if (!pendingApproval) {
            return res.status(404).json({
                success: false,
                error: 'No pending approval found for this action'
            });
        }
        
        const finalDecision = action === 'approve' ? 'Approved' : decision || 'Rejected';
        
        const updatedApproval = dataStore.processApprovalLevel(
            pendingApproval.id,
            pendingApproval.currentLevel,
            finalDecision,
            comments || `${finalDecision} via email`,
            approverId
        );
        
        res.json({
            success: true,
            data: updatedApproval,
            message: `Approval ${finalDecision.toLowerCase()} successfully via email`
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/approvals/bulk-approve - Bulk approve (REQ 54, 59)
router.post('/bulk-approve', (req, res) => {
    try {
        const { approvalIds, approverId, approverName, comments } = req.body;
        
        if (!approvalIds || !Array.isArray(approvalIds) || approvalIds.length === 0 || !approverId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: approvalIds (non-empty array), approverId'
            });
        }
        
        const results = approvalIds.map(approvalId => {
            try {
                const approval = dataStore.getApprovalById(approvalId);
                if (!approval) {
                    return { approvalId, success: false, error: 'Approval not found' };
                }
                
                const currentLevelItem = approval.approvalChain.find(l => 
                    l.approverId === approverId && l.status === 'Pending'
                );
                
                if (!currentLevelItem) {
                    return { approvalId, success: false, error: 'Not the current approver' };
                }
                
                const updatedApproval = dataStore.processApprovalLevel(
                    approvalId,
                    currentLevelItem.level,
                    'Approved',
                    comments || 'Bulk approved',
                    approverId
                );
                
                return { approvalId, success: true, status: updatedApproval.status };
            } catch (error) {
                return { approvalId, success: false, error: error.message };
            }
        });
        
        res.json({
            success: true,
            data: {
                total: approvalIds.length,
                approved: results.filter(r => r.success).length,
                failed: results.filter(r => !r.success).length,
                results
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/approvals/pending/:userId - Get pending approvals for user
router.get('/pending/:userId', (req, res) => {
    try {
        const approvals = dataStore.getPendingApprovalsByApprover(req.params.userId);
        
        // Enrich with issue details
        const enrichedApprovals = approvals.map(approval => {
            const issue = dataStore.getIssueById(approval.issueId);
            return {
                ...approval,
                issueTitle: issue?.title,
                issueRiskRating: issue?.riskRating,
                issueFinancialExposure: issue?.financialExposure
            };
        });
        
        res.json({
            success: true,
            data: enrichedApprovals,
            count: enrichedApprovals.length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/approvals/types - Get approval type configurations
router.get('/types', (req, res) => {
    res.json({
        success: true,
        data: APPROVAL_CONFIGS
    });
});

// POST /api/approvals/resolution/assign - Assign resolution approvers to an issue
router.post('/resolution/assign', (req, res) => {
    try {
        const {
            issueId,
            approverIds, // Array of user IDs who can approve resolution
            assignedBy,
            assignedByName,
            comments
        } = req.body;

        if (!issueId || !approverIds || !Array.isArray(approverIds) || approverIds.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: issueId, approverIds (array)'
            });
        }

        // Verify issue exists
        const issue = dataStore.getIssueById(issueId);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }

        // Check if resolution approval already exists for this issue
        const existingApproval = dataStore.getApprovals().find(
            a => a.issueId === issueId && a.approvalType === 'Resolution' && a.status !== 'Cancelled'
        );

        if (existingApproval) {
            return res.status(400).json({
                success: false,
                error: 'Resolution approval already exists for this issue'
            });
        }

        // Validate all approver IDs exist
        const approvers = approverIds.map(id => {
            const user = dataStore.getUserById(id);
            if (!user) {
                throw new Error(`User not found: ${id}`);
            }
            return user;
        });

        // Create approval record
        const approval = {
            id: `APR-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            issueId: issueId,
            approvalType: 'Resolution',
            requestedBy: assignedBy,
            requestedByName: assignedByName,
            requestedAt: new Date().toISOString(),
            status: 'Pending',
            currentLevel: 1,
            totalLevels: 1, // Resolution approval is single-level but can have multiple approvers
            approverIds: approverIds, // Array of all potential approvers
            approvers: approvers.map(a => ({ id: a.id, name: a.name, email: a.email })),
            approvalHistory: [],
            comments: comments || 'Resolution approval required',
            requiresAtLeastOne: true, // Flag indicating at least one approval needed
            approvedBy: [] // Track who has approved
        };

        dataStore.addApproval(approval);

        // Send notifications to all assigned approvers
        approvers.forEach(approver => {
            notifyApprovalRequired(approval, issue, approver, 1);
        });

        console.log(`✅ Resolution approval assigned to ${approvers.length} approver(s) for issue ${issueId}`);

        res.status(201).json({
            success: true,
            data: approval,
            message: `Resolution approval assigned to ${approvers.length} user(s)`
        });

    } catch (error) {
        console.error('Error assigning resolution approvers:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/approvals/resolution/:issueId - Get resolution approval for an issue
router.get('/resolution/:issueId', (req, res) => {
    try {
        const { issueId } = req.params;

        const approval = dataStore.getApprovals().find(
            a => a.issueId === issueId && 
                 a.approvalType === 'Resolution' && 
                 a.status !== 'Cancelled'
        );

        if (!approval) {
            return res.json({
                success: true,
                data: null,
                message: 'No resolution approval found'
            });
        }

        res.json({
            success: true,
            data: approval
        });

    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
