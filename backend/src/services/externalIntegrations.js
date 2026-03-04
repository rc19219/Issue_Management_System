/**
 * External Integrations Service
 * Mock implementations for REQ 92-96
 * 
 * Integrations:
 * - Workday (Employee data, approval workflows)
 * - Salesforce (Client/Engagement data, acquisition data)
 * - Office 365 (Calendar, email)
 * - FACT (Financial data)
 * - CDS (Client data system)
 * - RIBS (Reporting system)
 * - Active Directory (User/org hierarchy)
 * - Zendesk (Ticketing)
 * - PagerDuty (Incident management)
 */

const { v4: uuidv4 } = require('uuid');

// ============================================
// WORKDAY INTEGRATION (REQ 93-95)
// ============================================

const workdayEmployees = [
    {
        employeeId: 'EMP001',
        userId: 'USR001',
        name: 'John Smith',
        email: 'john.smith@ryan.com',
        jobTitle: 'Senior Tax Consultant',
        department: 'Property Tax',
        division: 'Property Tax',
        practiceArea: 'Property Tax',
        office: 'Dallas, TX',
        manager: 'USR007',
        status: 'Active',
        hireDate: '2020-01-15',
        roles: ['Reporter']
    },
    {
        employeeId: 'EMP002',
        userId: 'USR002',
        name: 'Sarah Johnson',
        email: 'sarah.johnson@ryan.com',
        jobTitle: 'Engagement Manager',
        department: 'Property Tax',
        division: 'Property Tax',
        practiceArea: 'Property Tax',
        office: 'Dallas, TX',
        manager: 'USR007',
        status: 'Active',
        hireDate: '2019-03-10',
        roles: ['Issue Owner', 'EM']
    },
    {
        employeeId: 'EMP003',
        userId: 'USR003',
        name: 'Mike Davis',
        email: 'mike.davis@ryan.com',
        jobTitle: 'Issues Manager',
        department: 'Quality Assurance',
        division: 'Corporate',
        practiceArea: 'All',
        office: 'Dallas, TX',
        manager: 'USR007',
        status: 'Active',
        hireDate: '2018-06-20',
        roles: ['Issues Manager']
    },
    {
        employeeId: 'EMP004',
        userId: 'USR004',
        name: 'Emily Chen',
        email: 'emily.chen@ryan.com',
        jobTitle: 'Quality Assurance Analyst',
        department: 'Quality Assurance',
        division: 'Corporate',
        practiceArea: 'All',
        office: 'Chicago, IL',
        manager: 'USR003',
        status: 'Active',
        hireDate: '2021-02-01',
        roles: ['QA']
    },
    {
        employeeId: 'EMP005',
        userId: 'USR005',
        name: 'Robert Wilson',
        email: 'robert.wilson@ryan.com',
        jobTitle: 'Legal Counsel',
        department: 'Legal',
        division: 'Corporate',
        practiceArea: 'All',
        office: 'Dallas, TX',
        manager: null,
        status: 'Active',
        hireDate: '2017-09-15',
        roles: ['Legal']
    },
    {
        employeeId: 'EMP006',
        userId: 'USR006',
        name: 'Lisa Anderson',
        email: 'lisa.anderson@ryan.com',
        jobTitle: 'Accounts Receivable Manager',
        department: 'Finance',
        division: 'Corporate',
        practiceArea: 'All',
        office: 'Atlanta, GA',
        manager: null,
        status: 'Active',
        hireDate: '2019-11-01',
        roles: ['AR']
    },
    {
        employeeId: 'EMP007',
        userId: 'USR007',
        name: 'David Brown',
        email: 'david.brown@ryan.com',
        jobTitle: 'Vice Practice Leader',
        department: 'Property Tax',
        division: 'Property Tax',
        practiceArea: 'Property Tax',
        office: 'Dallas, TX',
        manager: null,
        status: 'Active',
        hireDate: '2015-01-10',
        roles: ['Leadership', 'VPL']
    },
    {
        employeeId: 'EMP008',
        userId: 'USR008',
        name: 'Jennifer Martinez',
        email: 'jennifer.martinez@ryan.com',
        jobTitle: 'Tax Manager',
        department: 'Income Tax',
        division: 'Income Tax',
        practiceArea: 'Income Tax',
        office: 'Austin, TX',
        manager: 'USR007',
        status: 'Active',
        hireDate: '2020-05-15',
        roles: ['Reporter', 'EM']
    }
];

