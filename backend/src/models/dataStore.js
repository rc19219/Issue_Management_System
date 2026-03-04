const { v4: uuidv4 } = require('uuid');

// ============================================
// IN-MEMORY DATA STORE (Replace with DB later)
// ============================================

// Lookup Data (Mock Salesforce data)
const clients = [
    { id: 'CL001', name: 'Acme Corporation', industry: 'Manufacturing', location: 'Dallas, TX' },
    { id: 'CL002', name: 'TechStart Inc', industry: 'Technology', location: 'Austin, TX' },
    { id: 'CL003', name: 'Global Retail Partners', industry: 'Retail', location: 'Chicago, IL' },
    { id: 'CL004', name: 'Energy Solutions LLC', industry: 'Energy', location: 'Houston, TX' },
    { id: 'CL005', name: 'Healthcare Systems Inc', industry: 'Healthcare', location: 'Atlanta, GA' },
    { id: 'CL006', name: 'Financial Services Group', industry: 'Finance', location: 'New York, NY' },
    { id: 'CL007', name: 'Midwest Manufacturing Co', industry: 'Manufacturing', location: 'Detroit, MI' },
    { id: 'CL008', name: 'Pacific Coast Hotels', industry: 'Hospitality', location: 'Los Angeles, CA' },
];

const engagements = [
    { id: 'ENG001', clientId: 'CL001', name: 'Property Tax Assessment 2025', practiceArea: 'Property Tax', status: 'Active' },
    { id: 'ENG002', clientId: 'CL001', name: 'Income Tax Compliance', practiceArea: 'Income Tax', status: 'Active' },
    { id: 'ENG003', clientId: 'CL002', name: 'R&D Tax Credit Study', practiceArea: 'Tax Credits', status: 'Active' },
    { id: 'ENG004', clientId: 'CL003', name: 'Sales Tax Recovery', practiceArea: 'Sales Tax', status: 'Active' },
    { id: 'ENG005', clientId: 'CL004', name: 'Energy Tax Incentives', practiceArea: 'Tax Credits', status: 'Active' },
    { id: 'ENG006', clientId: 'CL005', name: 'TCS Implementation', practiceArea: 'TCS', status: 'Active' },
    { id: 'ENG007', clientId: 'CL006', name: 'Transfer Pricing Study', practiceArea: 'Transfer Pricing', status: 'Active' },
    { id: 'ENG008', clientId: 'CL007', name: 'Property Tax Appeals', practiceArea: 'Property Tax', status: 'Active' },
];

const users = [
    { id: 'USR001', name: 'John Smith', email: 'john.smith@ryan.com', role: 'Reporter', division: 'Property Tax' },
    { id: 'USR002', name: 'Sarah Johnson', email: 'sarah.johnson@ryan.com', role: 'Issue Owner', division: 'Property Tax' },
    { id: 'USR003', name: 'Mike Davis', email: 'mike.davis@ryan.com', role: 'IM', division: 'Issues Management' },
    { id: 'USR004', name: 'Emily Chen', email: 'emily.chen@ryan.com', role: 'QA', division: 'Quality Assurance' },
    { id: 'USR005', name: 'Robert Wilson', email: 'robert.wilson@ryan.com', role: 'Legal', division: 'Legal' },
    { id: 'USR006', name: 'Lisa Anderson', email: 'lisa.anderson@ryan.com', role: 'AR', division: 'Accounts Receivable' },
    { id: 'USR007', name: 'David Brown', email: 'david.brown@ryan.com', role: 'Leadership', division: 'Executive' },
    { id: 'USR008', name: 'Jennifer Martinez', email: 'jennifer.martinez@ryan.com', role: 'Reporter', division: 'TCS' },
];

const divisions = [
    'Property Tax',
    'Income Tax',
    'Sales Tax',
    'Tax Credits',
    'TCS',
    'Transfer Pricing',
    'Global Shared Services',
    'tax.com'
];

const practiceAreas = [
    'Property Tax',
    'Income Tax',
    'Sales Tax',
    'Tax Credits & Incentives',
    'Transfer Pricing',
    'TCS',
    'Unclaimed Property',
    'VAT/GST'
];

