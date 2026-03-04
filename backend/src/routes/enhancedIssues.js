/**
 * Enhanced Issues API Routes
 * Implements comprehensive requirements from Ryan Issues Management Technical Requirements
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const aiService = require('../services/aiService');
const workflowService = require('../services/workflowService');
const notificationService = require('../services/notificationService');
const emailService = require('../services/emailService');

// ============================================
// NOTIFICATION HELPER FUNCTIONS
// ============================================

/**
 * Get all stakeholders for an issue who should receive notifications
 */
function getIssueStakeholders(issue) {
    const stakeholderIds = new Set();
    
    // Add key stakeholders
    if (issue.reporterId) stakeholderIds.add(issue.reporterId);
    if (issue.issueOwnerId) stakeholderIds.add(issue.issueOwnerId);
    if (issue.cpId) stakeholderIds.add(issue.cpId);
    if (issue.epId) stakeholderIds.add(issue.epId);
    if (issue.emId) stakeholderIds.add(issue.emId);
    if (issue.teamMemberResponsible) stakeholderIds.add(issue.teamMemberResponsible);
    
    // Get user details for each stakeholder
    const stakeholders = [];
    stakeholderIds.forEach(id => {
        const user = dataStore.getUserById(id);
        if (user) stakeholders.push(user);
    });
    
    return stakeholders;
}

/**
 * Send in-app notification to users
 */
function notifyUsers(recipients, notification) {
    recipients.forEach(recipient => {
        if (recipient && recipient.id) {
            dataStore.addNotification({
                ...notification,
                recipientId: recipient.id,
                recipientName: recipient.name,
                recipientEmail: recipient.email
            });
        }
    });
}

/**
 * Notify stakeholders about issue state change
 */
function notifyStateChange(issue, previousState, newState, changedBy, changedByName) {
    const stakeholders = getIssueStakeholders(issue);
    
    // Don't notify the person who made the change
    const recipients = stakeholders.filter(s => s.id !== changedBy);
    
    // In-app notification
    notifyUsers(recipients, {
        type: 'stage_change',
        issueId: issue.id,
        title: `Issue ${issue.id} moved to ${newState}`,
        message: `${changedByName} moved issue "${issue.title}" from ${previousState} to ${newState}`,
        link: `/issues/${issue.id}`,
        priority: 'normal'
    });
    
    // Email notification to groups
    emailService.notifyStateChange(issue, previousState, newState, changedByName);
    
    console.log(`📬 Notified ${recipients.length} users about state change for ${issue.id}`);
}

/**
 * Notify stakeholders about urgency change
 */
function notifyUrgencyChange(issue, isUrgent, reason, changedBy, changedByName) {
    const stakeholders = getIssueStakeholders(issue);
    
    // Also notify IM and QA for urgent issues
    if (isUrgent) {
        const imUsers = dataStore.getUsersByRole('IM');
        const qaUsers = dataStore.getUsersByRole('QA');
        imUsers.forEach(u => { if (!stakeholders.find(s => s.id === u.id)) stakeholders.push(u); });
        qaUsers.forEach(u => { if (!stakeholders.find(s => s.id === u.id)) stakeholders.push(u); });
    }
    
    const recipients = stakeholders.filter(s => s.id !== changedBy);
    
    // In-app notification
    notifyUsers(recipients, {
        type: isUrgent ? 'issue_urgent' : 'urgency_removed',
        issueId: issue.id,
        title: isUrgent ? `🚨 URGENT: Issue ${issue.id}` : `Issue ${issue.id} no longer urgent`,
        message: isUrgent 
            ? `${changedByName} marked "${issue.title}" as URGENT. Reason: ${reason}`
            : `${changedByName} removed urgent status from "${issue.title}"`,
        link: `/issues/${issue.id}`,
        priority: isUrgent ? 'high' : 'normal'
    });
    
    // Email notification to groups (only for urgent)
    if (isUrgent) {
        emailService.notifyUrgent(issue, changedByName, reason);
    }
    
    console.log(`📬 Notified ${recipients.length} users about urgency change for ${issue.id}`);
}

