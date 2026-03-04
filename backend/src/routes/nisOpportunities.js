/**
 * NIS (Non-Integrated Subs) & Opportunities Workflow Routes
 * Implements REQ 127-133
 * 
 * NIS - Companies acquired through merger/acquisition not yet in Salesforce
 * Opportunities - Potential business opportunities tracked similarly to NIS
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const notificationService = require('../services/notificationService');

// ============================================
// NIS WORKFLOW (REQ 127-132)
// ============================================

/**
 * POST /api/nis/create
 * Create NIS issue (REQ 127-131)
 */
router.post('/create', (req, res) => {
    try {
        const {
            title,
            description,
            issueType,
            reportingDivision,
            practiceArea,
            riskRating,
            
            // NIS-specific fields (REQ 127, 130)
            nisClientName,
            nisEngagementName,
            nisClientInfo, // Manual entry since not in Salesforce
            nisEngagementInfo,
            
            // Team members - can be added later (REQ 128-129)
            president,
            practiceLeader,
            vicePracticeLeader,
            clientPrincipal,
            engagementPrincipal,
            engagementManager,
            
            // Process step overrides (REQ 129-130)
            skipRiskRatingApproval,
            skipRCA,
            skipRemediationTasks,
            skipSustainabilityTesting,
            skipNotifications,
            skipClosure,
            
            reporterId,
            reporterName,
            financialExposure
        } = req.body;
        
        if (!title || !reporterId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: title, reporterId'
            });
        }
        
        // Create NIS issue
        const issueData = {
            title,
            description,
            issueType: issueType || 'service_delivery',
            reportingDivision: reportingDivision || 'Property Tax',
            practiceArea: practiceArea || 'Property Tax',
            riskRating: riskRating || 'Low',
            financialExposure: financialExposure || 0,
            
            // NIS specific
            isNIS: true,
            nisClientName,
            nisEngagementName,
            nisClientInfo: nisClientInfo || {},
            nisEngagementInfo: nisEngagementInfo || {},
            
            // Team members (can be null initially - REQ 128)
            president,
            practiceLeader,
            vicePracticeLeader,
            cpId: clientPrincipal,
            epId: engagementPrincipal,
            emId: engagementManager,
            
            // Process step configuration (REQ 129-130)
            nisConfig: {
                skipRiskRatingApproval: skipRiskRatingApproval || false,
                skipRCA: skipRCA || false,
                skipRemediationTasks: skipRemediationTasks || false,
                skipSustainabilityTesting: skipSustainabilityTesting || false,
                skipNotifications: skipNotifications || false,
                skipClosure: skipClosure || false
            },
            
            // Reporter info
            reporterId,
            reporterName,
            
            // Not integrated with Salesforce
            isEngagementBased: false,
            clientId: null,
            engagements: []
        };
        
        const newIssue = dataStore.createIssue(issueData);
        
        // Conditional notification (REQ 131 - can be skipped)
        if (!skipNotifications) {
            // Send notifications to IM team
            const imsManagers = dataStore.getUsersByRole('Issues Manager');
            imsManagers.forEach(im => {
                dataStore.addNotification({
                    type: 'nis_issue_created',
                    issueId: newIssue.id,
                    recipientId: im.id,
                    recipientName: im.name,
                    recipientEmail: im.email,
                    title: `New NIS Issue Created: ${title}`,
                    message: `A new Non-Integrated Sub (NIS) issue has been created. Client: ${nisClientName}`,
                    link: `/issues/${newIssue.id}`,
                    priority: 'normal'
                });
            });
        }
        
        res.json({
            success: true,
            data: newIssue,
            message: 'NIS issue created successfully'
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * PUT /api/nis/:issueId/assign-team-members
 * Assign team members after issue creation (REQ 128-129, 131-132)
 */
router.put('/:issueId/assign-team-members', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.issueId);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        if (!issue.isNIS) {
            return res.status(400).json({ 
                success: false, 
                error: 'This endpoint is only for NIS issues'
            });
        }
        
        const {
            president,
            practiceLeader,
            vicePracticeLeader,
            clientPrincipal,
            engagementPrincipal,
            engagementManager,
            teamMemberResponsible,
            userId,
            userName,
            resendNotifications = false
        } = req.body;
        
        // Track which roles are being newly assigned
        const newlyAssigned = [];
        
        const updates = {};
        if (president && !issue.president) {
            updates.president = president;
            newlyAssigned.push({ role: 'President', userId: president });
        }
        if (practiceLeader && !issue.practiceLeader) {
            updates.practiceLeader = practiceLeader;
            newlyAssigned.push({ role: 'Practice Leader', userId: practiceLeader });
        }
        if (vicePracticeLeader && !issue.vicePracticeLeader) {
            updates.vicePracticeLeader = vicePracticeLeader;
            newlyAssigned.push({ role: 'Vice Practice Leader', userId: vicePracticeLeader });
        }
        if (clientPrincipal && !issue.cpId) {
            updates.cpId = clientPrincipal;
            newlyAssigned.push({ role: 'Client Principal', userId: clientPrincipal });
        }
        if (engagementPrincipal && !issue.epId) {
            updates.epId = engagementPrincipal;
            newlyAssigned.push({ role: 'Engagement Principal', userId: engagementPrincipal });
        }
        if (engagementManager && !issue.emId) {
            updates.emId = engagementManager;
            newlyAssigned.push({ role: 'Engagement Manager', userId: engagementManager });
        }
        if (teamMemberResponsible) {
            updates.teamMemberResponsible = teamMemberResponsible;
            newlyAssigned.push({ role: 'Team Member Responsible', userId: teamMemberResponsible });
        }
        
        const updatedIssue = dataStore.updateIssue(
            req.params.issueId, 
            updates, 
            userId, 
            userName
        );
        
        // Send dynamic notifications (REQ 131-132)
        if (newlyAssigned.length > 0 || resendNotifications) {
            newlyAssigned.forEach(assignment => {
                const user = dataStore.getUserById(assignment.userId);
                if (user) {
                    dataStore.addNotification({
                        type: 'nis_role_assigned',
                        issueId: issue.id,
                        recipientId: user.id,
                        recipientName: user.name,
                        recipientEmail: user.email,
                        title: `NIS Issue Assignment: ${assignment.role}`,
                        message: `You have been assigned as ${assignment.role} for NIS issue ${issue.id}: ${issue.title}`,
                        link: `/issues/${issue.id}`,
                        priority: 'normal'
                    });
                }
            });
        }
        
        res.json({
            success: true,
            data: updatedIssue,
            assignmentsAdded: newlyAssigned.length,
            message: `Team members assigned successfully. ${newlyAssigned.length} new assignments.`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * PUT /api/nis/:issueId/update-client-info
 * Update manually entered client/engagement info (REQ 130-131)
 */
router.put('/:issueId/update-client-info', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.issueId);
        
        if (!issue || !issue.isNIS) {
            return res.status(404).json({ 
                success: false, 
                error: 'NIS issue not found'
            });
        }
        
        const {
            nisClientName,
            nisEngagementName,
            nisClientInfo,
            nisEngagementInfo,
            userId,
            userName
        } = req.body;
        
        const updates = {};
        if (nisClientName) updates.nisClientName = nisClientName;
        if (nisEngagementName) updates.nisEngagementName = nisEngagementName;
        if (nisClientInfo) updates.nisClientInfo = { ...issue.nisClientInfo, ...nisClientInfo };
        if (nisEngagementInfo) updates.nisEngagementInfo = { ...issue.nisEngagementInfo, ...nisEngagementInfo };
        
        const updatedIssue = dataStore.updateIssue(
            req.params.issueId,
            updates,
            userId,
            userName
        );
        
        res.json({
            success: true,
            data: updatedIssue,
            message: 'NIS client/engagement info updated successfully'
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/nis - Get all NIS issues
 */
router.get('/', (req, res) => {
    try {
        const allIssues = dataStore.getIssues();
        const nisIssues = allIssues.filter(i => i.isNIS === true);
        
        res.json({
            success: true,
            data: nisIssues,
            count: nisIssues.length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// OPPORTUNITIES WORKFLOW (REQ 132-133)
// ============================================

/**
 * POST /api/opportunities/create
 * Create Opportunity (similar to NIS - REQ 132)
 */
router.post('/opportunities/create', (req, res) => {
    try {
        const {
            title,
            description,
            opportunityType, // 'New Business', 'Upsell', 'Cross-sell', 'Expansion'
            reportingDivision,
            practiceArea,
            estimatedRevenue,
            probability, // 'High', 'Medium', 'Low'
            
            // Similar to NIS - manual entry
            opportunityClientName,
            opportunityClientInfo,
            opportunityScope,
            
            // Team members (can be added later)
            accountOwner,
            opportunityOwner,
            practiceLeader,
            
            // Process configuration (like NIS)
            skipNotifications,
            
            reporterId,
            reporterName
        } = req.body;
        
        if (!title || !reporterId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: title, reporterId'
            });
        }
        
        // Create Opportunity issue
        const issueData = {
            title,
            description,
            issueType: 'opportunity',
            reportingDivision: reportingDivision || 'Property Tax',
            practiceArea: practiceArea || 'Property Tax',
            riskRating: 'N/A', // Opportunities don't have risk ratings
            financialExposure: 0,
            
            // Opportunity specific
            isOpportunity: true,
            opportunityType,
            opportunityClientName,
            opportunityClientInfo: opportunityClientInfo || {},
            opportunityScope: opportunityScope || '',
            estimatedRevenue: estimatedRevenue || 0,
            probability: probability || 'Medium',
            
            // Team members
            accountOwner,
            issueOwnerId: opportunityOwner,
            practiceLeader,
            
            // Configuration
            opportunityConfig: {
                skipNotifications: skipNotifications || false
            },
            
            // Reporter info
            reporterId,
            reporterName,
            
            // Not engagement-based
            isEngagementBased: false,
            clientId: null,
            engagements: []
        };
        
        const newOpportunity = dataStore.createIssue(issueData);
        
        // Conditional notification
        if (!skipNotifications) {
            const imsManagers = dataStore.getUsersByRole('Issues Manager');
            imsManagers.forEach(im => {
                dataStore.addNotification({
                    type: 'opportunity_created',
                    issueId: newOpportunity.id,
                    recipientId: im.id,
                    recipientName: im.name,
                    recipientEmail: im.email,
                    title: `New Opportunity Created: ${title}`,
                    message: `A new ${opportunityType} opportunity has been created. Client: ${opportunityClientName}`,
                    link: `/issues/${newOpportunity.id}`,
                    priority: 'normal'
                });
            });
        }
        
        res.json({
            success: true,
            data: newOpportunity,
            message: 'Opportunity created successfully'
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/opportunities - Get all opportunities
 */
router.get('/opportunities', (req, res) => {
    try {
        const allIssues = dataStore.getIssues();
        const opportunities = allIssues.filter(i => i.isOpportunity === true || i.issueType === 'opportunity');
        
        // Calculate pipeline value
        const pipelineValue = opportunities.reduce((sum, opp) => sum + (opp.estimatedRevenue || 0), 0);
        
        res.json({
            success: true,
            data: opportunities,
            count: opportunities.length,
            pipelineValue,
            byProbability: {
                high: opportunities.filter(o => o.probability === 'High').length,
                medium: opportunities.filter(o => o.probability === 'Medium').length,
                low: opportunities.filter(o => o.probability === 'Low').length
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * PUT /api/opportunities/:issueId/update-stage
 * Update opportunity pipeline stage
 */
router.put('/opportunities/:issueId/update-stage', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.issueId);
        
        if (!issue || !issue.isOpportunity) {
            return res.status(404).json({ 
                success: false, 
                error: 'Opportunity not found'
            });
        }
        
        const { stage, probability, estimatedRevenue, userId, userName } = req.body;
        
        const updates = {};
        if (stage) updates.opportunityStage = stage;
        if (probability) updates.probability = probability;
        if (estimatedRevenue !== undefined) updates.estimatedRevenue = estimatedRevenue;
        
        const updatedOpportunity = dataStore.updateIssue(
            req.params.issueId,
            updates,
            userId,
            userName
        );
        
        res.json({
            success: true,
            data: updatedOpportunity,
            message: 'Opportunity updated successfully'
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
