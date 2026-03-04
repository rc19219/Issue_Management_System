/**
 * AI API Routes
 */

const express = require('express');
const router = express.Router();
const aiService = require('../services/aiService');
const dataStore = require('../models/enhancedDataStore');

// POST /api/ai/triage - Triage an issue
router.post('/triage', async (req, res) => {
    try {
        const issueData = req.body;
        
        if (!issueData.title || !issueData.description) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: title, description' 
            });
        }
        
        const triageResult = await aiService.triageIssue(issueData);
        
        res.json({
            success: true,
            data: triageResult
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/ai/summary/:issueId - Generate summary for an issue
router.get('/summary/:issueId', async (req, res) => {
    try {
        console.log(`[AI Route] Summary requested for issue: ${req.params.issueId}`);
        
        const issue = dataStore.getIssueById(req.params.issueId);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const workflowHistory = dataStore.getWorkflowHistory(issue.id) || [];
        
        // Return immediately with a quick fallback, don't wait for AI
        const daysOpen = issue.resolvedAt 
            ? Math.ceil((new Date(issue.resolvedAt) - new Date(issue.createdAt)) / (1000 * 60 * 60 * 24))
            : Math.ceil((new Date() - new Date(issue.createdAt)) / (1000 * 60 * 60 * 24));
        
        const quickSummary = {
            summary: `${issue.title}. ${issue.financialExposure > 0 ? `Financial exposure: $${issue.financialExposure.toLocaleString()}. ` : ''}Status: ${issue.status} (${daysOpen} days open). ${issue.clientName ? `Client: ${issue.clientName}.` : ''}`,
            generatedAt: new Date().toISOString(),
            aiPowered: false,
            model: 'Quick Summary',
            keyMetrics: {
                daysOpen,
                financialExposure: issue.financialExposure,
                riskRating: issue.riskRating,
                workflowSteps: workflowHistory.length
            }
        };
        
        // Send quick response immediately
        res.json({
            success: true,
            data: quickSummary
        });
        
        console.log(`[AI Route] Quick summary sent for issue: ${req.params.issueId}`);
        
        // Try AI generation in background for future use
        aiService.generateSummary(issue, workflowHistory)
            .then(aiSummary => {
                console.log(`[AI Route] AI summary generated in background for: ${req.params.issueId}`);
            })
            .catch(err => {
                console.log(`[AI Route] Background AI generation failed: ${err.message}`);
            });
        
    } catch (error) {
        console.error(`[AI Route] Summary error: ${error.message}`);
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/ai/patterns - Detect patterns across issues
router.get('/patterns', async (req, res) => {
    try {
        const issues = dataStore.getIssues();
        const patterns = await aiService.detectPatterns(issues);
        
        res.json({
            success: true,
            data: patterns
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/ai/similar/:issueId - Find similar issues
router.get('/similar/:issueId', async (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.issueId);
        
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        const allIssues = dataStore.getIssues();
        const similarIssues = await aiService.findSimilarIssues(issue, allIssues);
        
        res.json({
            success: true,
            data: similarIssues
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/ai/classify - Classify issue text
router.post('/classify', async (req, res) => {
    try {
        const { text } = req.body;
        
        if (!text) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required field: text' 
            });
        }
        
        const triageResult = await aiService.triageIssue({
            title: text.substring(0, 100),
            description: text,
            financialExposure: 0
        });
        
        res.json({
            success: true,
            data: {
                category: triageResult.suggestedCategory,
                confidence: triageResult.confidence
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