/**
 * Notify stakeholders about issue update
 */
function notifyIssueUpdate(issue, fieldChanged, previousValue, newValue, changedBy, changedByName) {
    const stakeholders = getIssueStakeholders(issue);
    const recipients = stakeholders.filter(s => s.id !== changedBy);
    
    // In-app notification
    notifyUsers(recipients, {
        type: 'issue_update',
        issueId: issue.id,
        title: `Issue ${issue.id} updated`,
        message: `${changedByName} updated ${fieldChanged} on "${issue.title}"`,
        details: { fieldChanged, previousValue, newValue },
        link: `/issues/${issue.id}`,
        priority: 'normal'
    });
    
    // Email notification to groups
    emailService.notifyIssueUpdated(issue, { [fieldChanged]: { old: previousValue, new: newValue } }, changedByName);
    
    console.log(`📬 Notified ${recipients.length} users about update to ${issue.id}`);
}

/**
 * Notify about issue cancellation
 */
function notifyIssueCancelled(issue, reason, cancelledBy, cancelledByName) {
    const stakeholders = getIssueStakeholders(issue);
    const recipients = stakeholders.filter(s => s.id !== cancelledBy);
    
    // In-app notification
    notifyUsers(recipients, {
        type: 'issue_cancelled',
        issueId: issue.id,
        title: `Issue ${issue.id} cancelled`,
        message: `${cancelledByName} cancelled "${issue.title}". Reason: ${reason}`,
        link: `/issues/${issue.id}`,
        priority: 'normal'
    });
    
    // Email notification to groups
    emailService.notifyIssueCancelled(issue, cancelledByName, reason);
    
    console.log(`📬 Notified ${recipients.length} users about cancellation of ${issue.id}`);
}

/**
 * Notify about legal hold change
 */
function notifyLegalHoldChange(issue, isHold, reason, changedBy, changedByName) {
    const stakeholders = getIssueStakeholders(issue);
    
    // Also notify Legal team
    const legalUsers = dataStore.getUsersByRole('Legal');
    legalUsers.forEach(u => { if (!stakeholders.find(s => s.id === u.id)) stakeholders.push(u); });
    
    const recipients = stakeholders.filter(s => s.id !== changedBy);
    
    // In-app notification
    notifyUsers(recipients, {
        type: isHold ? 'legal_hold_set' : 'legal_hold_removed',
        issueId: issue.id,
        title: isHold ? `⚖️ Legal Hold: Issue ${issue.id}` : `Legal Hold Removed: Issue ${issue.id}`,
        message: isHold 
            ? `${changedByName} placed "${issue.title}" under legal hold. Reason: ${reason}`
            : `${changedByName} removed legal hold from "${issue.title}"`,
        link: `/issues/${issue.id}`,
        priority: 'high'
    });
    
    // Email notification to groups (including Legal)
    emailService.notifyLegalHold(issue, isHold, changedByName);
    
    console.log(`📬 Notified ${recipients.length} users about legal hold change for ${issue.id}`);
}

/**
 * Notify about new issue creation
 */
function notifyIssueCreated(issue) {
    // Notify IM users about new issues
    const imUsers = dataStore.getUsersByRole('IM');
    
    // In-app notification
    notifyUsers(imUsers, {
        type: 'issue_created',
        issueId: issue.id,
        title: `New Issue: ${issue.id}`,
        message: `${issue.reporterName} created a new issue: "${issue.title}"`,
        link: `/issues/${issue.id}`,
        priority: issue.riskRating === 'High' || issue.riskRating === 'Very High' ? 'high' : 'normal'
    });
    
    // Also notify issue owner if assigned
    if (issue.issueOwnerId) {
        const owner = dataStore.getUserById(issue.issueOwnerId);
        if (owner) {
            notifyUsers([owner], {
                type: 'issue_assigned',
                issueId: issue.id,
                title: `Issue Assigned: ${issue.id}`,
                message: `You have been assigned as owner of "${issue.title}"`,
                link: `/issues/${issue.id}`,
                priority: 'normal'
            });
        }
    }
    
    // Email notification to groups
    emailService.notifyIssueCreated(issue, issue.reporterName);
    
    console.log(`📬 Notified IM users about new issue ${issue.id}`);
}

