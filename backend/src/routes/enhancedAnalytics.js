/**
 * Enhanced Analytics API Routes
 * Implements requirements: REQ 60-64, 106, 115
 * 
 * Features:
 * - Robust dashboards and custom reporting (REQ 60)
 * - Customized views by user (REQ 61)
 * - Heat maps with drill-down (REQ 62)
 * - Custom fields reporting (REQ 63)
 * - Counts by team member, manager, etc. (REQ 64)
 * - Standardized leadership dashboards (REQ 106)
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');

// GET /api/analytics/dashboard - Get dashboard metrics (REQ 60, 106)
router.get('/dashboard', (req, res) => {
    try {
        const { userId, userRole, division, practice, clientId } = req.query;
        
        let issues = dataStore.getIssues();
        
        // Apply role-based filtering (REQ 61)
        if (userRole === 'Reporter' && userId) {
            issues = issues.filter(i => i.reporterId === userId);
        } else if (division) {
            issues = issues.filter(i => i.reportingDivision === division);
        } else if (practice) {
            issues = issues.filter(i => i.practiceArea === practice);
        } else if (clientId) {
            issues = issues.filter(i => i.clientId === clientId);
        }
        
        const openIssues = issues.filter(i => i.currentStage !== 'resolved' && !i.isCancelled);
        const resolvedIssues = issues.filter(i => i.currentStage === 'resolved');
        const cancelledIssues = issues.filter(i => i.isCancelled);
        const urgentIssues = issues.filter(i => i.isUrgent && i.currentStage !== 'resolved');
        const legalHoldIssues = issues.filter(i => i.isLegalHold);
        
        // Calculate metrics (REQ 106)
        const metrics = {
            // Summary cards
            totalIssues: issues.length,
            openIssues: openIssues.length,
            resolvedIssues: resolvedIssues.length,
            cancelledIssues: cancelledIssues.length,
            urgentIssues: urgentIssues.length,
            legalHoldIssues: legalHoldIssues.length,
            
            // Risk breakdown
            byRiskRating: {
                veryLow: issues.filter(i => i.riskRating === 'Very Low').length,
                low: issues.filter(i => i.riskRating === 'Low').length,
                moderate: issues.filter(i => i.riskRating === 'Moderate').length,
                high: issues.filter(i => i.riskRating === 'High').length,
                veryHigh: issues.filter(i => i.riskRating === 'Very High').length
            },
            
            // Stage breakdown
            byStage: {
                submitted: issues.filter(i => i.currentStage === 'submitted').length,
                intake: issues.filter(i => i.currentStage === 'intake').length,
                investigation: issues.filter(i => i.currentStage === 'investigation').length,
                analysis: issues.filter(i => i.currentStage === 'analysis' || i.currentStage === 'rca').length,
                remediate: issues.filter(i => i.currentStage === 'remediate').length,
                sustain: issues.filter(i => i.currentStage === 'sustain').length,
                closure: issues.filter(i => i.currentStage === 'closure').length,
                resolved: resolvedIssues.length
            },
            
            // Status breakdown
            byStatus: {
                submitted: issues.filter(i => i.status === 'Submitted').length,
                triage: issues.filter(i => i.status === 'Triage').length,
                investigation: issues.filter(i => i.status === 'Investigation').length,
                qaReview: issues.filter(i => i.status === 'QA Review').length,
                rca: issues.filter(i => i.status === 'RCA').length,
                legalReview: issues.filter(i => i.status === 'Legal Review').length,
                remediation: issues.filter(i => i.status === 'Remediation').length,
                sustainabilityTesting: issues.filter(i => i.status === 'Sustainability Testing').length,
                pendingClosure: issues.filter(i => i.status === 'Pending Closure').length,
                resolved: issues.filter(i => i.status === 'Resolved').length
            },
            
            // Financial exposure
            totalExposure: issues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
            openExposure: openIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
            currentAmount: issues.reduce((sum, i) => sum + (i.currentAmount || i.financialExposure || 0), 0),
            finalAmount: resolvedIssues.reduce((sum, i) => sum + (i.finalAmount || 0), 0),
            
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
                taxCom: issues.filter(i => i.issueType === 'tax_com').length,
                opportunity: issues.filter(i => i.issueType === 'opportunity').length
            },
            
            // Task summary
            taskMetrics: {
                totalTasks: 0,
                completedTasks: 0,
                overdueTasks: dataStore.getOverdueTasks().length,
                dueSoon: dataStore.getTasksDueSoon(7).length
            },
            
            // Urgency
            urgencyBreakdown: {
                urgent: urgentIssues.length,
                normal: openIssues.filter(i => !i.isUrgent).length
            }
        };
        
        // Calculate task metrics
        const allTasks = [];
        issues.forEach(i => allTasks.push(...dataStore.getTasksByIssue(i.id)));
        metrics.taskMetrics.totalTasks = allTasks.length;
        metrics.taskMetrics.completedTasks = allTasks.filter(t => t.status === 'Completed').length;
        
        res.json({
            success: true,
            data: metrics
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/heat-map - Get heat map data (REQ 62)
router.get('/heat-map', (req, res) => {
    try {
        const { groupBy } = req.query;
        
        const validGroupings = ['division', 'practice', 'client', 'owner', 'cp', 'ep', 'em', 'region', 'office'];
        
        if (!groupBy || !validGroupings.includes(groupBy)) {
            return res.status(400).json({
                success: false,
                error: `Invalid groupBy. Must be one of: ${validGroupings.join(', ')}`
            });
        }
        
        const heatMapData = dataStore.getHeatMapData(groupBy);
        
        res.json({
            success: true,
            data: heatMapData,
            groupBy,
            count: heatMapData.length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/by-team-member - Counts by team member (REQ 64)
router.get('/by-team-member', (req, res) => {
    try {
        const { role } = req.query;
        
        const counts = dataStore.getCountsByRole();
        let data = Object.values(counts);
        
        if (role) {
            data = data.filter(d => d.role === role);
        }
        
        // Sort by total issues descending
        data.sort((a, b) => b.totalIssues - a.totalIssues);
        
        res.json({
            success: true,
            data,
            count: data.length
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
            const openIssues = divisionIssues.filter(i => i.currentStage !== 'resolved' && !i.isCancelled);
            
            return {
                division,
                total: divisionIssues.length,
                open: openIssues.length,
                resolved: divisionIssues.filter(i => i.currentStage === 'resolved').length,
                exposure: divisionIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
                highRisk: divisionIssues.filter(i => ['High', 'Very High'].includes(i.riskRating)).length,
                urgent: divisionIssues.filter(i => i.isUrgent).length,
                byRisk: {
                    veryLow: divisionIssues.filter(i => i.riskRating === 'Very Low').length,
                    low: divisionIssues.filter(i => i.riskRating === 'Low').length,
                    moderate: divisionIssues.filter(i => i.riskRating === 'Moderate').length,
                    high: divisionIssues.filter(i => i.riskRating === 'High').length,
                    veryHigh: divisionIssues.filter(i => i.riskRating === 'Very High').length
                }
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
                open: practiceIssues.filter(i => i.currentStage !== 'resolved' && !i.isCancelled).length,
                resolved: practiceIssues.filter(i => i.currentStage === 'resolved').length,
                exposure: practiceIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
                avgExposure: practiceIssues.length > 0 
                    ? Math.round(practiceIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0) / practiceIssues.length)
                    : 0,
                byRisk: {
                    veryLow: practiceIssues.filter(i => i.riskRating === 'Very Low').length,
                    low: practiceIssues.filter(i => i.riskRating === 'Low').length,
                    moderate: practiceIssues.filter(i => i.riskRating === 'Moderate').length,
                    high: practiceIssues.filter(i => i.riskRating === 'High').length,
                    veryHigh: practiceIssues.filter(i => i.riskRating === 'Very High').length
                }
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
            clientId: client.clientId,
            clientName: client.clientName,
            total: client.issues.length,
            open: client.issues.filter(i => i.currentStage !== 'resolved' && !i.isCancelled).length,
            resolved: client.issues.filter(i => i.currentStage === 'resolved').length,
            exposure: client.issues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
            highRisk: client.issues.filter(i => ['High', 'Very High'].includes(i.riskRating)).length
        })).sort((a, b) => b.total - a.total);
        
        res.json({
            success: true,
            data: byClient
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/by-root-cause - Issues grouped by root cause (REQ 50)
router.get('/by-root-cause', (req, res) => {
    try {
        const issues = dataStore.getIssues();
        const categories = dataStore.getRootCauseCategories();
        
        const byRootCause = categories.map(category => {
            const matchingIssues = issues.filter(i => 
                i.rootCauses && i.rootCauses.some(rc => rc.categoryId === category.id)
            );
            
            const subcategoryBreakdown = category.subcategories.map(sub => ({
                subcategory: sub,
                count: matchingIssues.filter(i => 
                    i.rootCauses.some(rc => rc.subcategory === sub)
                ).length
            })).filter(s => s.count > 0);
            
            return {
                categoryId: category.id,
                categoryName: category.name,
                total: matchingIssues.length,
                exposure: matchingIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
                subcategories: subcategoryBreakdown
            };
        }).filter(r => r.total > 0).sort((a, b) => b.total - a.total);
        
        res.json({
            success: true,
            data: byRootCause
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/trends - Issue trends over time
router.get('/trends', (req, res) => {
    try {
        const { period } = req.query; // daily, weekly, monthly
        const issues = dataStore.getIssues();
        
        const trends = {};
        
        issues.forEach(issue => {
            const date = new Date(issue.createdAt);
            let key;
            
            switch (period) {
                case 'daily':
                    key = date.toISOString().split('T')[0];
                    break;
                case 'monthly':
                    key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                    break;
                case 'weekly':
                default:
                    const weekStart = new Date(date);
                    weekStart.setDate(date.getDate() - date.getDay());
                    key = weekStart.toISOString().split('T')[0];
            }
            
            if (!trends[key]) {
                trends[key] = {
                    period: key,
                    created: 0,
                    resolved: 0,
                    exposure: 0,
                    byRisk: { veryLow: 0, low: 0, moderate: 0, high: 0, veryHigh: 0 }
                };
            }
            
            trends[key].created++;
            trends[key].exposure += issue.financialExposure || 0;
            
            const riskKey = issue.riskRating?.toLowerCase().replace(' ', '') || 'unknown';
            if (trends[key].byRisk[riskKey] !== undefined) {
                trends[key].byRisk[riskKey]++;
            }
            
            // Track resolved issues
            if (issue.resolvedAt) {
                const resolvedDate = new Date(issue.resolvedAt);
                let resolvedKey;
                
                switch (period) {
                    case 'daily':
                        resolvedKey = resolvedDate.toISOString().split('T')[0];
                        break;
                    case 'monthly':
                        resolvedKey = `${resolvedDate.getFullYear()}-${String(resolvedDate.getMonth() + 1).padStart(2, '0')}`;
                        break;
                    case 'weekly':
                    default:
                        const resolvedWeekStart = new Date(resolvedDate);
                        resolvedWeekStart.setDate(resolvedDate.getDate() - resolvedDate.getDay());
                        resolvedKey = resolvedWeekStart.toISOString().split('T')[0];
                }
                
                if (!trends[resolvedKey]) {
                    trends[resolvedKey] = {
                        period: resolvedKey,
                        created: 0,
                        resolved: 0,
                        exposure: 0,
                        byRisk: { veryLow: 0, low: 0, moderate: 0, high: 0, veryHigh: 0 }
                    };
                }
                trends[resolvedKey].resolved++;
            }
        });
        
        const sortedTrends = Object.values(trends).sort((a, b) => 
            new Date(a.period) - new Date(b.period)
        );
        
        res.json({
            success: true,
            data: sortedTrends,
            period: period || 'weekly'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/financial-summary - Financial impact summary (REQ 116)
router.get('/financial-summary', (req, res) => {
    try {
        const issues = dataStore.getIssues();
        const mitigationTypes = dataStore.getMitigationTypes();
        
        const byMitigation = mitigationTypes.map(type => ({
            type,
            count: issues.filter(i => i.mitigationType === type).length,
            amount: issues.filter(i => i.mitigationType === type)
                .reduce((sum, i) => sum + (i.finalAmount || i.currentAmount || 0), 0)
        })).filter(m => m.count > 0);
        
        const summary = {
            totalExposure: issues.reduce((sum, i) => sum + (i.financialExposure || 0), 0),
            totalCurrentAmount: issues.reduce((sum, i) => sum + (i.currentAmount || 0), 0),
            totalFinalAmount: issues.filter(i => i.finalAmount).reduce((sum, i) => sum + i.finalAmount, 0),
            openExposure: issues.filter(i => i.currentStage !== 'resolved')
                .reduce((sum, i) => sum + (i.currentAmount || i.financialExposure || 0), 0),
            byMitigation,
            avgExposure: issues.length > 0 
                ? Math.round(issues.reduce((sum, i) => sum + (i.financialExposure || 0), 0) / issues.length)
                : 0,
            highExposureIssues: issues.filter(i => (i.financialExposure || 0) > 100000).length
        };
        
        res.json({
            success: true,
            data: summary
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/task-summary - Task analytics
router.get('/task-summary', (req, res) => {
    try {
        const overdueTasks = dataStore.getOverdueTasks();
        const dueSoon7 = dataStore.getTasksDueSoon(7);
        const dueSoon15 = dataStore.getTasksDueSoon(15);
        const dueSoon30 = dataStore.getTasksDueSoon(30);
        
        // Get all tasks
        const issues = dataStore.getIssues();
        const allTasks = [];
        issues.forEach(i => allTasks.push(...dataStore.getTasksByIssue(i.id)));
        
        const summary = {
            total: allTasks.length,
            byStatus: {
                notStarted: allTasks.filter(t => t.status === 'Not Started').length,
                inProgress: allTasks.filter(t => t.status === 'In Progress').length,
                completed: allTasks.filter(t => t.status === 'Completed').length,
                blocked: allTasks.filter(t => t.status === 'Blocked').length
            },
            overdue: overdueTasks.length,
            dueSoon: {
                within7Days: dueSoon7.length,
                within15Days: dueSoon15.length,
                within30Days: dueSoon30.length
            },
            byType: {},
            byAssignee: {}
        };
        
        // Group by type
        allTasks.forEach(task => {
            if (!summary.byType[task.taskType]) {
                summary.byType[task.taskType] = { total: 0, completed: 0, overdue: 0 };
            }
            summary.byType[task.taskType].total++;
            if (task.status === 'Completed') summary.byType[task.taskType].completed++;
            if (overdueTasks.some(t => t.id === task.id)) summary.byType[task.taskType].overdue++;
        });
        
        // Group by assignee
        allTasks.forEach(task => {
            if (task.assigneeName) {
                if (!summary.byAssignee[task.assigneeName]) {
                    summary.byAssignee[task.assigneeName] = { total: 0, completed: 0, overdue: 0 };
                }
                summary.byAssignee[task.assigneeName].total++;
                if (task.status === 'Completed') summary.byAssignee[task.assigneeName].completed++;
                if (overdueTasks.some(t => t.id === task.id)) summary.byAssignee[task.assigneeName].overdue++;
            }
        });
        
        res.json({
            success: true,
            data: summary
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/analytics/export - Export analytics data (REQ 60)
router.get('/export', (req, res) => {
    try {
        const { format, reportType } = req.query;
        
        let data;
        switch (reportType) {
            case 'issues':
                data = dataStore.getIssues();
                break;
            case 'tasks':
                const issues = dataStore.getIssues();
                data = [];
                issues.forEach(i => data.push(...dataStore.getTasksByIssue(i.id)));
                break;
            case 'financial':
                data = dataStore.getIssues().map(i => ({
                    issueId: i.id,
                    title: i.title,
                    client: i.clientName,
                    financialExposure: i.financialExposure,
                    currentAmount: i.currentAmount,
                    finalAmount: i.finalAmount,
                    mitigationType: i.mitigationType,
                    status: i.status
                }));
                break;
            default:
                data = dataStore.getIssues();
        }
        
        if (format === 'csv') {
            // Convert to CSV (simplified - would use proper CSV library in production)
            if (data.length > 0) {
                const headers = Object.keys(data[0]).join(',');
                const rows = data.map(row => 
                    Object.values(row).map(v => 
                        typeof v === 'object' ? JSON.stringify(v) : v
                    ).join(',')
                );
                const csv = [headers, ...rows].join('\n');
                
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', `attachment; filename=${reportType}_export.csv`);
                return res.send(csv);
            }
        }
        
        res.json({
            success: true,
            data,
            count: data.length,
            exportedAt: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
