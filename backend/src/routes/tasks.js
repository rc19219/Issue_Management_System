/**
 * Tasks API Routes
 * Implements requirements: REQ 31, 36, 39-43, 70, 73-74, 78, 83, 121-124, 135, 140-141
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const notificationService = require('../services/notificationService');

// ============================================
// NOTIFICATION HELPER FUNCTIONS
// ============================================

/**
 * Notify user about task assignment
 */
function notifyTaskAssigned(task, issue, assignedBy) {
    const assignee = dataStore.getUserById(task.assigneeId);
    if (assignee) {
        dataStore.addNotification({
            type: 'task_assigned',
            issueId: task.issueId,
            taskId: task.id,
            recipientId: assignee.id,
            recipientName: assignee.name,
            recipientEmail: assignee.email,
            title: `New Task Assigned: ${task.title}`,
            message: `You have been assigned a new task for issue ${issue.id}: "${task.title}". Due: ${new Date(task.dueDate).toLocaleDateString()}`,
            link: `/issues/${task.issueId}`,
            priority: task.priority === 'High' ? 'high' : 'normal'
        });
        console.log(`📬 Notified ${assignee.name} about task assignment`);
    }
}

/**
 * Notify about task completion
 */
function notifyTaskCompleted(task, issue, completedBy, completedByName) {
    // Notify issue owner
    const owner = dataStore.getUserById(issue.issueOwnerId);
    if (owner && owner.id !== completedBy) {
        dataStore.addNotification({
            type: 'task_completed',
            issueId: task.issueId,
            taskId: task.id,
            recipientId: owner.id,
            recipientName: owner.name,
            recipientEmail: owner.email,
            title: `Task Completed: ${task.title}`,
            message: `${completedByName} completed the task "${task.title}" for issue ${issue.id}`,
            link: `/issues/${task.issueId}`,
            priority: 'normal'
        });
        console.log(`📬 Notified ${owner.name} about task completion`);
    }
}

/**
 * Notify about task reopening
 */
function notifyTaskReopened(task, issue, reopenedBy, reopenedByName, reason) {
    const assignee = dataStore.getUserById(task.assigneeId);
    if (assignee) {
        dataStore.addNotification({
            type: 'task_reopened',
            issueId: task.issueId,
            taskId: task.id,
            recipientId: assignee.id,
            recipientName: assignee.name,
            recipientEmail: assignee.email,
            title: `Task Reopened: ${task.title}`,
            message: `${reopenedByName} reopened the task "${task.title}". Reason: ${reason}`,
            link: `/issues/${task.issueId}`,
            priority: 'high'
        });
        console.log(`📬 Notified ${assignee.name} about task reopening`);
    }
}

