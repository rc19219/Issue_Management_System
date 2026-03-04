/**
 * Notification Service
 * Handles all notification requirements (REQ 69-87)
 * 
 * Features:
 * - Auto-send system notifications via email
 * - Task assignment notifications
 * - Due date reminders (30, 15, 7 days before)
 * - Overdue escalations (1, 3, 5, 7, 14, 21, 30 days after)
 * - Urgent issue notifications
 * - Approval request notifications
 * - Email action support (approve/reject from email)
 * - BCC functionality
 */

const { v4: uuidv4 } = require('uuid');

// Notification queue (in production, use a message queue like Azure Service Bus)
let notificationQueue = [];

// Email action tokens (for approve/reject from email)
let emailActionTokens = [];

// Notification templates
const templates = {
    // Issue lifecycle notifications
    issue_created: {
        subject: 'New Issue Submitted: {{issueId}}',
        body: [
            'A new issue has been submitted and requires your attention.',
            '',
            'Issue ID: {{issueId}}',
            'Title: {{title}}',
            'Reporter: {{reporterName}}',
            'Division: {{reportingDivision}}',
            'Practice Area: {{practiceArea}}',
            '',
            'Description:',
            '{{description}}',
            '',
            '{{#if financialExposure}}',
            'Financial Exposure: ${{financialExposure}}',
            '{{/if}}',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['IM'],
        priority: 'normal'
    },

    issue_urgent: {
        subject: '🚨 URGENT: Issue {{issueId}} Requires Immediate Attention',
        body: [
            'URGENT ISSUE NOTIFICATION',
            '',
            'Issue {{issueId}} has been marked as URGENT and requires immediate attention.',
            '',
            'Title: {{title}}',
            'Marked Urgent By: {{markedBy}}',
            'Reason: {{urgentReason}}',
            '',
            '{{#if financialExposure}}',
            'Financial Exposure: ${{financialExposure}}',
            '{{/if}}',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            'Please prioritize this issue accordingly.',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['IM', 'Issue Owner', 'QA'],
        priority: 'high'
    },

    risk_rating_review: {
        subject: 'Risk Rating Review Required: {{issueId}}',
        body: [
            'Your approval is required for the following issue\'s risk rating.',
            '',
            'Issue ID: {{issueId}}',
            'Title: {{title}}',
            'Proposed Risk Rating: {{riskRating}}',
            'Financial Exposure: ${{financialExposure}}',
            '',
            '{{#if canActFromEmail}}',
            'QUICK ACTIONS (click to respond):',
            '✅ Approve: {{approveLink}}',
            '❌ Decline: {{declineLink}}',
            '{{/if}}',
            '',
            'Or click here to review in the system: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['VPL', 'PL'],
        priority: 'high',
        requiresAction: true
    },

    // Task notifications
    task_assigned: {
        subject: 'Task Assigned: {{taskTitle}}',
        body: [
            'You have been assigned a new task.',
            '',
            'Issue ID: {{issueId}}',
            'Task: {{taskTitle}}',
            'Due Date: {{dueDate}}',
            'Priority: {{priority}}',
            '',
            'Task Details:',
            '{{taskDescription}}',
            '',
            'Click here to view the task: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Task Assignee'],
        priority: 'normal'
    },

    task_due_reminder: {
        subject: '⏰ Reminder: Task Due in {{daysRemaining}} Days',
        body: [
            'This is a reminder that the following task is due soon.',
            '',
            'Issue ID: {{issueId}}',
            'Task: {{taskTitle}}',
            'Due Date: {{dueDate}}',
            'Days Remaining: {{daysRemaining}}',
            '',
            '{{#if canActFromEmail}}',
            'QUICK ACTIONS:',
            '📝 Update Status: {{updateLink}}',
            '📅 Request Extension: {{extensionLink}}',
            '{{/if}}',
            '',
            'Click here to view the task: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Task Assignee', 'Issue Owner'],
        priority: 'normal'
    },

    task_overdue: {
        subject: '🔴 OVERDUE: Task "{{taskTitle}}" is {{daysOverdue}} Days Past Due',
        body: [
            'OVERDUE TASK ALERT',
            '',
            'The following task is overdue and requires immediate attention.',
            '',
            'Issue ID: {{issueId}}',
            'Task: {{taskTitle}}',
            'Original Due Date: {{dueDate}}',
            'Days Overdue: {{daysOverdue}}',
            '',
            '{{#if escalationLevel}}',
            'Escalation Level: {{escalationLevel}}',
            '{{/if}}',
            '',
            'Please complete this task as soon as possible or request a date extension.',
            '',
            'Click here to view the task: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Task Assignee', 'Issue Owner', 'IM'],
        priority: 'high'
    },

    task_completed: {
        subject: 'Task Completed: {{taskTitle}}',
        body: [
            'A task has been marked as complete.',
            '',
            'Issue ID: {{issueId}}',
            'Task: {{taskTitle}}',
            'Completed By: {{completedBy}}',
            'Completed At: {{completedAt}}',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['IM', 'Issue Owner'],
        priority: 'normal'
    },

    task_reopened: {
        subject: 'Task Reopened: {{taskTitle}}',
        body: [
            'A task that was previously completed has been reopened.',
            '',
            'Issue ID: {{issueId}}',
            'Task: {{taskTitle}}',
            'Reopened By: {{reopenedBy}}',
            'Reason: {{reopenReason}}',
            '',
            'Click here to view the task: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Task Assignee', 'Issue Owner'],
        priority: 'high'
    },

    // Approval notifications
    approval_required: {
        subject: 'Approval Required: {{approvalType}} for {{issueId}}',
        body: [
            'Your approval is required.',
            '',
            'Issue ID: {{issueId}}',
            'Title: {{title}}',
            'Approval Type: {{approvalType}}',
            'Requested By: {{requestedBy}}',
            '',
            '{{#if amount}}',
            'Amount: ${{amount}}',
            'DOA Level: {{doaLevel}}',
            '{{/if}}',
            '',
            '{{#if canActFromEmail}}',
            'QUICK ACTIONS (click to respond):',
            '✅ Approve: {{approveLink}}',
            '❌ Reject: {{rejectLink}}',
            '💬 Comment: {{commentLink}}',
            '{{/if}}',
            '',
            'Click here to review in the system: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Approver'],
        priority: 'high',
        requiresAction: true
    },

    approval_granted: {
        subject: '✅ Approved: {{approvalType}} for {{issueId}}',
        body: [
            'Your {{approvalType}} request has been approved.',
            '',
            'Issue ID: {{issueId}}',
            'Title: {{title}}',
            'Approved By: {{approverName}}',
            '{{#if comments}}',
            'Comments: {{comments}}',
            '{{/if}}',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Issue Owner', 'IM', 'Requestor'],
        priority: 'normal'
    },

    approval_rejected: {
        subject: '❌ Rejected: {{approvalType}} for {{issueId}}',
        body: [
            'Your {{approvalType}} request has been rejected.',
            '',
            'Issue ID: {{issueId}}',
            'Title: {{title}}',
            'Rejected By: {{approverName}}',
            'Reason: {{comments}}',
            '',
            'Please review the feedback and take appropriate action.',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Issue Owner', 'IM', 'Requestor'],
        priority: 'high'
    },

    // Date extension
    date_extension_requested: {
        subject: 'Date Extension Requested: {{taskTitle}}',
        body: [
            'A date extension has been requested for the following task.',
            '',
            'Issue ID: {{issueId}}',
            'Task: {{taskTitle}}',
            'Current Due Date: {{currentDueDate}}',
            'Requested Due Date: {{requestedDueDate}}',
            'Requested By: {{requestedBy}}',
            'Reason: {{reason}}',
            '',
            '{{#if canActFromEmail}}',
            'QUICK ACTIONS:',
            '✅ Approve: {{approveLink}}',
            '❌ Reject: {{rejectLink}}',
            '{{/if}}',
            '',
            'Click here to review: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Issue Owner', 'QA'],
        priority: 'normal',
        requiresAction: true
    },

    // RCA and Sustainability
    rca_required: {
        subject: 'Root Cause Analysis Required: {{issueId}}',
        body: [
            'Root Cause Analysis is required for the following issue.',
            '',
            'Issue ID: {{issueId}}',
            'Title: {{title}}',
            'Risk Rating: {{riskRating}}',
            '',
            'Please complete the RCA at your earliest convenience.',
            '',
            'Click here to start the RCA: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['QA'],
        priority: 'normal'
    },

    sustainability_required: {
        subject: 'Sustainability Testing Required: {{issueId}}',
        body: [
            'Sustainability Testing is required for the following issue.',
            '',
            'Issue ID: {{issueId}}',
            'Title: {{title}}',
            '',
            'Please schedule and complete the sustainability testing.',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['QA'],
        priority: 'normal'
    },

    // Closure
    closure_pending: {
        subject: 'Closure Approval Pending: {{issueId}}',
        body: [
            'Issue {{issueId}} is pending closure approval.',
            '',
            'Title: {{title}}',
            'Current Approver: {{currentApprover}}',
            'Approval Level: {{approvalLevel}} of {{totalLevels}}',
            '',
            '{{#if canActFromEmail}}',
            'QUICK ACTIONS:',
            '✅ Approve Closure: {{approveLink}}',
            '❌ Reject Closure: {{rejectLink}}',
            '{{/if}}',
            '',
            'Click here to review: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Approver'],
        priority: 'normal',
        requiresAction: true
    },

    issue_closed: {
        subject: 'Issue Closed: {{issueId}}',
        body: [
            'Issue {{issueId}} has been closed.',
            '',
            'Title: {{title}}',
            'Closed By: {{closedBy}}',
            'Resolution Summary: {{resolutionSummary}}',
            '',
            'Total Days Open: {{daysOpen}}',
            '{{#if finalAmount}}',
            'Final Financial Impact: ${{finalAmount}}',
            '{{/if}}',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Reporter', 'Issue Owner', 'IM', 'QA', 'Stakeholders'],
        priority: 'normal'
    },

    // Stage changes
    stage_change: {
        subject: 'Issue {{issueId}} Advanced to {{newStage}}',
        body: [
            'Issue {{issueId}} has been advanced to a new stage.',
            '',
            'Title: {{title}}',
            'Previous Stage: {{previousStage}}',
            'New Stage: {{newStage}}',
            'Changed By: {{changedBy}}',
            '',
            '{{#if comments}}',
            'Comments: {{comments}}',
            '{{/if}}',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Issue Owner', 'IM', 'Stakeholders'],
        priority: 'normal'
    },

    // Comments and mentions
    comment_added: {
        subject: 'New Comment on Issue {{issueId}}',
        body: [
            'A new comment has been added to issue {{issueId}}.',
            '',
            'Title: {{title}}',
            'Comment By: {{commentBy}}',
            '',
            'Comment:',
            '"{{commentContent}}"',
            '',
            'Click here to view: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Issue Owner', 'Mentioned Users'],
        priority: 'normal'
    },

    user_mentioned: {
        subject: 'You were mentioned in Issue {{issueId}}',
        body: [
            '{{mentionedBy}} mentioned you in a comment on issue {{issueId}}.',
            '',
            'Issue: {{title}}',
            '',
            'Comment:',
            '"{{commentContent}}"',
            '',
            'Click here to respond: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Mentioned User'],
        priority: 'normal'
    },

    // Stakeholder reassignment
    stakeholder_reassigned: {
        subject: 'Issue {{issueId}} Reassigned',
        body: [
            'You have been assigned as {{role}} for issue {{issueId}}.',
            '',
            'Title: {{title}}',
            'Previous {{role}}: {{previousPerson}}',
            'Assigned By: {{assignedBy}}',
            '',
            'Click here to view the issue: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['New Assignee'],
        priority: 'normal'
    },

    // AR notifications for credit/refund
    credit_memo_ready: {
        subject: 'Credit Memo Ready for Processing: {{issueId}}',
        body: [
            'A credit memo is ready for upload to Workday.',
            '',
            'Issue ID: {{issueId}}',
            'Client: {{clientName}}',
            'Amount: ${{amount}}',
            'Engagement: {{engagementName}}',
            '',
            'Task ID: {{taskId}}',
            'Approved By: {{approvedBy}}',
            '',
            'Please process the credit memo in Workday.',
            '',
            'Click here to view details: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['AR'],
        priority: 'normal'
    },

    refund_ready: {
        subject: 'Refund Ready for Processing: {{issueId}}',
        body: [
            'A refund is ready for processing.',
            '',
            'Issue ID: {{issueId}}',
            'Client: {{clientName}}',
            'Amount: ${{amount}}',
            'Engagement: {{engagementName}}',
            '',
            'Task ID: {{taskId}}',
            'Approved By: {{approvedBy}}',
            '',
            'Please process the refund in Workday.',
            '',
            'Click here to view details: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['AR'],
        priority: 'high'
    },

    // Issue updates notification (REQ 134)
    issue_update: {
        subject: 'Issue Updated: {{issueId}}',
        body: [
            'Issue {{issueId}} has been updated.',
            '',
            'Title: {{title}}',
            'Updated By: {{updatedBy}}',
            'Field Changed: {{fieldChanged}}',
            '',
            'Previous Value: {{previousValue}}',
            'New Value: {{newValue}}',
            '',
            'Click here to view: {{systemLink}}',
            '',
            '---',
            'Ryan Issues Management System'
        ].join('\n'),
        recipients: ['Issue Owner', 'IM', 'Stakeholders'],
        priority: 'normal'
    }
};

/**
 * Generate email action token for approve/reject from email (REQ 80, 86)
 */
function generateEmailActionToken(issueId, action, approverId, expiresInHours = 72) {
    const token = {
        id: uuidv4(),
        token: uuidv4().replace(/-/g, '') + uuidv4().replace(/-/g, ''),
        issueId,
        action,
        approverId,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + expiresInHours * 60 * 60 * 1000).toISOString(),
        used: false,
        usedAt: null
    };
    emailActionTokens.push(token);
    return token.token;
}

/**
 * Validate and consume email action token
 */
function consumeEmailActionToken(token) {
    const actionToken = emailActionTokens.find(t => t.token === token && !t.used);
    if (!actionToken) return null;
    
    if (new Date(actionToken.expiresAt) < new Date()) {
        return { valid: false, reason: 'Token expired' };
    }
    
    actionToken.used = true;
    actionToken.usedAt = new Date().toISOString();
    
    return { valid: true, ...actionToken };
}

/**
 * Render template with data
 */
function renderTemplate(template, data) {
    let subject = template.subject;
    let body = template.body;
    
    // Simple template rendering (replace {{variable}})
    Object.keys(data).forEach(key => {
        const regex = new RegExp(`{{${key}}}`, 'g');
        subject = subject.replace(regex, data[key] || '');
        body = body.replace(regex, data[key] || '');
    });
    
    // Handle conditionals (basic implementation)
    body = body.replace(/{{#if (\w+)}}([\s\S]*?){{\/if}}/g, (match, condition, content) => {
        return data[condition] ? content : '';
    });
    
    return { subject, body };
}

/**
 * Queue notification for sending
 */
function queueNotification(notification) {
    const queuedNotification = {
        id: uuidv4(),
        ...notification,
        queuedAt: new Date().toISOString(),
        status: 'queued',
        attempts: 0,
        lastAttempt: null
    };
    notificationQueue.push(queuedNotification);
    return queuedNotification;
}

/**
 * Create notification from template
 */
function createNotificationFromTemplate(templateName, data, recipients, options = {}) {
    const template = templates[templateName];
    if (!template) {
        throw new Error(`Template not found: ${templateName}`);
    }
    
    const rendered = renderTemplate(template, data);
    const baseUrl = process.env.SYSTEM_BASE_URL || 'http://localhost:5173';
    
    // Generate action tokens if needed
    let approveLink, rejectLink, commentLink;
    if (template.requiresAction && data.approverId) {
        const approveToken = generateEmailActionToken(data.issueId, 'approve', data.approverId);
        const rejectToken = generateEmailActionToken(data.issueId, 'reject', data.approverId);
        approveLink = `${baseUrl}/api/email-action?token=${approveToken}&action=approve`;
        rejectLink = `${baseUrl}/api/email-action?token=${rejectToken}&action=reject`;
        commentLink = `${baseUrl}/issues/${data.issueId}#comments`;
    }
    
    const notifications = recipients.map(recipient => ({
        id: uuidv4(),
        templateName,
        issueId: data.issueId,
        recipientId: recipient.id,
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        subject: rendered.subject,
        body: rendered.body.replace('{{approveLink}}', approveLink || '')
            .replace('{{rejectLink}}', rejectLink || '')
            .replace('{{commentLink}}', commentLink || '')
            .replace('{{systemLink}}', `${baseUrl}/issues/${data.issueId}`),
        priority: options.priority || template.priority,
        channel: options.channel || 'email',
        isBCC: options.isBCC || false,
        actionRequired: template.requiresAction || false,
        createdAt: new Date().toISOString(),
        status: 'pending'
    }));
    
    return notifications;
}

/**
 * Send notifications for issue events
 */
const notificationService = {
    templates,
    
    /**
     * Send notification when issue is created (REQ 69)
     */
    notifyIssueCreated: (issue, imUsers) => {
        const data = {
            issueId: issue.id,
            title: issue.title,
            description: issue.description,
            reporterName: issue.reporterName,
            reportingDivision: issue.reportingDivision,
            practiceArea: issue.practiceArea,
            financialExposure: issue.financialExposure?.toLocaleString()
        };
        
        return createNotificationFromTemplate('issue_created', data, imUsers);
    },
    
    /**
     * Send notification when issue is marked urgent (REQ 71)
     */
    notifyIssueUrgent: (issue, recipients) => {
        const data = {
            issueId: issue.id,
            title: issue.title,
            markedBy: issue.urgentMarkedBy,
            urgentReason: issue.urgentReason,
            financialExposure: issue.financialExposure?.toLocaleString()
        };
        
        return createNotificationFromTemplate('issue_urgent', data, recipients, { priority: 'high' });
    },
    
    /**
     * Send risk rating review notification (REQ 72)
     */
    notifyRiskRatingReview: (issue, approvers) => {
        return approvers.map(approver => {
            const data = {
                issueId: issue.id,
                title: issue.title,
                riskRating: issue.riskRating,
                financialExposure: issue.financialExposure?.toLocaleString(),
                approverId: approver.id,
                canActFromEmail: true
            };
            return createNotificationFromTemplate('risk_rating_review', data, [approver])[0];
        });
    },
    
    /**
     * Send task assigned notification (REQ 70)
     */
    notifyTaskAssigned: (task, issue, assignee) => {
        const data = {
            issueId: issue.id,
            taskId: task.id,
            taskTitle: task.title,
            taskDescription: task.description,
            dueDate: new Date(task.dueDate).toLocaleDateString(),
            priority: task.priority
        };
        
        return createNotificationFromTemplate('task_assigned', data, [assignee]);
    },
    
    /**
     * Send task due reminder (REQ 78)
     */
    notifyTaskDueSoon: (task, issue, recipients, daysRemaining) => {
        const data = {
            issueId: issue.id,
            taskId: task.id,
            taskTitle: task.title,
            dueDate: new Date(task.dueDate).toLocaleDateString(),
            daysRemaining,
            canActFromEmail: true
        };
        
        return createNotificationFromTemplate('task_due_reminder', data, recipients);
    },
    
    /**
     * Send task overdue notification with escalation (REQ 78)
     */
    notifyTaskOverdue: (task, issue, recipients, daysOverdue, escalationLevel) => {
        const data = {
            issueId: issue.id,
            taskId: task.id,
            taskTitle: task.title,
            dueDate: new Date(task.dueDate).toLocaleDateString(),
            daysOverdue,
            escalationLevel: escalationLevel > 0 ? `Level ${escalationLevel}` : null
        };
        
        return createNotificationFromTemplate('task_overdue', data, recipients, { priority: 'high' });
    },
    
    /**
     * Send task completed notification (REQ 73)
     */
    notifyTaskCompleted: (task, issue, recipients) => {
        const data = {
            issueId: issue.id,
            taskTitle: task.title,
            completedBy: task.completedByName,
            completedAt: new Date(task.completedAt).toLocaleString()
        };
        
        return createNotificationFromTemplate('task_completed', data, recipients);
    },
    
    /**
     * Send task reopened notification (REQ 74)
     */
    notifyTaskReopened: (task, issue, recipients, reopenedBy, reason) => {
        const data = {
            issueId: issue.id,
            taskTitle: task.title,
            reopenedBy,
            reopenReason: reason
        };
        
        return createNotificationFromTemplate('task_reopened', data, recipients, { priority: 'high' });
    },
    
    /**
     * Send approval request notification (REQ 79)
     */
    notifyApprovalRequired: (approval, issue, approver) => {
        const data = {
            issueId: issue.id,
            title: issue.title,
            approvalType: approval.approvalType,
            requestedBy: approval.requestedByName,
            amount: approval.amount?.toLocaleString(),
            doaLevel: approval.doaLevel,
            approverId: approver.id,
            canActFromEmail: true
        };
        
        return createNotificationFromTemplate('approval_required', data, [approver])[0];
    },
    
    /**
     * Send approval granted notification (REQ 79)
     */
    notifyApprovalGranted: (approval, issue, recipients) => {
        const data = {
            issueId: issue.id,
            title: issue.title,
            approvalType: approval.approvalType,
            approverName: approval.approvalChain.find(l => l.status === 'Approved')?.approverName,
            comments: approval.approvalChain.find(l => l.status === 'Approved')?.comments
        };
        
        return createNotificationFromTemplate('approval_granted', data, recipients);
    },
    
    /**
     * Send approval rejected notification (REQ 75)
     */
    notifyApprovalRejected: (approval, issue, recipients) => {
        const lastDecision = approval.approvalChain.find(l => l.status === 'Rejected');
        const data = {
            issueId: issue.id,
            title: issue.title,
            approvalType: approval.approvalType,
            approverName: lastDecision?.approverName,
            comments: lastDecision?.comments
        };
        
        return createNotificationFromTemplate('approval_rejected', data, recipients, { priority: 'high' });
    },
    
    /**
     * Send RCA required notification (REQ 76)
     */
    notifyRCARequired: (issue, qaUsers) => {
        const data = {
            issueId: issue.id,
            title: issue.title,
            riskRating: issue.riskRating
        };
        
        return createNotificationFromTemplate('rca_required', data, qaUsers);
    },
    
    /**
     * Send sustainability testing required notification (REQ 77)
     */
    notifySustainabilityRequired: (issue, qaUsers) => {
        const data = {
            issueId: issue.id,
            title: issue.title
        };
        
        return createNotificationFromTemplate('sustainability_required', data, qaUsers);
    },
    
    /**
     * Send stage change notification (REQ 69)
     */
    notifyStageChange: (issue, previousStage, newStage, changedBy, recipients) => {
        const data = {
            issueId: issue.id,
            title: issue.title,
            previousStage,
            newStage,
            changedBy: changedBy.name
        };
        
        return createNotificationFromTemplate('stage_change', data, recipients);
    },
    
    /**
     * Send closure notification (REQ 46)
     */
    notifyIssueClosed: (issue, recipients) => {
        const daysOpen = Math.ceil((new Date(issue.resolvedAt) - new Date(issue.createdAt)) / (1000 * 60 * 60 * 24));
        const data = {
            issueId: issue.id,
            title: issue.title,
            closedBy: issue.closedByName,
            resolutionSummary: issue.resolutionSummary || 'N/A',
            daysOpen,
            finalAmount: issue.finalAmount?.toLocaleString()
        };
        
        return createNotificationFromTemplate('issue_closed', data, recipients);
    },
    
    /**
     * Send comment notification with mentions (REQ 55)
     */
    notifyCommentAdded: (comment, issue, mentionedUsers, otherRecipients) => {
        const notifications = [];
        
        // Notify mentioned users
        mentionedUsers.forEach(user => {
            const data = {
                issueId: issue.id,
                title: issue.title,
                mentionedBy: comment.authorName,
                commentContent: comment.content.substring(0, 200) + (comment.content.length > 200 ? '...' : '')
            };
            notifications.push(createNotificationFromTemplate('user_mentioned', data, [user])[0]);
        });
        
        // Notify other stakeholders
        const data = {
            issueId: issue.id,
            title: issue.title,
            commentBy: comment.authorName,
            commentContent: comment.content.substring(0, 200) + (comment.content.length > 200 ? '...' : '')
        };
        notifications.push(...createNotificationFromTemplate('comment_added', data, otherRecipients));
        
        return notifications;
    },
    
    /**
     * Send credit memo ready notification (REQ 139)
     */
    notifyCreditMemoReady: (task, issue, arUsers) => {
        const data = {
            issueId: issue.id,
            taskId: task.id,
            clientName: issue.clientName,
            amount: task.amount?.toLocaleString(),
            engagementName: issue.engagements?.[0]?.engagementName,
            approvedBy: task.approvedByName
        };
        
        return createNotificationFromTemplate('credit_memo_ready', data, arUsers);
    },
    
    /**
     * Send refund ready notification (REQ 139)
     */
    notifyRefundReady: (task, issue, arUsers) => {
        const data = {
            issueId: issue.id,
            taskId: task.id,
            clientName: issue.clientName,
            amount: task.amount?.toLocaleString(),
            engagementName: issue.engagements?.[0]?.engagementName,
            approvedBy: task.approvedByName
        };
        
        return createNotificationFromTemplate('refund_ready', data, arUsers, { priority: 'high' });
    },
    
    /**
     * Process email action (approve/reject from email)
     */
    processEmailAction: (token) => {
        return consumeEmailActionToken(token);
    },
    
    /**
     * Get notification queue status
     */
    getQueueStatus: () => ({
        pending: notificationQueue.filter(n => n.status === 'queued').length,
        sent: notificationQueue.filter(n => n.status === 'sent').length,
        failed: notificationQueue.filter(n => n.status === 'failed').length
    }),
    
    /**
     * Process notification queue (called by scheduler)
     */
    processQueue: async () => {
        const pending = notificationQueue.filter(n => n.status === 'queued');
        const results = [];
        
        for (const notification of pending) {
            try {
                // In production, integrate with email service (SendGrid, Azure Communication Services, etc.)
                console.log(`📧 Sending notification: ${notification.subject} to ${notification.recipientEmail}`);
                
                notification.status = 'sent';
                notification.sentAt = new Date().toISOString();
                notification.attempts++;
                notification.lastAttempt = new Date().toISOString();
                
                results.push({ id: notification.id, status: 'sent' });
            } catch (error) {
                notification.attempts++;
                notification.lastAttempt = new Date().toISOString();
                notification.lastError = error.message;
                
                if (notification.attempts >= 3) {
                    notification.status = 'failed';
                }
                
                results.push({ id: notification.id, status: 'failed', error: error.message });
            }
        }
        
        return results;
    },
    
    /**
     * Start the notification queue processor (runs periodically)
     */
    startQueueProcessor: (intervalMs = 60000) => {
        console.log(`🔔 Notification queue processor started (interval: ${intervalMs}ms)`);
        
        // Process queue immediately on start
        notificationService.processQueue().catch(err => {
            console.error('Error processing notification queue:', err);
        });
        
        // Set up periodic processing
        setInterval(async () => {
            try {
                const results = await notificationService.processQueue();
                if (results.length > 0) {
                    console.log(`📬 Processed ${results.length} notifications`);
                }
            } catch (error) {
                console.error('Error processing notification queue:', error);
            }
        }, intervalMs);
    },
    
    /**
     * Queue a notification for sending
     */
    queue: (notification) => {
        return queueNotification(notification);
    },
    
    /**
     * Get all notifications for a user
     */
    getUserNotifications: (userId) => {
        return notificationQueue.filter(n => n.userId === userId || n.recipientEmail === userId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    
    /**
     * Get unread notification count for a user
     */
    getUnreadCount: (userId) => {
        return notificationQueue.filter(n => 
            (n.userId === userId || n.recipientEmail === userId) && 
            n.status === 'queued'
        ).length;
    },
    
    /**
     * Mark a notification as read
     */
    markAsRead: (notificationId) => {
        const notification = notificationQueue.find(n => n.id === notificationId);
        if (notification) {
            notification.status = 'read';
            notification.readAt = new Date().toISOString();
            return true;
        }
        return false;
    }
};

module.exports = notificationService;