const workdayOrgHierarchy = {
    ceo: {
        employeeId: 'EMP100',
        name: 'G. Brint Ryan',
        title: 'CEO & President',
        email: 'brint.ryan@ryan.com',
        reports: ['EMP101', 'EMP102', 'EMP103']
    },
    coo: {
        employeeId: 'EMP101',
        name: 'Ginny Kissling',
        title: 'COO',
        email: 'ginny.kissling@ryan.com',
        reportsTo: 'EMP100',
        reports: ['EMP007']
    },
    divisions: [
        {
            id: 'DIV001',
            name: 'Property Tax',
            president: 'EMP102',
            practiceLeaders: ['EMP007'],
            vicePracticeLeaders: ['EMP007'],
            offices: ['Dallas, TX', 'Chicago, IL', 'New York, NY'],
            employeeCount: 450
        },
        {
            id: 'DIV002',
            name: 'Income Tax',
            president: 'EMP103',
            practiceLeaders: [],
            vicePracticeLeaders: [],
            offices: ['Austin, TX', 'Atlanta, GA', 'Boston, MA'],
            employeeCount: 280
        },
        {
            id: 'DIV003',
            name: 'Sales Tax',
            president: 'EMP104',
            practiceLeaders: [],
            vicePracticeLeaders: [],
            offices: ['Dallas, TX', 'Los Angeles, CA'],
            employeeCount: 320
        },
        {
            id: 'DIV004',
            name: 'Tax Credits & Incentives',
            president: 'EMP105',
            practiceLeaders: [],
            vicePracticeLeaders: [],
            offices: ['Dallas, TX', 'Chicago, IL', 'San Francisco, CA'],
            employeeCount: 180
        },
        {
            id: 'DIV005',
            name: 'TCS (Tax Compliance Services)',
            president: 'EMP106',
            practiceLeaders: [],
            vicePracticeLeaders: [],
            offices: ['Phoenix, AZ', 'Seattle, WA'],
            employeeCount: 150
        }
    ]
};

const Workday = {
    /**
     * Get employee by user ID (REQ 93)
     */
    getEmployee: (userId) => {
        return workdayEmployees.find(e => e.userId === userId);
    },

    /**
     * Get all active employees (REQ 93)
     */
    getAllEmployees: () => {
        return workdayEmployees.filter(e => e.status === 'Active');
    },

    /**
     * Search employees (REQ 93)
     */
    searchEmployees: (query) => {
        const q = query.toLowerCase();
        return workdayEmployees.filter(e => 
            e.name.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            e.department.toLowerCase().includes(q)
        );
    },

    /**
     * Get organization hierarchy (REQ 142)
     */
    getOrgHierarchy: () => {
        return workdayOrgHierarchy;
    },

    /**
     * Get employee's manager chain (REQ 78 - escalation)
     */
    getManagementChain: (userId) => {
        const chain = [];
        let currentEmployee = workdayEmployees.find(e => e.userId === userId);
        
        while (currentEmployee && currentEmployee.manager) {
            const manager = workdayEmployees.find(e => e.userId === currentEmployee.manager);
            if (manager) {
                chain.push(manager);
                currentEmployee = manager;
            } else {
                break;
            }
        }
        
        return chain;
    },

    /**
     * Submit approval request to Workday (REQ 94-95)
     */
    submitApprovalRequest: async (approvalData) => {
        // Mock approval submission
        return {
            success: true,
            workdayRequestId: `WD-${uuidv4()}`,
            status: 'Pending',
            submittedAt: new Date().toISOString(),
            message: 'Approval request submitted to Workday successfully'
        };
    },

    /**
     * Get approval status from Workday (REQ 95)
     */
    getApprovalStatus: async (workdayRequestId) => {
        // Mock approval status
        return {
            requestId: workdayRequestId,
            status: 'Approved',
            approvedBy: 'USR007',
            approvedAt: new Date().toISOString(),
            comments: 'Approved via Workday workflow'
        };
    }
};

// ============================================
// SALESFORCE INTEGRATION (REQ 92)
// ============================================

