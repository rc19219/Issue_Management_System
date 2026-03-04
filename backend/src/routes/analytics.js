/**
 * Analytics API Routes
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const workflowService = require('../services/workflowService');

// GET /api/analytics/dashboard - Get dashboard metrics
router.get('/dashboard', (req, res) => {
    try {
        const issues = dataStore.getIssues();
        const openIssues = issues.filter(i => i.currentStage !== 'resolved');
        const resolvedIssues = issues.filter(i => i.currentStage === 'resolved');
        
        // Calculate metrics
        const metrics = {
            // Summary cards
            totalIssues: issues.length,
            openIssues: openIssues.length,
            resolvedIssues: resolvedIssues.length,
            
            // Risk breakdown
            byRisk: {
                veryLow: issues.filter(i => i.riskRating === 'Very Low').length,
                low: issues.filter(i => i.riskRating === 'Low').length,
                moderate: issues.filter(i => i.riskRating === 'Moderate').length,
                high: issues.filter(i => i.riskRating === 'High').length,
                veryHigh: issues.filter(i => i.riskRating === 'Very High').length
            },
            
            // Financial exposure
            totalExposure: issues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
            openExposure: openIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
            
            // High risk open issues
            highRiskOpen: openIssues.filter(i => 
                ['High', 'Very High'].includes(i.riskRating)
            ).length,
            
            // Average days to resolve
            avgResolutionDays: resolvedIssues.length > 0
                ? Math.round(resolvedIssues.reduce((sum, i) => {
                    const days = (new Date(i.resolvedAt) - new Date(i.createdAt)) / (1000 * 60 * 60 * 24);
                    return sum + days;
                }, 0) / resolvedIssues.length)
                : 0,
                
            // By Issue Type
            byIssueType: {
                serviceDelivery: issues.filter(i => i.issueType === 'service_delivery').length,
                gss: issues.filter(i => i.issueType === 'gss').length,
                taxCom: issues.filter(i => i.issueType === 'tax_com').length
            }
        };
        
        res.json({
            success: true,
            data: metrics
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/by-division - Issues grouped by division
router.get('/by-division', (req, res) => {
    try {
        const issues = dataStore.getIssues();
        const divisions = dataStore.getDivisions();
        
        const byDivision = divisions.map(division => {
            const divisionIssues = issues.filter(i => i.reportingDivision === division);
            return {
                division,
                total: divisionIssues.length,
                open: divisionIssues.filter(i => i.currentStage !== 'resolved').length,
                exposure: divisionIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
                highRisk: divisionIssues.filter(i => ['High', 'Very High'].includes(i.riskRating)).length
            };
        }).filter(d => d.total > 0).sort((a, b) => b.total - a.total);
        
        res.json({
            success: true,
            data: byDivision
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/by-practice - Issues grouped by practice area
router.get('/by-practice', (req, res) => {
    try {
        const issues = dataStore.getIssues();
        const practices = dataStore.getPracticeAreas();
        
        const byPractice = practices.map(practice => {
            const practiceIssues = issues.filter(i => i.practiceArea === practice);
            return {
                practice,
                total: practiceIssues.length,
                open: practiceIssues.filter(i => i.currentStage !== 'resolved').length,
                exposure: practiceIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0)
            };
        }).filter(p => p.total > 0).sort((a, b) => b.total - a.total);
        
        res.json({
            success: true,
            data: byPractice
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/by-client - Issues grouped by client
router.get('/by-client', (req, res) => {
    try {
        const issues = dataStore.getIssues();
        
        // Group by client
        const clientMap = {};
        issues.forEach(issue => {
            if (issue.clientId) {
                if (!clientMap[issue.clientId]) {
                    clientMap[issue.clientId] = {
                        clientId: issue.clientId,
                        clientName: issue.clientName,
                        issues: []
                    };
                }
                clientMap[issue.clientId].issues.push(issue);
            }
        });
        
        const byClient = Object.values(clientMap).map(client => ({
            ...client,
            total: client.issues.length,
            open: client.issues.filter(i => i.currentStage !== 'resolved').length,
            exposure: client.issues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
            issues: undefined // Remove full issues array
        })).sort((a, b) => b.total - a.total);
        
        res.json({
            success: true,
            data: byClient
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/workflow - Workflow analytics
router.get('/workflow', (req, res) => {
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

// GET /api/analytics/trends - Issue trends over time
router.get('/trends', (req, res) => {
    try {
        const issues = dataStore.getIssues();
        
        // Group by week
        const weeklyTrends = {};
        issues.forEach(issue => {
            const date = new Date(issue.createdAt);
            const weekStart = new Date(date);
            weekStart.setDate(date.getDate() - date.getDay());
            const weekKey = weekStart.toISOString().split('T')[0];
            
            if (!weeklyTrends[weekKey]) {
                weeklyTrends[weekKey] = {
                    week: weekKey,
                    created: 0,
                    resolved: 0,
                    exposure: 0
                };
            }
            weeklyTrends[weekKey].created++;
            weeklyTrends[weekKey].exposure += issue.financialExposure || 0;
            
            if (issue.resolvedAt) {
                const resolvedWeek = new Date(issue.resolvedAt);
                resolvedWeek.setDate(resolvedWeek.getDate() - resolvedWeek.getDay());
                const resolvedKey = resolvedWeek.toISOString().split('T')[0];
                if (!weeklyTrends[resolvedKey]) {
                    weeklyTrends[resolvedKey] = { week: resolvedKey, created: 0, resolved: 0, exposure: 0 };
                }
                weeklyTrends[resolvedKey].resolved++;
            }
        });
        
        const trends = Object.values(weeklyTrends).sort((a, b) => a.week.localeCompare(b.week));
        
        res.json({
            success: true,
            data: trends
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