// GET /api/tasks - Get all tasks with filters
router.get('/', (req, res) => {
    try {
        let tasks = [];
        const { issueId, assigneeId, status, taskType, overdue, dueSoon } = req.query;
        
        if (issueId) {
            tasks = dataStore.getTasksByIssue(issueId);
        } else if (assigneeId) {
            tasks = dataStore.getTasksByAssignee(assigneeId);
        } else if (overdue === 'true') {
            tasks = dataStore.getOverdueTasks();
        } else if (dueSoon) {
            tasks = dataStore.getTasksDueSoon(parseInt(dueSoon));
        } else {
            // Get all tasks from all issues
            const issues = dataStore.getIssues();
            issues.forEach(issue => {
                tasks.push(...dataStore.getTasksByIssue(issue.id));
            });
        }
        
        // Apply additional filters
        if (status) {
            tasks = tasks.filter(t => t.status === status);
        }
        if (taskType) {
            tasks = tasks.filter(t => t.taskType === taskType);
        }
        
        res.json({
            success: true,
            data: tasks,
            count: tasks.length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/tasks/:id - Get single task
router.get('/:id', (req, res) => {
    try {
        const task = dataStore.getTaskById(req.params.id);
        
        if (!task) {
            return res.status(404).json({ success: false, error: 'Task not found' });
        }
        
        // Get related issue
        const issue = dataStore.getIssueById(task.issueId);
        
        res.json({
            success: true,
            data: {
                ...task,
                issue: issue ? { id: issue.id, title: issue.title, status: issue.status } : null
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/tasks - Create new task (REQ 31, 36, 141)
router.post('/', (req, res) => {
    try {
        const {
            issueId,
            engagementId,
            taskType,
            taskCategory, // Triage Remediation, RCA Remediation, or Both (REQ 36)
            title,
            description,
            assigneeId,
            assigneeName,
            assigneeRole, // Business or Legal
            priority,
            dueDate,
            linkedIssueIds
        } = req.body;
        
        // Validate required fields
        if (!issueId || !title || !assigneeId || !dueDate) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: issueId, title, assigneeId, dueDate'
            });
        }
        
        // Verify issue exists
        const issue = dataStore.getIssueById(issueId);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Auto-assign task type based on origin (REQ 141)
        let autoTaskType = taskType;
        if (!autoTaskType) {
            if (assigneeRole === 'Legal') {
                autoTaskType = 'Legal Task';
            } else if (taskCategory === 'RCA Remediation') {
                autoTaskType = 'RCA Remediation';
            } else {
                autoTaskType = 'Business Task';
            }
        }
        
        // Check for required fields based on task type (REQ 39)
        const taskTypeConfig = dataStore.getTaskTypes().find(t => t.name === autoTaskType);
        if (taskTypeConfig?.requiredFields) {
            const missingFields = taskTypeConfig.requiredFields.filter(f => !req.body[f]);
            if (missingFields.length > 0) {
                return res.status(400).json({
                    success: false,
                    error: `Missing required fields for ${autoTaskType}: ${missingFields.join(', ')}`
                });
            }
        }
        
        const task = dataStore.createTask({
            issueId,
            engagementId,
            taskType: autoTaskType,
            taskCategory: taskCategory || 'Triage Remediation',
            title,
            description,
            assigneeId,
            assigneeName,
            assigneeRole: assigneeRole || 'Business',
            priority: priority || 'Medium',
            dueDate,
            requiresApproval: taskTypeConfig?.requiresApproval || false,
            linkedIssueIds: linkedIssueIds || [],
            createdBy: req.body.createdBy || 'system'
        });
        
        // Send in-app notification to assignee (REQ 70)
        notifyTaskAssigned(task, issue, req.body.createdBy);
        
        res.status(201).json({
            success: true,
            data: task
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/tasks/:id - Update task
router.put('/:id', (req, res) => {
    try {
        const task = dataStore.getTaskById(req.params.id);
        if (!task) {
            return res.status(404).json({ success: false, error: 'Task not found' });
        }
        
        // Check permissions for editing approved tasks (REQ 42)
        if (task.approvalStatus === 'Approved' && !req.body.forceEdit) {
            return res.status(403).json({
                success: false,
                error: 'Cannot modify approved task without override permission'
            });
        }
        
        const updatedTask = dataStore.updateTask(req.params.id, req.body);
        
        res.json({
            success: true,
            data: updatedTask
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/tasks/:id/complete - Mark task as complete (REQ 73)
router.post('/:id/complete', (req, res) => {
    try {
        const { userId, userName } = req.body;
        
        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: userId'
            });
        }
        
        const task = dataStore.getTaskById(req.params.id);
        if (!task) {
            return res.status(404).json({ success: false, error: 'Task not found' });
        }
        
        const completedTask = dataStore.completeTask(req.params.id, userId, userName);
        
        // Get issue and send in-app notification to issue owner
        const issue = dataStore.getIssueById(task.issueId);
        notifyTaskCompleted(completedTask, issue, userId, userName);
        
        res.json({
            success: true,
            data: completedTask
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/tasks/:id/reopen - Reopen a completed task (REQ 74)
router.post('/:id/reopen', (req, res) => {
    try {
        const { userId, userName, reason } = req.body;
        
        if (!userId || !reason) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: userId, reason'
            });
        }
        
        const task = dataStore.getTaskById(req.params.id);
        if (!task) {
            return res.status(404).json({ success: false, error: 'Task not found' });
        }
        
        if (task.status !== 'Completed') {
            return res.status(400).json({
                success: false,
                error: 'Task is not completed'
            });
        }
        
        const updatedTask = dataStore.updateTask(req.params.id, {
            status: 'In Progress',
            completedAt: null,
            completedBy: null,
            reopenedBy: userId,
            reopenedByName: userName,
            reopenedAt: new Date().toISOString(),
            reopenReason: reason
        });
        
        // Send in-app notification to task assignee (REQ 74)
        const issue = dataStore.getIssueById(task.issueId);
        notifyTaskReopened(updatedTask, issue, userId, userName, reason);
        
        res.json({
            success: true,
            data: updatedTask
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/tasks/:id/extension - Request date extension (REQ 43)
router.post('/:id/extension', (req, res) => {
    try {
        const { newDueDate, reason, requestedBy, requestedByName } = req.body;
        
        if (!newDueDate || !reason || !requestedBy) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: newDueDate, reason, requestedBy'
            });
        }
        
        const task = dataStore.getTaskById(req.params.id);
        if (!task) {
            return res.status(404).json({ success: false, error: 'Task not found' });
        }
        
        const extension = dataStore.requestDateExtension(
            req.params.id,
            newDueDate,
            reason,
            requestedBy,
            requestedByName
        );
        
        // Notify approvers (Issue Owner and QA)
        const issue = dataStore.getIssueById(task.issueId);
        const issueOwner = dataStore.getUserById(issue.issueOwnerId);
        const qaUsers = dataStore.getUsersByRole('QA');
        
        // Create notification for extension request
        const recipients = [issueOwner, ...qaUsers].filter(Boolean);
        // notificationService would handle this
        
        res.status(201).json({
            success: true,
            data: extension
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/tasks/:id/extension/:extensionId - Approve/reject date extension (REQ 43)
router.put('/:id/extension/:extensionId', (req, res) => {
    try {
        const { decision, comments, approvedBy, approvedByName } = req.body;
        
        if (!decision || !['Approved', 'Rejected'].includes(decision)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid decision. Must be Approved or Rejected'
            });
        }
        
        const task = dataStore.getTaskById(req.params.id);
        if (!task) {
            return res.status(404).json({ success: false, error: 'Task not found' });
        }
        
        const extension = task.dateExtensions.find(e => e.id === req.params.extensionId);
        if (!extension) {
            return res.status(404).json({ success: false, error: 'Extension request not found' });
        }
        
        extension.status = decision;
        extension.decision = decision;
        extension.comments = comments;
        extension.approvedBy = approvedBy;
        extension.approvedByName = approvedByName;
        extension.approvedAt = new Date().toISOString();
        
        // If approved, update the task due date
        if (decision === 'Approved') {
            dataStore.updateTask(req.params.id, { dueDate: extension.requestedDueDate });
        }
        
        res.json({
            success: true,
            data: extension
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/tasks/:id/link - Link task to additional issues (REQ 124)
router.post('/:id/link', (req, res) => {
    try {
        const { issueIds } = req.body;
        
        if (!issueIds || !Array.isArray(issueIds)) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: issueIds (array)'
            });
        }
        
        const task = dataStore.linkTaskToIssues(req.params.id, issueIds);
        
        if (!task) {
            return res.status(404).json({ success: false, error: 'Task not found' });
        }
        
        res.json({
            success: true,
            data: task
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/tasks/:id/approve - Approve task at task level (REQ 83)
router.post('/:id/approve', (req, res) => {
    try {
        const { approvedBy, approvedByName, comments } = req.body;
        
        if (!approvedBy) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: approvedBy'
            });
        }
        
        const task = dataStore.getTaskById(req.params.id);
        if (!task) {
            return res.status(404).json({ success: false, error: 'Task not found' });
        }
        
        const updatedTask = dataStore.updateTask(req.params.id, {
            approvalStatus: 'Approved',
            approvedBy,
            approvedByName,
            approvedAt: new Date().toISOString(),
            approvalComments: comments
        });
        
        // If credit memo or refund task, notify AR (REQ 139)
        if (['Credit Memo', 'Refund'].includes(task.taskType)) {
            const arUsers = dataStore.getUsersByRole('AR');
            const issue = dataStore.getIssueById(task.issueId);
            if (task.taskType === 'Credit Memo') {
                notificationService.notifyCreditMemoReady(updatedTask, issue, arUsers);
            } else {
                notificationService.notifyRefundReady(updatedTask, issue, arUsers);
            }
        }
        
        res.json({
            success: true,
            data: updatedTask
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/tasks/overdue - Get all overdue tasks
router.get('/status/overdue', (req, res) => {
    try {
        const tasks = dataStore.getOverdueTasks();
        res.json({
            success: true,
            data: tasks,
            count: tasks.length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/tasks/due-soon/:days - Get tasks due soon
router.get('/status/due-soon/:days', (req, res) => {
    try {
        const days = parseInt(req.params.days) || 7;
        const tasks = dataStore.getTasksDueSoon(days);
        res.json({
            success: true,
            data: tasks,
            count: tasks.length,
            dueWithinDays: days
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/tasks/bulk-approve - Bulk approve tasks (REQ 59)
router.post('/bulk-approve', (req, res) => {
    try {
        const { taskIds, approvedBy, approvedByName, comments } = req.body;
        
        if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: taskIds (non-empty array)'
            });
        }
        
        const results = taskIds.map(taskId => {
            try {
                const task = dataStore.updateTask(taskId, {
                    approvalStatus: 'Approved',
                    approvedBy,
                    approvedByName,
                    approvedAt: new Date().toISOString(),
                    approvalComments: comments
                });
                return { taskId, success: true };
            } catch (error) {
                return { taskId, success: false, error: error.message };
            }
        });
        
        res.json({
            success: true,
            data: results,
            approved: results.filter(r => r.success).length,
            failed: results.filter(r => !r.success).length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/tasks/validate-complete - Validate all tasks complete before sustain (REQ 135)
router.post('/validate-complete', (req, res) => {
    try {
        const { issueId } = req.body;
        
        if (!issueId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: issueId'
            });
        }
        
        const tasks = dataStore.getTasksByIssue(issueId);
        const incompleteTasks = tasks.filter(t => t.status !== 'Completed');
        const unapprovedTasks = tasks.filter(t => t.requiresApproval && t.approvalStatus !== 'Approved');
        
        const isValid = incompleteTasks.length === 0 && unapprovedTasks.length === 0;
        
        res.json({
            success: true,
            data: {
                isValid,
                totalTasks: tasks.length,
                completedTasks: tasks.length - incompleteTasks.length,
                incompleteTasks: incompleteTasks.map(t => ({ id: t.id, title: t.title, status: t.status })),
                unapprovedTasks: unapprovedTasks.map(t => ({ id: t.id, title: t.title }))
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
