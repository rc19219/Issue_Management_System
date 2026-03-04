/**
 * Bulk Operations API Routes
 * Implements REQ 54, 55, 59, 60
 * 
 * Features:
 * - Bulk upload issues via spreadsheet (REQ 59)
 * - Bulk approve requests (REQ 60)
 * - Bulk review for PT/TCS issues (REQ 54, 55)
 * - Bulk notifications (bypass individual when criteria met)
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const dataStore = require('../models/enhancedDataStore');
const notificationService = require('../services/notificationService');

// Configure multer for file upload
const upload = multer({ storage: multer.memoryStorage() });

// ============================================
// BULK UPLOAD ISSUES (REQ 59)
// ============================================

/**
 * POST /api/bulk/upload-issues
 * Upload issues via Excel spreadsheet
 */
router.post('/upload-issues', upload.single('file'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ 
                success: false, 
                error: 'No file uploaded'
            });
        }
        
        const { userId, userName, isBulkPTTCS } = req.body;
        
        // Parse Excel file
        const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);
        
        if (jsonData.length === 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'Spreadsheet is empty'
            });
        }
        
        const results = {
            success: [],
            failed: [],
            total: jsonData.length
        };
        
        // Map spreadsheet columns to issue fields
        jsonData.forEach((row, index) => {
            try {
                // Map the uploaded data to issue fields
                const issueData = {
                    title: row['Title'] || row['title'] || `Bulk Issue ${index + 1}`,
                    description: row['Description'] || row['description'] || '',
                    issueType: row['Issue Type'] || row['issueType'] || 'service_delivery',
                    reportingDivision: row['Division'] || row['division'] || 'Property Tax',
                    practiceArea: row['Practice Area'] || row['practiceArea'] || 'Property Tax',
                    riskRating: row['Risk Rating'] || row['riskRating'] || 'Low',
                    clientId: row['Client ID'] || row['clientId'] || null,
                    clientName: row['Client Name'] || row['clientName'] || '',
                    engagements: [],
                    financialExposure: parseFloat(row['Financial Exposure'] || row['financialExposure'] || 0),
                    reporterId: userId,
                    reporterName: userName,
                    reportedDate: row['Reported Date'] || new Date().toISOString(),
                    
                    // PT/TCS bulk specific (REQ 53-54)
                    isBulkPTTCS: isBulkPTTCS === 'true' || isBulkPTTCS === true,
                    bulkUploadBatch: isBulkPTTCS ? `BULK-${new Date().toISOString().split('T')[0]}` : null
                };
                
                // Parse engagements if provided
                if (row['Engagement ID'] || row['engagementId']) {
                    issueData.engagements = [{
                        engagementId: row['Engagement ID'] || row['engagementId'],
                        engagementName: row['Engagement Name'] || row['engagementName'] || ''
                    }];
                }
                
                // Create issue
                const newIssue = dataStore.createIssue(issueData);
                
                results.success.push({
                    row: index + 1,
                    issueId: newIssue.id,
                    title: newIssue.title
                });
                
            } catch (error) {
                results.failed.push({
                    row: index + 1,
                    error: error.message,
                    data: row
                });
            }
        });
        
        // If bulk PT/TCS, bypass individual notifications (REQ 54)
        if (isBulkPTTCS && results.success.length > 0) {
            // Send single consolidated notification
            const imsLeaders = dataStore.getUsersByRole('Issues Manager');
            imsLeaders.forEach(im => {
                dataStore.addNotification({
                    type: 'bulk_upload',
                    recipientId: im.id,
                    recipientName: im.name,
                    recipientEmail: im.email,
                    title: `Bulk Upload Complete: ${results.success.length} PT/TCS Issues`,
                    message: `${results.success.length} issues from bulk upload batch created successfully. ${results.failed.length} failed.`,
                    link: `/issues?bulkBatch=${issueData.bulkUploadBatch}`,
                    priority: 'normal'
                });
            });
        }
        
        res.json({
            success: true,
            data: results,
            message: `Successfully uploaded ${results.success.length} issues. ${results.failed.length} failed.`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// BULK APPROVE (REQ 60)
// ============================================

/**
 * POST /api/bulk/approve
 * Bulk approve multiple requests (risk ratings, tasks, etc.)
 */
router.post('/approve', (req, res) => {
    try {
        const { 
            approverId,
            approverName,
            type, // 'risk_rating', 'task', 'closure', 'approval'
            itemIds, // Array of IDs to approve
            comments,
            selectAll = false,
            filters = {} // Filters to apply if selectAll
        } = req.body;
        
        if (!approverId || !type) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: approverId, type'
            });
        }
        
        let idsToApprove = itemIds || [];
        
        // If select all, get all pending items for this approver
        if (selectAll) {
            if (type === 'approval') {
                const pendingApprovals = dataStore.getPendingApprovalsByApprover(approverId);
                idsToApprove = pendingApprovals.map(a => a.id);
            } else if (type === 'risk_rating') {
                const issues = dataStore.getIssues();
                idsToApprove = issues
                    .filter(i => !i.riskRatingApproved && 
                                 ['Low', 'Very Low'].includes(i.riskRating))
                    .map(i => i.id);
            } else if (type === 'task') {
                const tasks = dataStore.getTasksByAssignee(approverId);
                idsToApprove = tasks
                    .filter(t => t.status === 'Pending Approval')
                    .map(t => t.id);
            }
        }
        
        if (idsToApprove.length === 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'No items to approve'
            });
        }
        
        const results = {
            success: [],
            failed: [],
            total: idsToApprove.length
        };
        
        // Process each approval
        idsToApprove.forEach(id => {
            try {
                if (type === 'approval') {
                    // Approve approval record
                    const approval = dataStore.updateApprovalStatus(
                        id, 
                        'Approved', 
                        approverId, 
                        approverName, 
                        comments
                    );
                    if (approval) {
                        results.success.push({ id, type: 'approval' });
                    } else {
                        results.failed.push({ id, error: 'Approval not found' });
                    }
                    
                } else if (type === 'risk_rating') {
                    // Approve risk rating
                    const issue = dataStore.getIssueById(id);
                    if (issue) {
                        dataStore.updateIssue(id, {
                            riskRatingApproved: true,
                            riskRatingApprovedBy: approverId,
                            riskRatingApprovedByName: approverName,
                            riskRatingApprovedAt: new Date().toISOString(),
                            riskRatingApprovalComments: comments
                        }, approverId, approverName);
                        results.success.push({ id, type: 'risk_rating' });
                    } else {
                        results.failed.push({ id, error: 'Issue not found' });
                    }
                    
                } else if (type === 'task') {
                    // Approve task
                    const task = dataStore.completeTask(id, approverId, approverName);
                    if (task) {
                        results.success.push({ id, type: 'task' });
                    } else {
                        results.failed.push({ id, error: 'Task not found' });
                    }
                }
                
            } catch (error) {
                results.failed.push({ id, error: error.message });
            }
        });
        
        // Send consolidated notification (REQ 54 - bypass individual)
        dataStore.addNotification({
            type: 'bulk_approval_complete',
            recipientId: approverId,
            recipientName: approverName,
            recipientEmail: dataStore.getUserById(approverId)?.email,
            title: `Bulk Approval Complete`,
            message: `Successfully approved ${results.success.length} items. ${results.failed.length} failed.`,
            priority: 'normal'
        });
        
        res.json({
            success: true,
            data: results,
            message: `Bulk approval complete: ${results.success.length} approved, ${results.failed.length} failed`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// BULK UPDATE (REQ 54)
// ============================================

/**
 * POST /api/bulk/update
 * Bulk update multiple issues
 */
router.post('/update', (req, res) => {
    try {
        const { 
            issueIds, 
            updates,
            userId, 
            userName 
        } = req.body;
        
        if (!issueIds || !Array.isArray(issueIds) || issueIds.length === 0) {
            return res.status(400).json({ 
                success: false, 
                error: 'issueIds array is required'
            });
        }
        
        if (!updates || typeof updates !== 'object') {
            return res.status(400).json({ 
                success: false, 
                error: 'updates object is required'
            });
        }
        
        const results = {
            success: [],
            failed: [],
            total: issueIds.length
        };
        
        issueIds.forEach(issueId => {
            try {
                const issue = dataStore.updateIssue(issueId, updates, userId, userName);
                if (issue) {
                    results.success.push({ issueId, title: issue.title });
                } else {
                    results.failed.push({ issueId, error: 'Issue not found' });
                }
            } catch (error) {
                results.failed.push({ issueId, error: error.message });
            }
        });
        
        res.json({
            success: true,
            data: results,
            message: `Bulk update complete: ${results.success.length} updated, ${results.failed.length} failed`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// BULK PT/TCS REVIEW (REQ 54-55)
// ============================================

/**
 * GET /api/bulk/pt-tcs-batches
 * Get all PT/TCS bulk upload batches
 */
router.get('/pt-tcs-batches', (req, res) => {
    try {
        const issues = dataStore.getIssues();
        const batches = {};
        
        issues
            .filter(i => i.isBulkPTTCS && i.bulkUploadBatch)
            .forEach(issue => {
                const batchId = issue.bulkUploadBatch;
                if (!batches[batchId]) {
                    batches[batchId] = {
                        batchId,
                        issues: [],
                        count: 0,
                        totalFinancial: 0,
                        riskRatings: {},
                        statuses: {}
                    };
                }
                batches[batchId].issues.push(issue.id);
                batches[batchId].count++;
                batches[batchId].totalFinancial += issue.financialExposure || 0;
                batches[batchId].riskRatings[issue.riskRating] = 
                    (batches[batchId].riskRatings[issue.riskRating] || 0) + 1;
                batches[batchId].statuses[issue.status] = 
                    (batches[batchId].statuses[issue.status] || 0) + 1;
            });
        
        res.json({
            success: true,
            data: Object.values(batches)
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/bulk/pt-tcs-review
 * Bulk review PT/TCS batch
 */
router.post('/pt-tcs-review', (req, res) => {
    try {
        const { 
            batchId,
            action, // 'approve_risk_ratings', 'approve_tasks', 'advance_stage'
            reviewerId,
            reviewerName,
            comments
        } = req.body;
        
        if (!batchId || !action || !reviewerId) {
            return res.status(400).json({ 
                success: false, 
                error: 'Missing required fields: batchId, action, reviewerId'
            });
        }
        
        // Get all issues in batch
        const issues = dataStore.getIssues()
            .filter(i => i.bulkUploadBatch === batchId);
        
        if (issues.length === 0) {
            return res.status(404).json({ 
                success: false, 
                error: 'Batch not found or empty'
            });
        }
        
        const results = {
            success: [],
            failed: [],
            total: issues.length
        };
        
        issues.forEach(issue => {
            try {
                if (action === 'approve_risk_ratings') {
                    dataStore.updateIssue(issue.id, {
                        riskRatingApproved: true,
                        riskRatingApprovedBy: reviewerId,
                        riskRatingApprovedByName: reviewerName,
                        riskRatingApprovedAt: new Date().toISOString(),
                        riskRatingApprovalComments: comments
                    }, reviewerId, reviewerName);
                    results.success.push(issue.id);
                    
                } else if (action === 'approve_tasks') {
                    // Approve all tasks for this issue
                    const tasks = dataStore.getTasksByIssue(issue.id);
                    tasks.forEach(task => {
                        if (task.status !== 'Completed') {
                            dataStore.completeTask(task.id, reviewerId, reviewerName);
                        }
                    });
                    results.success.push(issue.id);
                    
                } else if (action === 'advance_stage') {
                    // Advance to next stage
                    dataStore.updateIssue(issue.id, {
                        currentStage: 'analyze',
                        status: 'In Analysis'
                    }, reviewerId, reviewerName);
                    results.success.push(issue.id);
                }
                
            } catch (error) {
                results.failed.push({ issueId: issue.id, error: error.message });
            }
        });
        
        // Send single consolidated notification (bypass individual - REQ 54)
        const reviewer = dataStore.getUserById(reviewerId);
        if (reviewer) {
            dataStore.addNotification({
                type: 'bulk_review_complete',
                recipientId: reviewerId,
                recipientName: reviewerName,
                recipientEmail: reviewer.email,
                title: `Bulk PT/TCS Review Complete`,
                message: `Batch ${batchId}: ${action} completed for ${results.success.length} issues`,
                link: `/issues?bulkBatch=${batchId}`,
                priority: 'normal'
            });
        }
        
        res.json({
            success: true,
            data: results,
            message: `Bulk review complete: ${results.success.length} processed, ${results.failed.length} failed`
        });
        
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