// Issues Store
let issues = [
    {
        id: 'ISS-2026-00001',
        title: 'Incorrect property valuation calculation',
        description: 'Client property was assessed at $500K above actual value due to data entry error in the assessment system. This resulted in overpayment of property taxes.',
        issueType: 'service_delivery',
        riskRating: 'Moderate',
        financialExposure: 45000,
        reportingDivision: 'Property Tax',
        practiceArea: 'Property Tax',
        isEngagementBased: true,
        clientId: 'CL001',
        clientName: 'Acme Corporation',
        engagementId: 'ENG001',
        engagementName: 'Property Tax Assessment 2025',
        status: 'Investigation',
        currentStage: 'investigation',
        requiresRCA: true,
        requiresSustainabilityTesting: true,
        reporterId: 'USR001',
        reporterName: 'John Smith',
        issueOwnerId: 'USR002',
        issueOwnerName: 'Sarah Johnson',
        aiSuggestedCategory: 'Data Entry Error',
        aiSuggestedPriority: 'Moderate',
        aiSummary: 'Property valuation discrepancy requiring client refund and process review.',
        createdAt: '2026-02-20T10:30:00Z',
        updatedAt: '2026-02-25T14:15:00Z',
        resolvedAt: null
    },
    {
        id: 'ISS-2026-00002',
        title: 'Late filing penalty incurred',
        description: 'Tax return filed 3 days after deadline due to internal workflow delays. Client incurred $2,500 late filing penalty.',
        issueType: 'service_delivery',
        riskRating: 'Low',
        financialExposure: 2500,
        reportingDivision: 'Income Tax',
        practiceArea: 'Income Tax',
        isEngagementBased: true,
        clientId: 'CL002',
        clientName: 'TechStart Inc',
        engagementId: 'ENG003',
        engagementName: 'R&D Tax Credit Study',
        status: 'QA Review',
        currentStage: 'qa_review',
        requiresRCA: false,
        requiresSustainabilityTesting: false,
        reporterId: 'USR008',
        reporterName: 'Jennifer Martinez',
        issueOwnerId: 'USR002',
        issueOwnerName: 'Sarah Johnson',
        aiSuggestedCategory: 'Process Delay',
        aiSuggestedPriority: 'Low',
        aiSummary: 'Minor filing delay with limited financial impact.',
        createdAt: '2026-02-22T09:00:00Z',
        updatedAt: '2026-02-26T11:30:00Z',
        resolvedAt: null
    },
    {
        id: 'ISS-2026-00003',
        title: 'Material calculation error in tax credit',
        description: 'R&D tax credit calculation contained material error affecting $180K in claimed credits. Error discovered during IRS audit preparation.',
        issueType: 'service_delivery',
        riskRating: 'High',
        financialExposure: 180000,
        reportingDivision: 'Tax Credits',
        practiceArea: 'Tax Credits & Incentives',
        isEngagementBased: true,
        clientId: 'CL004',
        clientName: 'Energy Solutions LLC',
        engagementId: 'ENG005',
        engagementName: 'Energy Tax Incentives',
        status: 'RCA',
        currentStage: 'rca',
        requiresRCA: true,
        requiresSustainabilityTesting: true,
        reporterId: 'USR001',
        reporterName: 'John Smith',
        issueOwnerId: 'USR002',
        issueOwnerName: 'Sarah Johnson',
        aiSuggestedCategory: 'Calculation Error',
        aiSuggestedPriority: 'High',
        aiSummary: 'Significant tax credit calculation error requiring immediate remediation and client notification.',
        createdAt: '2026-02-18T15:45:00Z',
        updatedAt: '2026-02-27T09:00:00Z',
        resolvedAt: null
    },
    {
        id: 'ISS-2026-00004',
        title: 'GSS Portal downtime affected reporting',
        description: 'GSS portal experienced 4-hour downtime during critical reporting period, preventing 12 clients from accessing their reports.',
        issueType: 'gss',
        riskRating: 'Low',
        financialExposure: 0,
        reportingDivision: 'Global Shared Services',
        practiceArea: null,
        isEngagementBased: false,
        clientId: null,
        clientName: null,
        engagementId: null,
        engagementName: null,
        status: 'Resolved',
        currentStage: 'resolved',
        requiresRCA: false,
        requiresSustainabilityTesting: false,
        reporterId: 'USR003',
        reporterName: 'Mike Davis',
        issueOwnerId: 'USR003',
        issueOwnerName: 'Mike Davis',
        aiSuggestedCategory: 'System Outage',
        aiSuggestedPriority: 'Low',
        aiSummary: 'Temporary system outage with no financial impact.',
        createdAt: '2026-02-15T08:00:00Z',
        updatedAt: '2026-02-15T16:00:00Z',
        resolvedAt: '2026-02-15T16:00:00Z'
    },
    {
        id: 'ISS-2026-00005',
        title: 'Property tax exemption missed',
        description: 'Failed to apply for manufacturing exemption on new equipment, resulting in $85K in unnecessary property tax payments.',
        issueType: 'service_delivery',
        riskRating: 'High',
        financialExposure: 85000,
        reportingDivision: 'Property Tax',
        practiceArea: 'Property Tax',
        isEngagementBased: true,
        clientId: 'CL007',
        clientName: 'Midwest Manufacturing Co',
        engagementId: 'ENG008',
        engagementName: 'Property Tax Appeals',
        status: 'Legal Review',
        currentStage: 'legal_review',
        requiresRCA: true,
        requiresSustainabilityTesting: true,
        reporterId: 'USR001',
        reporterName: 'John Smith',
        issueOwnerId: 'USR002',
        issueOwnerName: 'Sarah Johnson',
        aiSuggestedCategory: 'Missed Opportunity',
        aiSuggestedPriority: 'High',
        aiSummary: 'Exemption deadline missed requiring legal review for recovery options.',
        createdAt: '2026-02-10T14:00:00Z',
        updatedAt: '2026-02-26T10:00:00Z',
        resolvedAt: null
    }
];

