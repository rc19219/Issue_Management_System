const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// ============================================
// FILE-BASED DATA STORE
// Ryan Issues Management System
// Mimics database with JSON file persistence
// ============================================

const DATA_FILE = path.join(__dirname, 'dataStore.json');

// ============================================
// STATIC LOOKUP DATA (Not persisted)
// ============================================

const clients = [
    { id: 'CL001', name: 'Acme Corporation', industry: 'Manufacturing', location: 'Dallas, TX' },
    { id: 'CL002', name: 'TechStart Inc', industry: 'Technology', location: 'Austin, TX' },
    { id: 'CL003', name: 'Global Retail Partners', industry: 'Retail', location: 'Chicago, IL' },
    { id: 'CL004', name: 'Energy Solutions LLC', industry: 'Energy', location: 'Houston, TX' },
    { id: 'CL005', name: 'Healthcare Systems Inc', industry: 'Healthcare', location: 'Atlanta, GA' },
];

const engagements = [
    { id: 'ENG001', clientId: 'CL001', name: 'Property Tax Assessment 2025', practiceArea: 'Property Tax' },
    { id: 'ENG002', clientId: 'CL001', name: 'Income Tax Compliance', practiceArea: 'Income Tax' },
    { id: 'ENG003', clientId: 'CL002', name: 'R&D Tax Credit Study', practiceArea: 'Tax Credits' },
    { id: 'ENG004', clientId: 'CL003', name: 'Sales Tax Recovery', practiceArea: 'Sales Tax' },
    { id: 'ENG005', clientId: 'CL004', name: 'Energy Tax Incentives', practiceArea: 'Tax Credits' },
];

const users = [
    { id: 'USR001', name: 'John Smith', email: 'john.smith@ryan.com', role: 'Reporter', roles: ['Reporter'] },
    { id: 'USR002', name: 'Sarah Johnson', email: 'sarah.johnson@ryan.com', role: 'Issue Owner', roles: ['Issue Owner', 'EM'] },
    { id: 'USR003', name: 'Mike Davis', email: 'mike.davis@ryan.com', role: 'IM', roles: ['Issues Manager'] },
    { id: 'USR004', name: 'Emily Chen', email: 'emily.chen@ryan.com', role: 'QA', roles: ['QA'] },
    { id: 'USR005', name: 'Robert Wilson', email: 'robert.wilson@ryan.com', role: 'Legal', roles: ['Legal'] },
    { id: 'USR006', name: 'Lisa Anderson', email: 'lisa.anderson@ryan.com', role: 'AR', roles: ['AR'] },
    { id: 'USR007', name: 'David Brown', email: 'david.brown@ryan.com', role: 'Leadership', roles: ['Leadership', 'VPL'] },
    { id: 'USR008', name: 'Jennifer Martinez', email: 'jennifer.martinez@ryan.com', role: 'Reporter', roles: ['Reporter', 'EM'] },
];

const divisions = ['Property Tax', 'Income Tax', 'Sales Tax', 'Tax Credits', 'TCS', 'Transfer Pricing'];
const practiceAreas = ['Property Tax', 'Income Tax', 'Sales Tax', 'Tax Credits & Incentives', 'Transfer Pricing', 'TCS'];
const riskRatings = ['Very Low', 'Low', 'Moderate', 'High', 'Very High'];
const issueTypes = [
    { id: 'service_delivery', name: 'Service Delivery', requiresEngagement: true },
    { id: 'gss', name: 'Global Shared Services', requiresEngagement: false },
    { id: 'opportunity', name: 'Opportunity', requiresEngagement: false },
];

const rootCauseCategories = [
    { id: 'RC001', name: 'Process Failure', subcategories: ['Procedure Not Followed', 'Missing Process Step'] },
    { id: 'RC002', name: 'Human Error', subcategories: ['Data Entry Error', 'Calculation Error', 'Oversight'] },
    { id: 'RC003', name: 'System Issue', subcategories: ['System Outage', 'Integration Failure', 'Bug/Defect'] },
    { id: 'RC004', name: 'External Factor', subcategories: ['Client Data Issue', 'Regulatory Change'] },
];

// ============================================
// DATA PERSISTENCE FUNCTIONS
// ============================================

function loadData() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const rawData = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(rawData);
        }
    } catch (error) {
        console.error('Error loading data file:', error.message);
    }
    // Return default data if file doesn't exist or is corrupted
    return {
        issues: [],
        attachments: [],
        comments: [],
        tasks: [],
        rcaRecords: [],
        sustainabilityTests: [],
        approvals: [],
        workflowHistory: [],
        auditLog: [],
        notifications: [],
        nextIssueNumber: 1
    };
}

