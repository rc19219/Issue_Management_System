/**
 * Issues API Routes
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const aiService = require('../services/aiService');
const workflowService = require('../services/workflowService');
const emailService = require('../services/emailService');

// GET /api/issues - Get all issues with optional filters
router.get('/', (req, res) => {
    try {
        let issues = dataStore.getIssues();
        
        // Role-based access control
        const userId = req.headers['x-user-id'];
        const userRole = req.headers['x-user-role'];
        
        // If not System Admin or IM, filter to only assigned issues
        const adminRoles = ['System Admin', 'IM', 'QA Admin', 'Leadership'];
        if (userId && !adminRoles.includes(userRole)) {
            issues = issues.filter(issue => {
                return (
                    issue.issueOwnerId === userId ||
                    issue.reporterId === userId ||
                    issue.cpId === userId ||
                    issue.epId === userId ||
                    issue.emId === userId ||
                    issue.imId === userId ||
                    issue.qaId === userId ||
                    issue.legalId === userId ||
                    issue.arId === userId
                );
            });
        }
        
        // Apply filters
        const { status, riskRating, division, clientId } = req.query;
        
        if (status) {
            issues = issues.filter(i => i.status === status);
        }
        if (riskRating) {
            issues = issues.filter(i => i.riskRating === riskRating);
        }
        if (division) {
            issues = issues.filter(i => i.reportingDivision === division);
        }
        if (clientId) {
            issues = issues.filter(i => i.clientId === clientId);
        }
        
        // Sort by created date (newest first)
        issues.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        res.json({
            success: true,
            data: issues,
            count: issues.length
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
        
        // Get related data
        const workflowHistory = dataStore.getWorkflowHistory(issue.id);
        const rca = dataStore.getRCAByIssueId(issue.id);
        const approvals = dataStore.getApprovalsByIssueId(issue.id);
        const availableActions = workflowService.getAvailableActions(issue);
        const expectedPath = workflowService.getExpectedWorkflowPath(issue);
        
        // Find similar issues
        const allIssues = dataStore.getIssues();
        const similarIssues = await aiService.findSimilarIssues(issue, allIssues);
        
        res.json({
            success: true,
            data: {
                ...issue,
                workflowHistory,
                rca,
                approvals,
                availableActions,
                expectedPath,
                similarIssues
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
        
        // Send email notification for new issue
        try {
            await emailService.notifyIssueCreated(newIssue, newIssue.reporterName || 'System');
            console.log(`[Issues Route] Email sent for new issue: ${newIssue.issueId}`);
        } catch (emailError) {
            console.error(`[Issues Route] Failed to send email for new issue: ${emailError.message}`);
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
router.put('/:id', async (req, res) => {
    try {
        const updates = req.body;
        const issueBefore = dataStore.getIssueById(req.params.id);
        
        if (!issueBefore) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const updatedIssue = dataStore.updateIssue(req.params.id, updates);
        
        // Send email notifications for important changes
        try {
            const changedByName = updates.updatedByName || 'System';
            
            // Check for status change
            if (updates.status && updates.status !== issueBefore.status) {
                await emailService.notifyStateChange(updatedIssue, issueBefore.status, updates.status, changedByName);
                console.log(`[Issues Route] Email sent for status change: ${issueBefore.status} -> ${updates.status}`);
            }
            
            // Check for stage change
            if (updates.currentStage && updates.currentStage !== issueBefore.currentStage) {
                await emailService.notifyStageChange(updatedIssue, issueBefore.currentStage, updates.currentStage, changedByName);
                console.log(`[Issues Route] Email sent for stage change: ${issueBefore.currentStage} -> ${updates.currentStage}`);
            }
            
            // Check if marked as urgent
            if (updates.isUrgent && !issueBefore.isUrgent) {
                await emailService.notifyUrgent(updatedIssue, changedByName, updates.urgentReason || 'Marked as urgent');
                console.log(`[Issues Route] Email sent for urgent flag`);
            }
            
            // Check for legal hold
            if (updates.legalHold !== undefined && updates.legalHold !== issueBefore.legalHold) {
                await emailService.notifyLegalHold(updatedIssue, updates.legalHold, changedByName);
                console.log(`[Issues Route] Email sent for legal hold change`);
            }
        } catch (emailError) {
            console.error(`[Issues Route] Failed to send notification email: ${emailError.message}`);
        }
        
        res.json({
            success: true,
            data: updatedIssue
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/issues/:id/rca - Submit RCA for an issue
router.post('/:id/rca', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.id);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const rcaData = {
            issueId: req.params.id,
            rootCause: req.body.rootCause,
            contributingFactors: req.body.contributingFactors || [],
            correctiveActions: req.body.correctiveActions,
            preventiveMeasures: req.body.preventiveMeasures,
            completedBy: req.body.completedBy
        };
        
        const rca = dataStore.createRCA(rcaData);
        
        res.status(201).json({
            success: true,
            data: rca
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