// Workflow history
let workflowHistory = [
    { id: uuidv4(), issueId: 'ISS-2026-00001', stage: 'submitted', action: 'Created', performedBy: 'USR001', performedByName: 'John Smith', timestamp: '2026-02-20T10:30:00Z', comments: 'Initial submission' },
    { id: uuidv4(), issueId: 'ISS-2026-00001', stage: 'triage', action: 'Triaged', performedBy: 'USR003', performedByName: 'Mike Davis', timestamp: '2026-02-20T11:00:00Z', comments: 'Assigned to Property Tax team' },
    { id: uuidv4(), issueId: 'ISS-2026-00001', stage: 'investigation', action: 'Started Investigation', performedBy: 'USR002', performedByName: 'Sarah Johnson', timestamp: '2026-02-21T09:00:00Z', comments: 'Reviewing calculation details' },
];

// RCA records
let rcaRecords = [];

// Approvals
let approvals = [];

// Audit log
let auditLog = [];

// ============================================
// DATA ACCESS FUNCTIONS
// ============================================

const dataStore = {
    // Clients
    getClients: () => clients,
    getClientById: (id) => clients.find(c => c.id === id),
    searchClients: (query) => clients.filter(c => 
        c.name.toLowerCase().includes(query.toLowerCase())
    ),

    // Engagements
    getEngagements: () => engagements,
    getEngagementById: (id) => engagements.find(e => e.id === id),
    getEngagementsByClient: (clientId) => engagements.filter(e => e.clientId === clientId),

    // Users
    getUsers: () => users,
    getUserById: (id) => users.find(u => u.id === id),
    getUsersByRole: (role) => users.filter(u => u.role === role),

    // Divisions & Practice Areas
    getDivisions: () => divisions,
    getPracticeAreas: () => practiceAreas,

    // Issues
    getIssues: () => issues,
    getIssueById: (id) => issues.find(i => i.id === id),
    createIssue: (issue) => {
        const newIssue = {
            ...issue,
            id: `ISS-2026-${String(issues.length + 1).padStart(5, '0')}`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            status: 'Submitted',
            currentStage: 'submitted'
        };
        issues.push(newIssue);
        
        // Add to workflow history
        workflowHistory.push({
            id: uuidv4(),
            issueId: newIssue.id,
            stage: 'submitted',
            action: 'Created',
            performedBy: newIssue.reporterId,
            performedByName: newIssue.reporterName,
            timestamp: newIssue.createdAt,
            comments: 'Initial submission'
        });
        
        return newIssue;
    },
    updateIssue: (id, updates) => {
        const index = issues.findIndex(i => i.id === id);
        if (index !== -1) {
            issues[index] = { 
                ...issues[index], 
                ...updates, 
                updatedAt: new Date().toISOString() 
            };
            return issues[index];
        }
        return null;
    },

    // Workflow History
    getWorkflowHistory: (issueId) => workflowHistory.filter(w => w.issueId === issueId),
    addWorkflowEntry: (entry) => {
        const newEntry = {
            ...entry,
            id: uuidv4(),
            timestamp: new Date().toISOString()
        };
        workflowHistory.push(newEntry);
        return newEntry;
    },

    // RCA
    getRCAByIssueId: (issueId) => rcaRecords.find(r => r.issueId === issueId),
    createRCA: (rca) => {
        const newRCA = {
            ...rca,
            id: uuidv4(),
            createdAt: new Date().toISOString()
        };
        rcaRecords.push(newRCA);
        return newRCA;
    },

    // Approvals
    getApprovals: () => approvals,
    getApprovalById: (id) => approvals.find(a => a.id === id),
    getApprovalsByIssueId: (issueId) => approvals.filter(a => a.issueId === issueId),
    createApproval: (approval) => {
        const newApproval = {
            ...approval,
            id: uuidv4(),
            createdAt: new Date().toISOString(),
            status: 'Pending'
        };
        approvals.push(newApproval);
        return newApproval;
    },
    updateApproval: (id, updates) => {
        const index = approvals.findIndex(a => a.id === id);
        if (index !== -1) {
            approvals[index] = { ...approvals[index], ...updates };
            return approvals[index];
        }
        return null;
    },

    // Audit Log
    addAuditEntry: (entry) => {
        auditLog.push({
            ...entry,
            id: uuidv4(),
            timestamp: new Date().toISOString()
        });
    },
    getAuditLog: (issueId) => auditLog.filter(a => a.issueId === issueId)
};

module.exports = dataStore;
