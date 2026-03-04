/**
 * Lookups API Routes - Enhanced
 * Provides reference data (clients, engagements, users, etc.)
 * Implements requirements: REQ 5, 41, 50, 51, 91
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');

// GET /api/lookups/clients - Get all clients
router.get('/clients', (req, res) => {
    try {
        const { search } = req.query;
        let clients = dataStore.getClients();
        
        if (search) {
            clients = dataStore.searchClients(search);
        }
        
        res.json({
            success: true,
            data: clients
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/clients/:id - Get single client
router.get('/clients/:id', (req, res) => {
    try {
        const client = dataStore.getClientById(req.params.id);
        
        if (!client) {
            return res.status(404).json({ success: false, error: 'Client not found' });
        }
        
        res.json({
            success: true,
            data: client
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/engagements - Get all engagements
router.get('/engagements', (req, res) => {
    try {
        const { clientId } = req.query;
        let engagements = dataStore.getEngagements();
        
        if (clientId) {
            engagements = dataStore.getEngagementsByClient(clientId);
        }
        
        res.json({
            success: true,
            data: engagements
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/engagements/:id - Get single engagement
router.get('/engagements/:id', (req, res) => {
    try {
        const engagement = dataStore.getEngagementById(req.params.id);
        
        if (!engagement) {
            return res.status(404).json({ success: false, error: 'Engagement not found' });
        }
        
        res.json({
            success: true,
            data: engagement
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/users - Get all users
router.get('/users', (req, res) => {
    try {
        const { role, division, practice } = req.query;
        let users = dataStore.getUsers();
        
        if (role) {
            users = dataStore.getUsersByRole(role);
        }
        if (division) {
            users = users.filter(u => u.division === division);
        }
        if (practice) {
            users = users.filter(u => u.practiceArea === practice);
        }
        
        res.json({
            success: true,
            data: users
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/users/:id - Get single user
router.get('/users/:id', (req, res) => {
    try {
        const user = dataStore.getUserById(req.params.id);
        
        if (!user) {
            return res.status(404).json({ success: false, error: 'User not found' });
        }
        
        res.json({
            success: true,
            data: user
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/users/:id/hierarchy - Get user's manager hierarchy (REQ 138)
router.get('/users/:id/hierarchy', (req, res) => {
    try {
        const hierarchy = dataStore.getUserHierarchy(req.params.id);
        res.json({
            success: true,
            data: hierarchy
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/divisions - Get all divisions
router.get('/divisions', (req, res) => {
    try {
        const divisions = dataStore.getDivisions();
        res.json({
            success: true,
            data: divisions
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/practice-areas - Get all practice areas
router.get('/practice-areas', (req, res) => {
    try {
        const practiceAreas = dataStore.getPracticeAreas();
        res.json({
            success: true,
            data: practiceAreas
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/risk-ratings - Get risk rating options (REQ 51)
router.get('/risk-ratings', (req, res) => {
    try {
        const riskRatings = dataStore.getRiskRatings();
        res.json({
            success: true,
            data: riskRatings
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/root-cause-categories - Get root cause categories (REQ 50)
router.get('/root-cause-categories', (req, res) => {
    try {
        const categories = dataStore.getRootCauseCategories();
        res.json({
            success: true,
            data: categories
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/task-types - Get task type options (REQ 31, 41)
router.get('/task-types', (req, res) => {
    try {
        const taskTypes = dataStore.getTaskTypes();
        res.json({
            success: true,
            data: taskTypes
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/approval-types - Get approval type options
router.get('/approval-types', (req, res) => {
    try {
        const approvalTypes = dataStore.getApprovalTypes();
        res.json({
            success: true,
            data: approvalTypes
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/mitigation-types - Get mitigation type options (REQ 116)
router.get('/mitigation-types', (req, res) => {
    try {
        const mitigationTypes = dataStore.getMitigationTypes();
        res.json({
            success: true,
            data: mitigationTypes
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/role-permissions - Get role permissions (REQ 91)
router.get('/role-permissions', (req, res) => {
    try {
        const { role } = req.query;
        
        if (role) {
            const permissions = dataStore.getRolePermissions(role);
            return res.json({
                success: true,
                data: { role, permissions }
            });
        }
        
        // Return all roles and permissions
        const roles = ['System Admin', 'QA Admin', 'Team Member', 'Reporter'];
        const allPermissions = roles.map(r => ({
            role: r,
            permissions: dataStore.getRolePermissions(r)
        }));
        
        res.json({
            success: true,
            data: allPermissions
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/issue-types - Get issue type options (REQ 5)
router.get('/issue-types', (req, res) => {
    res.json({
        success: true,
        data: [
            { 
                value: 'service_delivery', 
                label: 'Service Delivery', 
                description: 'Issues related to client engagements',
                requiresClient: true,
                requiresEngagement: true
            },
            { 
                value: 'gss', 
                label: 'Global Shared Services', 
                description: 'Issues from GSS operations',
                requiresClient: false,
                requiresEngagement: false
            },
            { 
                value: 'tax_com', 
                label: 'tax.com', 
                description: 'Issues related to tax.com platform',
                requiresClient: false,
                requiresEngagement: false
            },
            {
                value: 'opportunity',
                label: 'Opportunity',
                description: 'Positive outcomes or improvements identified',
                requiresClient: false,
                requiresEngagement: false
            }
        ]
    });
});

// GET /api/lookups/workflow-stages - Get workflow stage configuration
router.get('/workflow-stages', (req, res) => {
    res.json({
        success: true,
        data: [
            { id: 'submitted', name: 'Submitted', order: 1, requiresApproval: false },
            { id: 'intake', name: 'Intake/Triage', order: 2, requiresApproval: false },
            { id: 'investigation', name: 'Investigation', order: 3, requiresApproval: false },
            { id: 'rca', name: 'Root Cause Analysis', order: 4, requiresApproval: true },
            { id: 'remediate', name: 'Remediation', order: 5, requiresApproval: true },
            { id: 'sustain', name: 'Sustainability Testing', order: 6, requiresApproval: false },
            { id: 'closure', name: 'Closure', order: 7, requiresApproval: true },
            { id: 'resolved', name: 'Resolved', order: 8, requiresApproval: false }
        ]
    });
});

// GET /api/lookups/statuses - Get status options
router.get('/statuses', (req, res) => {
    res.json({
        success: true,
        data: [
            'Submitted',
            'Triage',
            'Investigation',
            'QA Review',
            'RCA',
            'Legal Review',
            'Remediation',
            'Sustainability Testing',
            'Pending Closure',
            'Resolved',
            'Cancelled'
        ]
    });
});

// GET /api/lookups/notification-types - Get notification types
router.get('/notification-types', (req, res) => {
    res.json({
        success: true,
        data: [
            { type: 'issue_created', label: 'Issue Created', channel: ['app', 'email'] },
            { type: 'issue_urgent', label: 'Urgent Issue', channel: ['app', 'email'] },
            { type: 'task_assigned', label: 'Task Assigned', channel: ['app', 'email'] },
            { type: 'task_due_reminder', label: 'Task Due Reminder', channel: ['app', 'email'] },
            { type: 'task_overdue', label: 'Task Overdue', channel: ['app', 'email'] },
            { type: 'approval_required', label: 'Approval Required', channel: ['app', 'email'] },
            { type: 'user_mentioned', label: 'User Mentioned', channel: ['app', 'email'] },
            { type: 'status_change', label: 'Status Change', channel: ['app'] },
            { type: 'comment_added', label: 'Comment Added', channel: ['app'] }
        ]
    });
});

// GET /api/lookups/doa-thresholds - Get Delegation of Authority thresholds (REQ 79)
router.get('/doa-thresholds', (req, res) => {
    res.json({
        success: true,
        data: {
            creditMemo: [
                { maxAmount: 5000, approvers: ['CP/EP'] },
                { maxAmount: 25000, approvers: ['CP/EP', 'EM'] },
                { maxAmount: 100000, approvers: ['CP/EP', 'EM', 'Principal'] },
                { maxAmount: Infinity, approvers: ['CP/EP', 'EM', 'Principal', 'Division Leader'] }
            ],
            refund: [
                { maxAmount: 10000, approvers: ['CP/EP'] },
                { maxAmount: 50000, approvers: ['CP/EP', 'EM'] },
                { maxAmount: 250000, approvers: ['CP/EP', 'EM', 'Principal'] },
                { maxAmount: Infinity, approvers: ['CP/EP', 'EM', 'Principal', 'Division Leader', 'CFO'] }
            ]
        }
    });
});

// GET /api/lookups/regions - Get region options
router.get('/regions', (req, res) => {
    res.json({
        success: true,
        data: ['North America', 'Europe', 'Asia Pacific', 'Latin America']
    });
});

// GET /api/lookups/offices - Get office locations
router.get('/offices', (req, res) => {
    res.json({
        success: true,
        data: [
            { code: 'DAL', name: 'Dallas', region: 'North America' },
            { code: 'NYC', name: 'New York', region: 'North America' },
            { code: 'CHI', name: 'Chicago', region: 'North America' },
            { code: 'LON', name: 'London', region: 'Europe' },
            { code: 'SYD', name: 'Sydney', region: 'Asia Pacific' }
        ]
    });
});

module.exports = router;
