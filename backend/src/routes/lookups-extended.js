/**
 * Lookups & External Integrations API Routes
 * Extended with Business Hierarchy (REQ 142-143)
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const integrations = require('../services/externalIntegrations');

// ============================================
// EXISTINGBASIC LOOKUPS
// ============================================

// GET /api/lookups/clients
router.get('/clients', (req, res) => {
    try {
        const clients = dataStore.getClients();
        res.json({ success: true, data: clients });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/engagements
router.get('/engagements', (req, res) => {
    try {
        const { clientId } = req.query;
        let engagements = clientId  
            ? dataStore.getEngagementsByClient(clientId)
            : dataStore.getEngagements();
        res.json({ success: true, data: engagements });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/users
router.get('/users', (req, res) => {
    try {
        const { role } = req.query;
        let users = role 
            ? dataStore.getUsersByRole(role)
            : dataStore.getUsers();
        res.json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/divisions
router.get('/divisions', (req, res) => {
    try {
        const divisions = dataStore.getDivisions();
        res.json({ success: true, data: divisions });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/practice-areas
router.get('/practice-areas', (req, res) => {
    try {
        const practiceAreas = dataStore.getPracticeAreas();
        res.json({ success: true, data: practiceAreas });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/risk-ratings
router.get('/risk-ratings', (req, res) => {
    try {
        const riskRatings = dataStore.getRiskRatings();
        res.json({ success: true, data: riskRatings });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/issue-types
router.get('/issue-types', (req, res) => {
    try {
        const issueTypes = dataStore.getIssueTypes();
        res.json({ success: true, data: issueTypes });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/root-cause-categories
router.get('/root-cause-categories', (req, res) => {
    try {
        const categories = dataStore.getRootCauseCategories();
        res.json({ success: true, data: categories });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// EXTERNAL INTEGRATIONS (REQ 92-96)
// ============================================

// GET /api/lookups/workday/employees - Get all employees from Workday (REQ 93)
router.get('/workday/employees', (req, res) => {
    try {
        const { search } = req.query;
        let employees;
        if (search) {
            employees = integrations.Workday.searchEmployees(search);
        } else {
            employees = integrations.Workday.getAllEmployees();
        }
        res.json({ 
            success: true, 
            data: employees,
            source: 'Workday'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/workday/employee/:userId - Get single employee (REQ 93)
router.get('/workday/employee/:userId', (req, res) => {
    try {
        const employee = integrations.Workday.getEmployee(req.params.userId);
        if (!employee) {
            return res.status(404).json({ 
                success: false, 
                error: 'Employee not found in Workday'
            });
        }
        res.json({ 
            success: true, 
            data: employee,
            source: 'Workday'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/workday/org-hierarchy - Get org hierarchy (REQ 142)
router.get('/workday/org-hierarchy', (req, res) => {
    try {
        const hierarchy = integrations.Workday.getOrgHierarchy();
        res.json({ 
            success: true, 
            data: hierarchy,
            source: 'Workday'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/workday/management-chain/:userId - Get management escalation chain (REQ 78)
router.get('/workday/management-chain/:userId', (req, res) => {
    try {
        const chain = integrations.Workday.getManagementChain(req.params.userId);
        res.json({ 
            success: true, 
            data: chain,
            source: 'Workday'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/salesforce/client/:clientId - Get client from Salesforce (REQ 92)
router.get('/salesforce/client/:clientId', (req, res) => {
    try {
        const client = integrations.Salesforce.getClient(req.params.clientId);
        if (!client) {
            return res.status(404).json({ 
                success: false, 
                error: 'Client not found in Salesforce'
            });
        }
        res.json({ 
            success: true, 
            data: client,
            source: 'Salesforce'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/salesforce/engagement/:engagementId - Get engagement from Salesforce (REQ 92)
router.get('/salesforce/engagement/:engagementId', (req, res) => {
    try {
        const engagement = integrations.Salesforce.getEngagement(req.params.engagementId);
        if (!engagement) {
            return res.status(404).json({ 
                success: false, 
                error: 'Engagement not found in Salesforce'
            });
        }
        res.json({ 
            success: true, 
            data: engagement,
            source: 'Salesforce'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/salesforce/acquisition/:clientId - Get acquisition info (REQ 91)
router.get('/salesforce/acquisition/:clientId', (req, res) => {
    try {
        const acquisitionInfo = integrations.Salesforce.getAcquisitionInfo(req.params.clientId);
        res.json({ 
            success: true, 
            data: acquisitionInfo,
            isFromAcquisition: !!acquisitionInfo,
            source: 'Salesforce'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/salesforce/clients - Search clients (REQ 92)
router.get('/salesforce/clients', (req, res) => {
    try {
        const { search } = req.query;
        const clients = search 
            ? integrations.Salesforce.searchClients(search)
            : integrations.Salesforce.getClient();
        res.json({ 
            success: true, 
            data: clients || [],
            source: 'Salesforce'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/lookups/workday/submit-approval - Submit approval to Workday (REQ 94-95)
router.post('/workday/submit-approval', async (req, res) => {
    try {
        const result = await integrations.Workday.submitApprovalRequest(req.body);
        res.json({ 
            success: true, 
            data: result,
            source: 'Workday'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/workday/approval-status/:requestId - Get Workday approval status (REQ 95)
router.get('/workday/approval-status/:requestId', async (req, res) => {
    try {
        const status = await integrations.Workday.getApprovalStatus(req.params.requestId);
        res.json({ 
            success: true, 
            data: status,
            source: 'Workday'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ============================================
// BUSINESS HIERARCHY (REQ 142-143)
// ============================================

// GET /api/lookups/business-hierarchy - Get complete business hierarchy
router.get('/business-hierarchy', (req, res) => {
    try {
        const hierarchy = integrations.Workday.getOrgHierarchy();
        
        // Transform into a more usable format
        const businessHierarchy = {
            divisions: hierarchy.divisions.map(div => ({
                ...div,
                parent: 'Corporate',
                level: 1
            })),
            practiceAreas: dataStore.getPracticeAreas().map(pa => ({
                id: `PA-${pa.replace(/\s+/g, '-')}`,
                name: pa,
                parent: pa.includes('Property') ? 'DIV001' : 
                       pa.includes('Income') ? 'DIV002' :
                       pa.includes('Sales') ? 'DIV003' :
                       pa.includes('Tax Credits') ? 'DIV004' : 'DIV005',
                level: 2
            })),
            departments: [
                { id: 'DEPT001', name: 'Quality Assurance', parent: 'Corporate', level: 1 },
                { id: 'DEPT002', name: 'Legal', parent: 'Corporate', level: 1 },
                { id: 'DEPT003', name: 'Finance', parent: 'Corporate', level: 1 },
                { id: 'DEPT004', name: 'IT', parent: 'Corporate', level: 1 }
            ],
            products: [
                { id: 'PROD001', name: 'Property Tax Consulting', practiceArea: 'Property Tax' },
                { id: 'PROD002', name: 'Tax Compliance', practiceArea: 'All' },
                { id: 'PROD003', name: 'R&D Tax Credits', practiceArea: 'Tax Credits & Incentives' },
                { id: 'PROD004', name: 'Sales Tax Recovery', practiceArea: 'Sales Tax' }
            ]
        };
        
        res.json({ 
            success: true, 
            data: businessHierarchy
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/lookups/business-partners/:issueId - Get business partners for issue (REQ 18)
router.get('/business-partners/:issueId', (req, res) => {
    try {
        const issue = dataStore.getIssueById(req.params.issueId);
        if (!issue) {
            return res.status(404).json({ 
                success: false, 
                error: 'Issue not found'
            });
        }
        
        // Collect all stakeholders
        const partners = [];
        
        if (issue.reporterId) {
            const reporter = dataStore.getUserById(issue.reporterId);
            if (reporter) partners.push({ role: 'Reporter', ...reporter });
        }
        
        if (issue.issueOwnerId) {
            const owner = dataStore.getUserById(issue.issueOwnerId);
            if (owner) partners.push({ role: 'Issue Owner', ...owner });
        }
        
        if (issue.cpId) {
            const cp = dataStore.getUserById(issue.cpId);
            if (cp) partners.push({ role: 'Client Principal', ...cp });
        }
        
        if (issue.epId) {
            const ep = dataStore.getUserById(issue.epId);
            if (ep) partners.push({ role: 'Engagement Principal', ...ep });
        }
        
        if (issue.emId) {
            const em = dataStore.getUserById(issue.emId);
            if (em) partners.push({ role: 'Engagement Manager', ...em });
        }
        
        if (issue.teamMemberResponsible) {
            const tmr = dataStore.getUserById(issue.teamMemberResponsible);
            if (tmr) partners.push({ role: 'Team Member Responsible', ...tmr });
        }
        
        // Get task assignees
        const tasks = dataStore.getTasksByIssue(req.params.issueId);
        const uniqueAssignees = new Set();
        tasks.forEach(task => {
            if (task.assigneeId && !uniqueAssignees.has(task.assigneeId)) {
                uniqueAssignees.add(task.assigneeId);
                const assignee = dataStore.getUserById(task.assigneeId);
                if (assignee) partners.push({ 
                    role: task.taskType || 'Task Assignee', 
                    ...assignee 
                });
            }
        });
        
        res.json({ 
            success: true, 
            data: partners
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