const salesforceClients = [
    {
        id: 'SF-CL001',
        externalId: 'CL001',
        name: 'Acme Corporation',
        industry: 'Manufacturing',
        revenue: 500000000,
        headquarters: 'Dallas, TX',
        accountOwner: 'USR007',
        status: 'Active',
        tier: 'Enterprise',
        acquisitionInfo: null
    },
    {
        id: 'SF-CL002',
        externalId: 'CL002',
        name: 'TechStart Inc',
        industry: 'Technology',
        revenue: 150000000,
        headquarters: 'Austin, TX',
        accountOwner: 'USR007',
        status: 'Active',
        tier: 'Mid-Market',
        acquisitionInfo: null
    },
    {
        id: 'SF-CL003',
        externalId: 'CL003',
        name: 'Global Retail Partners',
        industry: 'Retail',
        revenue: 1200000000,
        headquarters: 'Chicago, IL',
        accountOwner: 'USR008',
        status: 'Active',
        tier: 'Enterprise',
        acquisitionInfo: {
            isAcquired: true,
            acquisitionName: 'Ryan-BTS Acquisition 2024',
            acquisitionDate: '2024-08-15',
            integrationStatus: 'In Progress'
        }
    },
    {
        id: 'SF-CL004',
        externalId: 'CL004',
        name: 'Energy Solutions LLC',
        industry: 'Energy',
        revenue: 800000000,
        headquarters: 'Houston, TX',
        accountOwner: 'USR007',
        status: 'Active',
        tier: 'Enterprise',
        acquisitionInfo: null
    },
    {
        id: 'SF-CL005',
        externalId: 'CL005',
        name: 'Healthcare Systems Inc',
        industry: 'Healthcare',
        revenue: 650000000,
        headquarters: 'Atlanta, GA',
        accountOwner: 'USR008',
        status: 'Active',
        tier: 'Enterprise',
        acquisitionInfo: null
    }
];

const salesforceEngagements = [
    {
        id: 'SF-ENG001',
        externalId: 'ENG001',
        clientId: 'CL001',
        name: 'Property Tax Assessment 2025',
        practiceArea: 'Property Tax',
        engagementPrincipal: 'USR007',
        engagementManager: 'USR002',
        startDate: '2025-01-01',
        endDate: '2025-12-31',
        status: 'Active',
        revenue: 250000
    },
    {
        id: 'SF-ENG002',
        externalId: 'ENG002',
        clientId: 'CL001',
        name: 'Income Tax Compliance',
        practiceArea: 'Income Tax',
        engagementPrincipal: 'USR007',
        engagementManager: 'USR008',
        startDate: '2025-01-01',
        endDate: '2025-12-31',
        status: 'Active',
        revenue: 180000
    },
    {
        id: 'SF-ENG003',
        externalId: 'ENG003',
        clientId: 'CL002',
        name: 'R&D Tax Credit Study',
        practiceArea: 'Tax Credits',
        engagementPrincipal: 'USR007',
        engagementManager: 'USR002',
        startDate: '2025-03-01',
        endDate: '2025-09-30',
        status: 'Active',
        revenue: 120000
    },
    {
        id: 'SF-ENG004',
        externalId: 'ENG004',
        clientId: 'CL003',
        name: 'Sales Tax Recovery',
        practiceArea: 'Sales Tax',
        engagementPrincipal: 'USR008',
        engagementManager: 'USR002',
        startDate: '2025-02-01',
        endDate: '2025-08-31',
        status: 'Active',
        revenue: 300000
    },
    {
        id: 'SF-ENG005',
        externalId: 'ENG005',
        clientId: 'CL004',
        name: 'Energy Tax Incentives',
        practiceArea: 'Tax Credits',
        engagementPrincipal: 'USR007',
        engagementManager: 'USR002',
        startDate: '2025-01-15',
        endDate: '2025-12-31',
        status: 'Active',
        revenue: 400000
    }
];

const Salesforce = {
    /**
     * Get client by ID (REQ 92)
     */
    getClient: (clientId) => {
        return salesforceClients.find(c => c.externalId === clientId);
    },

    /**
     * Get engagement by ID (REQ 92)
     */
    getEngagement: (engagementId) => {
        return salesforceEngagements.find(e => e.externalId === engagementId);
    },

    /**
     * Get engagements by client (REQ 92)
     */
    getEngagementsByClient: (clientId) => {
        return salesforceEngagements.filter(e => e.clientId === clientId);
    },

    /**
     * Get acquisition info (REQ 91)
     */
    getAcquisitionInfo: (clientId) => {
        const client = salesforceClients.find(c => c.externalId === clientId);
        return client?.acquisitionInfo || null;
    },

    /**
     * Search clients (REQ 92)
     */
    searchClients: (query) => {
        const q = query.toLowerCase();
        return salesforceClients.filter(c =>
            c.name.toLowerCase().includes(q) ||
            c.industry.toLowerCase().includes(q)
        );
    }
};