function saveData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('Error saving data file:', error.message);
        return false;
    }
}

// Load data on startup
let data = loadData();

// Helper to save and return result
function saveAndReturn(result) {
    saveData(data);
    return result;
}

// Generate new issue ID
function generateIssueId() {
    const year = new Date().getFullYear();
    const num = data.nextIssueNumber.toString().padStart(5, '0');
    data.nextIssueNumber++;
    saveData(data);
    return `ISS-${year}-${num}`;
}

// ============================================
// EXPORTED DATA STORE MODULE
// ============================================

module.exports = {
    // Static lookups
    getClients: () => clients,
    getClient: (id) => clients.find(c => c.id === id),
    getEngagements: () => engagements,
    getEngagement: (id) => engagements.find(e => e.id === id),
    getEngagementsByClient: (clientId) => engagements.filter(e => e.clientId === clientId),
    getUsers: () => users,
    getUserById: (id) => users.find(u => u.id === id),
    getUsersByRole: (role) => users.filter(u => u.roles.includes(role) || u.role === role),
    getDivisions: () => divisions,
    getPracticeAreas: () => practiceAreas,
    getRiskRatings: () => riskRatings,
    getIssueTypes: () => issueTypes,
    getRootCauseCategories: () => rootCauseCategories,

    // ============================================
    // ISSUES CRUD
    // ============================================
    
    getIssues: (filters = {}) => {
        let result = [...data.issues];
        if (filters.status) result = result.filter(i => i.status === filters.status);
        if (filters.riskRating) result = result.filter(i => i.riskRating === filters.riskRating);
        if (filters.division) result = result.filter(i => i.reportingDivision === filters.division);
        if (filters.clientId) result = result.filter(i => i.clientId === filters.clientId);
        if (filters.isUrgent !== undefined) result = result.filter(i => i.isUrgent === filters.isUrgent);
        if (filters.isCancelled !== undefined) result = result.filter(i => i.isCancelled === filters.isCancelled);
        return result;
    },
    
    getIssueById: (id) => data.issues.find(i => i.id === id),
    
    createIssue: (issueData) => {
        const now = new Date().toISOString();
        const newIssue = {
            id: generateIssueId(),
            ...issueData,
            status: 'Submitted',
            currentStage: 'submitted',
            isUrgent: false,
            urgentMarkedBy: null,
            urgentMarkedAt: null,
            urgentReason: null,
            urgentHistory: [],
            isCancelled: false,
            cancelledBy: null,
            cancelledAt: null,
            cancellationReason: null,
            isLegalHold: false,
            legalHoldSetBy: null,
            legalHoldSetAt: null,
            legalHoldReason: null,
            isACP: false,
            isAWP: false,
            requiresRCA: true,
            rcaCompleted: false,
            requiresSustainabilityTesting: false,
            sustainabilityTestingCompleted: false,
            rootCauses: [],
            relatedIssues: [],
            tags: issueData.tags || [],
            createdAt: now,
            updatedAt: now,
            resolvedAt: null
        };
        data.issues.push(newIssue);
        
        // Add audit log
        data.auditLog.push({
            id: uuidv4(),
            issueId: newIssue.id,
            action: 'CREATE',
            entityType: 'Issue',
            performedBy: issueData.reporterId,
            performedByName: issueData.reporterName,
            timestamp: now,
            details: 'Issue created'
        });
        
        return saveAndReturn(newIssue);
    },
    
    updateIssue: (id, updates, userId, userName) => {
        const index = data.issues.findIndex(i => i.id === id);
        if (index === -1) return null;
        
        const oldIssue = { ...data.issues[index] };
        data.issues[index] = {
            ...data.issues[index],
            ...updates,
            updatedAt: new Date().toISOString()
        };
        
        // Audit log for changes
        Object.keys(updates).forEach(field => {
            if (oldIssue[field] !== updates[field]) {
                data.auditLog.push({
                    id: uuidv4(),
                    issueId: id,
                    action: 'UPDATE',
                    fieldChanged: field,
                    previousValue: oldIssue[field],
                    newValue: updates[field],
                    performedBy: userId,
                    performedByName: userName,
                    timestamp: new Date().toISOString()
                });
            }
        });
        
        return saveAndReturn(data.issues[index]);
    },
    
    deleteIssue: (id) => {
        const index = data.issues.findIndex(i => i.id === id);
        if (index === -1) return false;
        data.issues.splice(index, 1);
        return saveAndReturn(true);
    },
    
    // Mark urgent (REQ 32-34)
    markIssueUrgent: (id, isUrgent, userId, userName, reason) => {
        const index = data.issues.findIndex(i => i.id === id);
        if (index === -1) return null;
        
        const now = new Date().toISOString();
        data.issues[index].isUrgent = isUrgent;
        data.issues[index].urgentMarkedBy = isUrgent ? userId : null;
        data.issues[index].urgentMarkedAt = isUrgent ? now : null;
        data.issues[index].urgentReason = isUrgent ? reason : null;
        if (!data.issues[index].urgentHistory) data.issues[index].urgentHistory = [];
        data.issues[index].urgentHistory.push({
            isUrgent,
            markedBy: userId,
            markedByName: userName,
            reason,
            timestamp: now
        });
        data.issues[index].updatedAt = now;
        
        return saveAndReturn(data.issues[index]);
    },
    
    // Cancel issue (REQ 49)
    cancelIssue: (id, userId, userName, reason, linkedIssueId = null) => {
        const index = data.issues.findIndex(i => i.id === id);
        if (index === -1) return null;
        
        const now = new Date().toISOString();
        data.issues[index].isCancelled = true;
        data.issues[index].cancelledBy = userId;
        data.issues[index].cancelledAt = now;
        data.issues[index].cancellationReason = reason;
        data.issues[index].linkedIssueId = linkedIssueId;
        data.issues[index].status = 'Cancelled';
        data.issues[index].currentStage = 'cancelled';
        data.issues[index].updatedAt = now;
        
        return saveAndReturn(data.issues[index]);
    },
    
    // Legal hold (REQ 98)
    setLegalHold: (id, isHold, userId, userName, reason) => {
        const index = data.issues.findIndex(i => i.id === id);
        if (index === -1) return null;
        
        const now = new Date().toISOString();
        data.issues[index].isLegalHold = isHold;
        data.issues[index].legalHoldSetBy = isHold ? userId : null;
        data.issues[index].legalHoldSetAt = isHold ? now : null;
        data.issues[index].legalHoldReason = isHold ? reason : null;
        data.issues[index].updatedAt = now;
        
        return saveAndReturn(data.issues[index]);
    },
    
    // Link issues
    linkIssues: (issueId, relatedIssueId) => {
        const issue = data.issues.find(i => i.id === issueId);
        const related = data.issues.find(i => i.id === relatedIssueId);
        if (!issue || !related) return null;
        
        if (!issue.relatedIssues) issue.relatedIssues = [];
        if (!issue.relatedIssues.includes(relatedIssueId)) {
            issue.relatedIssues.push(relatedIssueId);
        }
        if (!related.relatedIssues) related.relatedIssues = [];
        if (!related.relatedIssues.includes(issueId)) {
            related.relatedIssues.push(issueId);
        }
        
        return saveAndReturn(issue);
    },

    // ============================================
    // COMMENTS
    // ============================================
    
    getCommentsByIssue: (issueId) => data.comments.filter(c => c.issueId === issueId),
    
    addComment: (commentData) => {
        const now = new Date().toISOString();
        const newComment = {
            id: uuidv4(),
            ...commentData,
            createdAt: now,
            updatedAt: null,
            isEdited: false,
            isDeleted: false
        };
        data.comments.push(newComment);
        return saveAndReturn(newComment);
    },
    
    updateComment: (id, content) => {
        const index = data.comments.findIndex(c => c.id === id);
        if (index === -1) return null;
        data.comments[index].content = content;
        data.comments[index].updatedAt = new Date().toISOString();
        data.comments[index].isEdited = true;
        return saveAndReturn(data.comments[index]);
    },
    
    deleteComment: (id) => {
        const index = data.comments.findIndex(c => c.id === id);
        if (index === -1) return false;
        data.comments[index].isDeleted = true;
        return saveAndReturn(true);
    },

    // ============================================
    // TASKS
    // ============================================
    
    getTasksByIssue: (issueId) => data.tasks.filter(t => t.issueId === issueId),
    getTask: (id) => data.tasks.find(t => t.id === id),
    getTaskById: (id) => data.tasks.find(t => t.id === id),
    getTasksByAssignee: (assigneeId) => data.tasks.filter(t => t.assigneeId === assigneeId),
    getOverdueTasks: () => {
        const now = new Date();
        return data.tasks.filter(t => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < now);
    },
    getTasksDueSoon: (days = 7) => {
        const now = new Date();
        const soonDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
        return data.tasks.filter(t => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) <= soonDate && new Date(t.dueDate) >= now);
    },
    getTaskTypes: () => [
        { name: 'Investigation', defaultDuration: 14, description: 'Initial investigation of the issue' },
        { name: 'RCA', defaultDuration: 7, description: 'Root cause analysis' },
        { name: 'Remediation', defaultDuration: 30, description: 'Fix the issue' },
        { name: 'QA Review', defaultDuration: 7, description: 'Quality assurance review' },
        { name: 'Approval', defaultDuration: 3, description: 'Management approval' },
        { name: 'Documentation', defaultDuration: 5, description: 'Document findings and resolution' }
    ],
    
    createTask: (taskData) => {
        const now = new Date().toISOString();
        const newTask = {
            id: uuidv4(),
            ...taskData,
            status: 'Open',
            completedAt: null,
            completedBy: null,
            dateExtensions: [],
            createdAt: now,
            updatedAt: now
        };
        data.tasks.push(newTask);
        return saveAndReturn(newTask);
    },
    
    updateTask: (id, updates) => {
        const index = data.tasks.findIndex(t => t.id === id);
        if (index === -1) return null;
        data.tasks[index] = {
            ...data.tasks[index],
            ...updates,
            updatedAt: new Date().toISOString()
        };
        return saveAndReturn(data.tasks[index]);
    },
    
    completeTask: (id, userId, userName) => {
        const index = data.tasks.findIndex(t => t.id === id);
        if (index === -1) return null;
        data.tasks[index].status = 'Completed';
        data.tasks[index].completedAt = new Date().toISOString();
        data.tasks[index].completedBy = userId;
        data.tasks[index].completedByName = userName;
        return saveAndReturn(data.tasks[index]);
    },
    
    reopenTask: (id, reason, userId) => {
        const index = data.tasks.findIndex(t => t.id === id);
        if (index === -1) return null;
        data.tasks[index].status = 'Open';
        data.tasks[index].completedAt = null;
        data.tasks[index].completedBy = null;
        data.tasks[index].reopenReason = reason;
        data.tasks[index].reopenedBy = userId;
        data.tasks[index].reopenedAt = new Date().toISOString();
        return saveAndReturn(data.tasks[index]);
    },
    
    deleteTask: (id) => {
        const index = data.tasks.findIndex(t => t.id === id);
        if (index === -1) return false;
        data.tasks.splice(index, 1);
        return saveAndReturn(true);
    },

    // ============================================
    // ATTACHMENTS
    // ============================================
    
    getAttachmentsByIssue: (issueId) => data.attachments.filter(a => a.issueId === issueId),
    
    addAttachment: (attachmentData) => {
        const newAttachment = {
            id: uuidv4(),
            ...attachmentData,
            uploadedAt: new Date().toISOString()
        };
        data.attachments.push(newAttachment);
        return saveAndReturn(newAttachment);
    },
    
    deleteAttachment: (id) => {
        const index = data.attachments.findIndex(a => a.id === id);
        if (index === -1) return false;
        data.attachments.splice(index, 1);
        return saveAndReturn(true);
    },

    // ============================================
    // APPROVALS
    // ============================================
    
    getApprovalsByIssue: (issueId) => data.approvals.filter(a => a.issueId === issueId),
    getApprovalsByIssueId: (issueId) => data.approvals.filter(a => a.issueId === issueId), // Alias
    getApproval: (id) => data.approvals.find(a => a.id === id),
    getApprovalById: (id) => data.approvals.find(a => a.id === id), // Alias
    getPendingApprovals: (userId) => data.approvals.filter(a => 
        a.status === 'Pending' && a.currentApproverId === userId
    ),
    getPendingApprovalsByApprover: (approverId) => data.approvals.filter(a => 
        a.status === 'Pending' && 
        a.approvalChain && 
        a.approvalChain.some(level => level.approverId === approverId && level.status === 'Pending')
    ),
    
    createApproval: (approvalData) => {
        const now = new Date().toISOString();
        const newApproval = {
            id: uuidv4(),
            ...approvalData,
            status: 'Pending',
            createdAt: now,
            updatedAt: now,
            approvalHistory: []
        };
        data.approvals.push(newApproval);
        return saveAndReturn(newApproval);
    },
    
    // Process approval level decision (for multi-level approvals)
    processApprovalLevel: (approvalId, level, decision, comments, approverId) => {
        const index = data.approvals.findIndex(a => a.id === approvalId);
        if (index === -1) return null;
        
        const approval = data.approvals[index];
        const now = new Date().toISOString();
        
        // Find the level in the approval chain
        const levelIndex = approval.approvalChain.findIndex(l => l.level === level);
        if (levelIndex === -1) return null;
        
        // Update the level
        approval.approvalChain[levelIndex].status = decision;
        approval.approvalChain[levelIndex].decision = decision;
        approval.approvalChain[levelIndex].comments = comments;
        approval.approvalChain[levelIndex].decidedAt = now;
        
        // Add to approval history
        if (!approval.approvalHistory) approval.approvalHistory = [];
        approval.approvalHistory.push({
            level,
            action: decision,
            approverId,
            comments,
            timestamp: now
        });
        
        // Check if this is a rejection
        if (decision === 'Rejected') {
            approval.status = 'Rejected';
            approval.rejectedAt = now;
            approval.rejectedBy = approverId;
        } else if (decision === 'Approved') {
            // Check if all levels are approved
            const allApproved = approval.approvalChain.every(l => l.status === 'Approved');
            if (allApproved) {
                approval.status = 'Approved';
                approval.approvedAt = now;
            } else {
                // Move to next level
                const nextLevel = approval.approvalChain.find(l => l.status === 'Waiting');
                if (nextLevel) {
                    nextLevel.status = 'Pending';
                }
            }
        }
        
        approval.updatedAt = now;
        data.approvals[index] = approval;
        
        return saveAndReturn(approval);
    },
    
    updateApprovalStatus: (id, status, approverId, approverName, comments) => {
        const index = data.approvals.findIndex(a => a.id === id);
        if (index === -1) return null;
        
        const now = new Date().toISOString();
        data.approvals[index].status = status;
        data.approvals[index].updatedAt = now;
        if (!data.approvals[index].approvalHistory) data.approvals[index].approvalHistory = [];
        data.approvals[index].approvalHistory.push({
            action: status,
            approverId,
            approverName,
            comments,
            timestamp: now
        });
        
        if (status === 'Approved') {
            data.approvals[index].approvedBy = approverId;
            data.approvals[index].approvedByName = approverName;
            data.approvals[index].approvedAt = now;
        } else if (status === 'Rejected') {
            data.approvals[index].rejectedBy = approverId;
            data.approvals[index].rejectedByName = approverName;
            data.approvals[index].rejectedAt = now;
            data.approvals[index].rejectionReason = comments;
        }
        
        return saveAndReturn(data.approvals[index]);
    },

    // ============================================
    // NOTIFICATIONS
    // ============================================
    
    getNotificationsByUser: (userId) => data.notifications.filter(n => n.recipientId === userId),
    getUnreadNotifications: (userId) => data.notifications.filter(n => 
        n.recipientId === userId && !n.readAt
    ),
    
    addNotification: (notificationData) => {
        const newNotification = {
            id: uuidv4(),
            ...notificationData,
            createdAt: new Date().toISOString(),
            readAt: null
        };
        data.notifications.push(newNotification);
        return saveAndReturn(newNotification);
    },
    
    markNotificationRead: (id) => {
        const index = data.notifications.findIndex(n => n.id === id);
        if (index === -1) return null;
        data.notifications[index].readAt = new Date().toISOString();
        return saveAndReturn(data.notifications[index]);
    },
    
    markAllNotificationsRead: (userId) => {
        const now = new Date().toISOString();
        let count = 0;
        data.notifications.forEach(n => {
            if (n.recipientId === userId && !n.readAt) {
                n.readAt = now;
                count++;
            }
        });
        saveData(data);
        return count;
    },

    // ============================================
    // AUDIT LOG
    // ============================================
    
    getAuditLog: (filters = {}) => {
        let result = [...data.auditLog];
        if (filters.issueId) result = result.filter(a => a.issueId === filters.issueId);
        if (filters.userId) result = result.filter(a => a.performedBy === filters.userId);
        return result.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    },
    
    addAuditEntry: (entry) => {
        const newEntry = {
            id: uuidv4(),
            ...entry,
            timestamp: new Date().toISOString()
        };
        data.auditLog.push(newEntry);
        return saveAndReturn(newEntry);
    },

    // ============================================
    // ANALYTICS
    // ============================================
    
    getStats: () => {
        const openIssues = data.issues.filter(i => !['Closed', 'Cancelled'].includes(i.status));
        return {
            totalIssues: data.issues.length,
            openIssues: openIssues.length,
            closedIssues: data.issues.filter(i => i.status === 'Closed').length,
            urgentIssues: data.issues.filter(i => i.isUrgent && !i.isCancelled).length,
            byStatus: data.issues.reduce((acc, i) => {
                acc[i.status] = (acc[i.status] || 0) + 1;
                return acc;
            }, {}),
            byRiskRating: data.issues.reduce((acc, i) => {
                acc[i.riskRating] = (acc[i.riskRating] || 0) + 1;
                return acc;
            }, {}),
            byDivision: data.issues.reduce((acc, i) => {
                acc[i.reportingDivision] = (acc[i.reportingDivision] || 0) + 1;
                return acc;
            }, {}),
            totalTasks: data.tasks.length,
            openTasks: data.tasks.filter(t => t.status !== 'Completed').length,
            pendingApprovals: data.approvals.filter(a => a.status === 'Pending').length
        };
    },
    
    getHeatMapData: (groupBy = 'division') => {
        const openIssues = data.issues.filter(i => !['Closed', 'Cancelled'].includes(i.status));
        const groupField = groupBy === 'division' ? 'reportingDivision' : 
                          groupBy === 'practice' ? 'practiceArea' : 'clientName';
        
        const grouped = {};
        openIssues.forEach(issue => {
            const key = issue[groupField] || 'Unknown';
            if (!grouped[key]) {
                grouped[key] = { total: 0, byRisk: {} };
            }
            grouped[key].total++;
            grouped[key].byRisk[issue.riskRating] = (grouped[key].byRisk[issue.riskRating] || 0) + 1;
        });
        
        return grouped;
    },

    // ============================================
    // RCA RECORDS
    // ============================================
    
    getRCAByIssue: (issueId) => data.rcaRecords.find(r => r.issueId === issueId),
    getRCAByIssueId: (issueId) => data.rcaRecords.find(r => r.issueId === issueId),
    
    createRCA: (rcaData) => {
        const newRCA = {
            id: uuidv4(),
            ...rcaData,
            status: 'Draft',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        data.rcaRecords.push(newRCA);
        return saveAndReturn(newRCA);
    },
    
    updateRCA: (id, updates) => {
        const index = data.rcaRecords.findIndex(r => r.id === id);
        if (index === -1) return null;
        data.rcaRecords[index] = {
            ...data.rcaRecords[index],
            ...updates,
            updatedAt: new Date().toISOString()
        };
        return saveAndReturn(data.rcaRecords[index]);
    },

    // ============================================
    // SUSTAINABILITY TESTS
    // ============================================
    
    getSustainabilityTestsByIssue: (issueId) => data.sustainabilityTests.filter(s => s.issueId === issueId),
    
    createSustainabilityTest: (testData) => {
        const newTest = {
            id: uuidv4(),
            ...testData,
            status: 'Scheduled',
            createdAt: new Date().toISOString()
        };
        data.sustainabilityTests.push(newTest);
        return saveAndReturn(newTest);
    },
    
    updateSustainabilityTest: (id, updates) => {
        const index = data.sustainabilityTests.findIndex(s => s.id === id);
        if (index === -1) return null;
        data.sustainabilityTests[index] = {
            ...data.sustainabilityTests[index],
            ...updates,
            updatedAt: new Date().toISOString()
        };
        return saveAndReturn(data.sustainabilityTests[index]);
    },

    // ============================================
    // WORKFLOW HISTORY
    // ============================================
    
    getWorkflowHistory: (issueId) => data.workflowHistory.filter(w => w.issueId === issueId),
    
    addWorkflowEntry: (entry) => {
        const newEntry = {
            id: uuidv4(),
            ...entry,
            timestamp: new Date().toISOString()
        };
        data.workflowHistory.push(newEntry);
        return saveAndReturn(newEntry);
    },

    // ============================================
    // AUDIT LOG
    // ============================================
    
    addAuditLog: (logEntry) => {
        const newEntry = {
            id: uuidv4(),
            ...logEntry,
            timestamp: new Date().toISOString()
        };
        data.auditLog.push(newEntry);
        return saveAndReturn(newEntry);
    },

    // Utility: reload data from file
    reloadData: () => {
        data = loadData();
        return true;
    },
    
    // Utility: get raw data (for debugging)
    getRawData: () => data
};