// GET /api/issues - Get all issues with filters (REQ 89)
router.get('/', (req, res) => {
    try {
        const filters = {
            status: req.query.status,
            riskRating: req.query.riskRating,
            division: req.query.division,
            practiceArea: req.query.practiceArea,
            clientId: req.query.clientId,
            isUrgent: req.query.isUrgent === 'true' ? true : req.query.isUrgent === 'false' ? false : undefined,
            isLegalHold: req.query.isLegalHold === 'true' ? true : req.query.isLegalHold === 'false' ? false : undefined,
            assigneeId: req.query.assigneeId,
            reporterId: req.query.reporterId,
            searchQuery: req.query.search,
            tags: req.query.tags ? req.query.tags.split(',') : undefined,
            rootCauseCategory: req.query.rootCauseCategory,
            dateFrom: req.query.dateFrom,
            dateTo: req.query.dateTo
        };
        
        let issues = dataStore.getIssuesByFilter(filters);
        
        // Apply user role visibility (REQ 30)
        const { userId, userRole } = req.query;
        if (userRole === 'Reporter') {
            issues = issues.filter(i => i.reporterId === userId);
        }
        
        // Sort by created date (newest first) unless specified
        const sortBy = req.query.sortBy || 'createdAt';
        const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
        issues.sort((a, b) => {
            if (a[sortBy] < b[sortBy]) return -sortOrder;
            if (a[sortBy] > b[sortBy]) return sortOrder;
            return 0;
        });
        
        // Pagination
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const startIndex = (page - 1) * limit;
        const endIndex = page * limit;
        
        const paginatedIssues = issues.slice(startIndex, endIndex);
        
        res.json({
            success: true,
            data: paginatedIssues,
            pagination: {
                total: issues.length,
                page,
                limit,
                totalPages: Math.ceil(issues.length / limit)
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/issues/:id - Get single issue with full details
router.get('/:id', async (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.id);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Check user permissions (REQ 30, 101-102)
        const { userId, userRole } = req.query;
        const permissions = dataStore.getRolePermissions()[userRole] || {};
        
        // Get related data
        const workflowHistory = dataStore.getWorkflowHistory(issue.id);
        const rca = dataStore.getRCAByIssueId(issue.id);
        const sustainabilityTest = dataStore.getSustainabilityTestByIssue(issue.id);
        const approvals = dataStore.getApprovalsByIssueId(issue.id);
        const tasks = dataStore.getTasksByIssue(issue.id);
        const comments = dataStore.getCommentsByIssue(issue.id);
        const attachments = dataStore.getAttachmentsByIssue(issue.id);
        const auditLog = dataStore.getAuditLog(issue.id);
        
        // Filter ACP data based on permissions (REQ 38)
        const filteredAttachments = permissions.canViewACP 
            ? attachments 
            : attachments.filter(a => !a.isACP);
        
        // Get available actions and expected path
        const availableActions = workflowService.getAvailableActions(issue);
        const expectedPath = workflowService.getExpectedWorkflowPath(issue);
        
        // Find similar issues
        const allIssues = dataStore.getIssues();
        const similarIssues = await aiService.findSimilarIssues(issue, allIssues);
        
        // Get related issues (REQ 45)
        const relatedIssues = issue.relatedIssues.map(id => {
            const related = dataStore.getIssueById(id);
            return related ? { id: related.id, title: related.title, status: related.status } : null;
        }).filter(Boolean);
        
        res.json({
            success: true,
            data: {
                ...issue,
                workflowHistory,
                rca,
                sustainabilityTest,
                approvals,
                tasks,
                comments: comments.length,
                attachments: filteredAttachments,
                auditLog,
                availableActions,
                expectedPath,
                similarIssues,
                relatedIssues,
                permissions
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues - Create new issue
router.post('/', async (req, res) => {
    try {
        const issueData = req.body;
        
        // Validate required fields
        if (!issueData.title || !issueData.description || !issueData.issueType) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: title, description, issueType' 
            });
        }
        
        // Run AI triage
        const triageResult = await aiService.triageIssue(issueData);
        
        // Handle NIS issues (REQ 127-131)
        if (issueData.isNIS) {
            if (!issueData.nisClientName) {
                return res.status(400).json({
                    success: false,
                    error: 'NIS issues require nisClientName'
                });
            }
        }
        
        // Enrich with AI suggestions
        const enrichedIssue = {
            ...issueData,
            riskRating: issueData.riskRating || triageResult.suggestedRiskRating,
            aiSuggestedCategory: triageResult.suggestedCategory,
            aiSuggestedPriority: triageResult.suggestedRiskRating,
            requiresRCA: triageResult.requiresRCA,
            requiresSustainabilityTesting: triageResult.requiresSustainabilityTesting
        };
        
        // Create issue
        const newIssue = dataStore.createIssue(enrichedIssue);
        
        // Send in-app notification to IM and issue owner
        notifyIssueCreated(newIssue);
        
        // If marked urgent, send urgent notification (REQ 71)
        if (newIssue.isUrgent) {
            notifyUrgencyChange(newIssue, true, newIssue.urgentReason || 'Marked urgent at creation', 
                newIssue.reporterId, newIssue.reporterName);
        }
        
        res.status(201).json({
            success: true,
            data: newIssue,
            aiTriage: triageResult
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/issues/:id - Update issue
router.put('/:id', (req, res) => {
    try {
        const { userId, userName, ...updates } = req.body;
        
        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: userId'
            });
        }
        
        // Get the issue before update to track changes
        const issueBefore = dataStore.getIssueById(req.params.id);
        if (!issueBefore) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const previousStatus = issueBefore.status;
        const previousStage = issueBefore.currentStage;
        
        const updatedIssue = dataStore.updateIssue(req.params.id, updates, userId, userName);
        
        if (!updatedIssue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Send notifications for significant changes
        if (updates.status && updates.status !== previousStatus) {
            notifyStateChange(updatedIssue, previousStatus, updates.status, userId, userName);
        } else if (updates.currentStage && updates.currentStage !== previousStage) {
            notifyStateChange(updatedIssue, previousStage, updates.currentStage, userId, userName);
        } else {
            // Notify about other field changes
            const significantFields = ['riskRating', 'issueOwnerId', 'practiceArea', 'financialExposure'];
            const changedSignificantFields = Object.keys(updates).filter(f => significantFields.includes(f));
            if (changedSignificantFields.length > 0) {
                changedSignificantFields.forEach(field => {
                    notifyIssueUpdate(updatedIssue, field, issueBefore[field], updates[field], userId, userName);
                });
            }
        }
        
        res.json({
            success: true,
            data: updatedIssue
        });
    } catch (error) {
        if (error.message.includes('locked fields')) {
            return res.status(403).json({ success: false, error: error.message });
        }
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/urgent - Mark issue as urgent (REQ 32-34)
router.post('/:id/urgent', (req, res) => {
    try {
        const { isUrgent, userId, userName, reason } = req.body;
        
        if (isUrgent === undefined || !userId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: isUrgent, userId'
            });
        }
        
        if (isUrgent && !reason) {
            return res.status(400).json({
                success: false,
                error: 'Reason is required when marking issue as urgent'
            });
        }
        
        const issue = dataStore.markIssueUrgent(req.params.id, isUrgent, userId, userName, reason);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Send in-app notification to stakeholders
        notifyUrgencyChange(issue, isUrgent, reason, userId, userName);
        
        res.json({
            success: true,
            data: issue,
            message: isUrgent ? 'Issue marked as urgent' : 'Urgent status removed'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/cancel - Cancel issue (REQ 49)
router.post('/:id/cancel', (req, res) => {
    try {
        const { userId, userName, reason, linkedIssueId } = req.body;
        
        if (!userId || !reason) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: userId, reason'
            });
        }
        
        const issue = dataStore.cancelIssue(req.params.id, userId, userName, reason, linkedIssueId);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Send in-app notification to stakeholders
        notifyIssueCancelled(issue, reason, userId, userName);
        
        res.json({
            success: true,
            data: issue,
            message: 'Issue cancelled successfully'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/legal-hold - Set/remove legal hold (REQ 98)
router.post('/:id/legal-hold', (req, res) => {
    try {
        const { isHold, userId, userName, reason } = req.body;
        
        if (isHold === undefined || !userId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: isHold, userId'
            });
        }
        
        if (isHold && !reason) {
            return res.status(400).json({
                success: false,
                error: 'Reason is required when setting legal hold'
            });
        }
        
        const issue = dataStore.setLegalHold(req.params.id, isHold, userId, userName, reason);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Send in-app notification to stakeholders
        notifyLegalHoldChange(issue, isHold, reason, userId, userName);
        
        res.json({
            success: true,
            data: issue,
            message: isHold ? 'Legal hold set' : 'Legal hold removed'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/link - Link to related issue (REQ 45)
router.post('/:id/link', (req, res) => {
    try {
        const { relatedIssueId } = req.body;
        
        if (!relatedIssueId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: relatedIssueId'
            });
        }
        
        const result = dataStore.linkIssues(req.params.id, relatedIssueId);
        
        if (!result) {
            return res.status(404).json({ success: false, error: 'One or both issues not found' });
        }
        
        res.json({
            success: true,
            data: result,
            message: 'Issues linked successfully'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/risk-rating - Accept/decline risk rating (REQ 35)
router.post('/:id/risk-rating', (req, res) => {
    try {
        const { decision, userId, userName, comments, newRiskRating } = req.body;
        
        if (!decision || !['accept', 'decline'].includes(decision) || !userId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: decision (accept/decline), userId'
            });
        }
        
        const issue = dataStore.getIssueById(req.params.id);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const updates = {
            riskRatingApproved: decision === 'accept',
            riskRatingApprovedBy: userId,
            riskRatingApprovedByName: userName,
            riskRatingApprovedAt: new Date().toISOString(),
            riskRatingComments: comments
        };
        
        if (decision === 'decline' && newRiskRating) {
            updates.riskRating = newRiskRating;
        }
        
        const updatedIssue = dataStore.updateIssue(req.params.id, updates, userId, userName);
        
        // Send notification (REQ 75)
        if (decision === 'decline') {
            const issueOwner = dataStore.getUserById(issue.issueOwnerId);
            const imUsers = dataStore.getUsersByRole('IM');
            // notificationService.notifyApprovalRejected would be called here
        }
        
        res.json({
            success: true,
            data: updatedIssue,
            message: decision === 'accept' ? 'Risk rating approved' : 'Risk rating declined'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/issues/:id/financial - Update financial tracking (REQ 57, 116)
router.put('/:id/financial', (req, res) => {
    try {
        const { 
            currentAmount, 
            finalAmount, 
            mitigationType,
            limitationOfLiability,
            engagementFinancials, // Array of { engagementId, currentAmount, finalAmount, status }
            accrualStatus,
            userId,
            userName
        } = req.body;
        
        const issue = dataStore.getIssueById(req.params.id);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const updates = {};
        if (currentAmount !== undefined) updates.currentAmount = currentAmount;
        if (finalAmount !== undefined) updates.finalAmount = finalAmount;
        if (mitigationType !== undefined) updates.mitigationType = mitigationType;
        if (limitationOfLiability !== undefined) updates.limitationOfLiability = limitationOfLiability;
        if (accrualStatus !== undefined) updates.accrualStatus = accrualStatus;
        
        // Handle engagement-level financial tracking (REQ 57)
        if (engagementFinancials && Array.isArray(engagementFinancials)) {
            updates.engagementFinancials = engagementFinancials;
            // Calculate total from engagement financials
            const totalCurrent = engagementFinancials.reduce((sum, e) => sum + (e.currentAmount || 0), 0);
            const totalFinal = engagementFinancials.reduce((sum, e) => sum + (e.finalAmount || 0), 0);
            updates.currentAmount = totalCurrent;
            if (engagementFinancials.every(e => e.finalAmount !== null)) {
                updates.finalAmount = totalFinal;
            }
        }
        
        const updatedIssue = dataStore.updateIssue(req.params.id, updates, userId, userName);
        
        res.json({
            success: true,
            data: updatedIssue
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/rca - Submit RCA (REQ 41)
router.post('/:id/rca', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.id);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const {
            primaryRootCause, // { categoryId, categoryName, subcategory }
            secondaryRootCause, // Optional, up to 2 root causes
            contributingFactors,
            findings,
            correctiveActions,
            preventiveMeasures,
            policyReferences,
            standardLanguage,
            completedBy,
            completedByName
        } = req.body;
        
        // Validate root cause (REQ 41)
        if (!primaryRootCause || !primaryRootCause.categoryId) {
            return res.status(400).json({
                success: false,
                error: 'Primary root cause is required'
            });
        }
        
        // Check existing RCA
        const existingRCA = dataStore.getRCAByIssueId(req.params.id);
        
        let rca;
        if (existingRCA) {
            rca = dataStore.updateRCA(req.params.id, {
                primaryRootCause,
                secondaryRootCause,
                contributingFactors,
                findings,
                correctiveActions,
                preventiveMeasures,
                policyReferences,
                standardLanguage
            });
        } else {
            rca = dataStore.createRCA({
                issueId: req.params.id,
                primaryRootCause,
                secondaryRootCause,
                contributingFactors,
                findings,
                correctiveActions,
                preventiveMeasures,
                policyReferences,
                standardLanguage,
                createdBy: completedBy
            });
        }
        
        // Update issue RCA status
        dataStore.updateIssue(req.params.id, { 
            rcaCompleted: true,
            rootCauses: [primaryRootCause, secondaryRootCause].filter(Boolean)
        }, completedBy, completedByName);
        
        res.status(201).json({
            success: true,
            data: rca
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/rca/unrelated-finding - Add unrelated finding (REQ 133)
router.post('/:id/rca/unrelated-finding', (req, res) => {
    try {
        const { finding, impactedEngagements, notifyUsers, addedBy, addedByName } = req.body;
        
        if (!finding) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: finding'
            });
        }
        
        const rca = dataStore.addUnrelatedFinding(req.params.id, {
            finding,
            impactedEngagements: impactedEngagements || [],
            addedBy,
            addedByName
        });
        
        if (!rca) {
            return res.status(404).json({ success: false, error: 'RCA not found for this issue' });
        }
        
        // Notify appropriate team members (REQ 133)
        // notificationService would handle this
        
        res.status(201).json({
            success: true,
            data: rca
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/sustainability - Create/update sustainability test (REQ 52, 77, 143)
router.post('/:id/sustainability', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.id);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const {
            testPlan,
            scripts,
            scheduledDate,
            createdBy,
            createdByName
        } = req.body;
        
        const existingTest = dataStore.getSustainabilityTestByIssue(req.params.id);
        
        let test;
        if (existingTest) {
            test = dataStore.updateSustainabilityTest(req.params.id, {
                testPlan,
                scripts,
                scheduledDate
            });
        } else {
            test = dataStore.createSustainabilityTest({
                issueId: req.params.id,
                testPlan,
                scripts,
                scheduledDate,
                createdBy
            });
            
            // Notify QA (REQ 77)
            const qaUsers = dataStore.getUsersByRole('QA');
            notificationService.notifySustainabilityRequired(issue, qaUsers);
        }
        
        res.status(201).json({
            success: true,
            data: test
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/issues/:id/sustainability/results - Submit sustainability test results
router.put('/:id/sustainability/results', (req, res) => {
    try {
        const { results, feedback, status, completedBy, completedByName } = req.body;
        
        const test = dataStore.updateSustainabilityTest(req.params.id, {
            results,
            feedback,
            status,
            completedAt: status === 'Completed' ? new Date().toISOString() : null,
            completedBy: status === 'Completed' ? completedBy : null,
            completedByName: status === 'Completed' ? completedByName : null
        });
        
        if (!test) {
            return res.status(404).json({ success: false, error: 'Sustainability test not found' });
        }
        
        // Update issue status
        if (status === 'Completed') {
            dataStore.updateIssue(req.params.id, {
                sustainabilityTestingCompleted: true
            }, completedBy, completedByName);
        }
        
        res.json({
            success: true,
            data: test
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/add-engagement - Add additional engagement (REQ 47)
router.post('/:id/add-engagement', (req, res) => {
    try {
        const { engagementId, engagementName, userId, userName } = req.body;
        
        if (!engagementId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: engagementId'
            });
        }
        
        const issue = dataStore.getIssueById(req.params.id);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Add engagement
        const engagements = issue.engagements || [];
        if (!engagements.find(e => e.engagementId === engagementId)) {
            engagements.push({ engagementId, engagementName });
        }
        
        // Add financial tracking for new engagement
        const engagementFinancials = issue.engagementFinancials || [];
        if (!engagementFinancials.find(e => e.engagementId === engagementId)) {
            engagementFinancials.push({
                engagementId,
                currentAmount: 0,
                finalAmount: null,
                status: 'Open'
            });
        }
        
        const updatedIssue = dataStore.updateIssue(req.params.id, {
            engagements,
            engagementFinancials
        }, userId, userName);
        
        res.json({
            success: true,
            data: updatedIssue
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/bulk-upload - Bulk upload issues (REQ 58)
router.post('/bulk-upload', async (req, res) => {
    try {
        const { issues: issueDataArray, uploadedBy, uploadedByName } = req.body;
        
        if (!Array.isArray(issueDataArray) || issueDataArray.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Invalid or empty issues array'
            });
        }
        
        const results = [];
        
        for (const issueData of issueDataArray) {
            try {
                // Validate minimum required fields
                if (!issueData.title || !issueData.description || !issueData.issueType) {
                    results.push({
                        success: false,
                        title: issueData.title,
                        error: 'Missing required fields'
                    });
                    continue;
                }
                
                // Run AI triage
                const triageResult = await aiService.triageIssue(issueData);
                
                const enrichedIssue = {
                    ...issueData,
                    riskRating: issueData.riskRating || triageResult.suggestedRiskRating,
                    aiSuggestedCategory: triageResult.suggestedCategory,
                    requiresRCA: triageResult.requiresRCA,
                    reporterId: uploadedBy,
                    reporterName: uploadedByName
                };
                
                const newIssue = dataStore.createIssue(enrichedIssue);
                
                results.push({
                    success: true,
                    issueId: newIssue.id,
                    title: newIssue.title
                });
            } catch (error) {
                results.push({
                    success: false,
                    title: issueData.title,
                    error: error.message
                });
            }
        }
        
        res.status(201).json({
            success: true,
            data: {
                total: issueDataArray.length,
                created: results.filter(r => r.success).length,
                failed: results.filter(r => !r.success).length,
                results
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/issues/by-root-cause/:categoryId - Get issues by root cause (REQ 50)
router.get('/by-root-cause/:categoryId', (req, res) => {
    try {
        const { subcategory } = req.query;
        const issues = dataStore.getIssuesByRootCause(req.params.categoryId, subcategory);
        
        res.json({
            success: true,
            data: issues,
            count: issues.length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