// ============================================
// OFFICE 365 INTEGRATION (REQ 95-96)
// ============================================

const Office365 = {
    /**
     * Send email notification (REQ 96)
     */
    sendEmail: async (emailData) => {
        // Mock email sending
        console.log(`[Office365] Sending email to: ${emailData.to}`);
        console.log(`[Office365] Subject: ${emailData.subject}`);
        return {
            success: true,
            messageId: `MSG-${uuidv4()}`,
            sentAt: new Date().toISOString()
        };
    },

    /**
     * Schedule calendar event (REQ 92)
     */
    scheduleEvent: async (eventData) => {
        // Mock calendar event creation
        return {
            success: true,
            eventId: `EVT-${uuidv4()}`,
            eventUrl: `https://outlook.office365.com/calendar/event/${uuidv4()}`,
            createdAt: new Date().toISOString()
        };
    },

    /**
     * Get user availability (REQ 92)
     */
    getUserAvailability: async (userId, startDate, endDate) => {
        // Mock availability check
        return {
            userId,
            isAvailable: true,
            availableSlots: [
                { start: '2026-03-05T10:00:00Z', end: '2026-03-05T11:00:00Z' },
                { start: '2026-03-05T14:00:00Z', end: '2026-03-05T15:00:00Z' }
            ]
        };
    }
};

// ============================================
// ACTIVE DIRECTORY INTEGRATION (REQ 92)
// ============================================

const ActiveDirectory = {
    /**
     * Get user by ID
     */
    getUser: (userId) => {
        return workdayEmployees.find(e => e.userId === userId);
    },

    /**
     * Get all users
     */
    getAllUsers: () => {
        return workdayEmployees;
    },

    /**
     * Get users by role
     */
    getUsersByRole: (role) => {
        return workdayEmployees.filter(e => e.roles.includes(role));
    },

    /**
     * Authenticate user (mock SSO - REQ 100)
     */
    authenticate: async (username, password) => {
        // Mock SSO authentication
        const user = workdayEmployees.find(e => e.email === username);
        if (user) {
            return {
                success: true,
                userId: user.userId,
                token: `TOKEN-${uuidv4()}`,
                expiresIn: 3600
            };
        }
        return { success: false, error: 'Invalid credentials' };
    },

    /**
     * Get org hierarchy for approval routing
     */
    getApprovalHierarchy: (userId) => {
        return Workday.getManagementChain(userId);
    }
};

// ============================================
// OTHER INTEGRATIONS
// ============================================

const FACT = {
    /**
     * Get financial data for engagement
     */
    getFinancialData: (engagementId) => {
        return {
            engagementId,
            revenue: 250000,
            invoiced: 200000,
            outstanding: 50000,
            currency: 'USD'
        };
    }
};

const RIBS = {
    /**
     * Get reporting data
     */
    getReportingData: (params) => {
        return {
            issueCount: 145,
            openIssues: 67,
            closedThisMonth: 23,
            averageResolutionTime: 45
        };
    }
};

const Zendesk = {
    /**
     * Create support ticket
     */
    createTicket: async (ticketData) => {
        return {
            success: true,
            ticketId: `ZD-${uuidv4()}`,
            ticketUrl: `https://ryan.zendesk.com/tickets/${uuidv4()}`
        };
    }
};

const PagerDuty = {
    /**
     * Create incident
     */
    createIncident: async (incidentData) => {
        return {
            success: true,
            incidentId: `PD-${uuidv4()}`,
            status: 'triggered'
        };
    }
};

// ============================================
// EXPORTS
// ============================================

module.exports = {
    Workday,
    Salesforce,
    Office365,
    ActiveDirectory,
    FACT,
    RIBS,
    Zendesk,
    PagerDuty,

    // Convenience methods
    getEmployee: Workday.getEmployee,
    getAllEmployees: Workday.getAllEmployees,
    getClient: Salesforce.getClient,
    getEngagement: Salesforce.getEngagement,
    sendEmail: Office365.sendEmail
};
