const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config();

// Import routes - Core
const authRoutes = require('./routes/auth');
const issuesRoutes = require('./routes/issues');
const workflowRoutes = require('./routes/workflow');
const analyticsRoutes = require('./routes/analytics');
const aiRoutes = require('./routes/ai');
const lookupsRoutes = require('./routes/lookups');

// Import routes - Enhanced features
const tasksRoutes = require('./routes/tasks');
const commentsRoutes = require('./routes/comments');
const attachmentsRoutes = require('./routes/attachments');
const enhancedIssuesRoutes = require('./routes/enhancedIssues');
const approvalsRoutes = require('./routes/approvals');
const enhancedAnalyticsRoutes = require('./routes/enhancedAnalytics');

// Import routes - New features (REQ 54-55, 59-60, 92-96, 127-133, 139-141)
const bulkOperationsRoutes = require('./routes/bulkOperations');
const nisOpportunitiesRoutes = require('./routes/nisOpportunities');
const arCreditRefundRoutes = require('./routes/arCreditRefund');
const lookupsExtendedRoutes = require('./routes/lookups-extended');

// Import notification service for queue processing
const notificationService = require('./services/notificationService');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static files for attachments
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Request logging with audit trail
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    // Store request metadata for audit
    req.auditInfo = {
        timestamp: new Date().toISOString(),
        method: req.method,
        path: req.path,
        ip: req.ip,
        userId: req.headers['x-user-id'] || 'anonymous'
    };
    next();
});

// Role-based access control middleware (REQ 7, 88, 91)
const checkPermission = (requiredPermission) => {
    return (req, res, next) => {
        const userRole = req.headers['x-user-role'] || 'Reporter';
        const dataStore = require('./models/enhancedDataStore');
        
        const permissions = dataStore.getRolePermissions(userRole);
        
        if (!permissions || !permissions[requiredPermission]) {
            return res.status(403).json({
                success: false,
                error: 'Access denied',
                message: `You do not have permission to ${requiredPermission}`
            });
        }
        
        next();
    };
};

// Routes - Authentication (public)
app.use('/api/auth', authRoutes);

// Routes - Core functionality
app.use('/api/issues', issuesRoutes);
app.use('/api/workflow', workflowRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/lookups', lookupsRoutes);

// Routes - Enhanced features
app.use('/api/tasks', tasksRoutes);
app.use('/api/comments', commentsRoutes);
app.use('/api/attachments', attachmentsRoutes);
app.use('/api/enhanced-issues', enhancedIssuesRoutes);
app.use('/api/approvals', approvalsRoutes);
app.use('/api/enhanced-analytics', enhancedAnalyticsRoutes);

// Routes - New features (March 2026 Implementation)
app.use('/api/bulk', bulkOperationsRoutes);
app.use('/api/nis', nisOpportunitiesRoutes);
app.use('/api/ar', arCreditRefundRoutes);
app.use('/api/lookups-extended', lookupsExtendedRoutes);

// Notifications routes
app.get('/api/notifications', (req, res) => {
    const userId = req.query.userId || req.headers['x-user-id'];
    if (!userId) {
        return res.status(400).json({ success: false, error: 'userId required' });
    }
    const notifications = notificationService.getUserNotifications(userId);
    res.json({ success: true, data: notifications });
});

app.get('/api/notifications/unread-count', (req, res) => {
    const userId = req.query.userId || req.headers['x-user-id'];
    if (!userId) {
        return res.status(400).json({ success: false, error: 'userId required' });
    }
    const count = notificationService.getUnreadCount(userId);
    res.json({ success: true, count });
});

app.post('/api/notifications/:id/read', (req, res) => {
    const success = notificationService.markAsRead(req.params.id);
    res.json({ success });
});

app.post('/api/notifications/mark-all-read', (req, res) => {
    const userId = req.body.userId || req.headers['x-user-id'];
    if (!userId) {
        return res.status(400).json({ success: false, error: 'userId required' });
    }
    const count = notificationService.markAllAsRead(userId);
    res.json({ success: true, markedCount: count });
});

// Email action handler (REQ 81)
app.get('/api/email-action', async (req, res) => {
    const { token } = req.query;
    if (!token) {
        return res.status(400).send('Invalid action link');
    }
    
    const result = notificationService.processEmailActionToken(token);
    if (!result.success) {
        return res.status(400).send(result.error);
    }
    
    // Redirect to appropriate page or show success
    res.send(`
        <html>
            <body style="font-family: Arial; text-align: center; padding: 50px;">
                <h2>Action Completed Successfully</h2>
                <p>The ${result.action} action has been processed.</p>
                <p>You can close this window.</p>
            </body>
        </html>
    `);
});

// Health check with system info
app.get('/api/health', (req, res) => {
    const dataStore = require('./models/enhancedDataStore');
    res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        version: '2.0.0',
        features: {
            issues: true,
            tasks: true,
            comments: true,
            attachments: true,
            approvals: true,
            notifications: true,
            analytics: true,
            aiTriage: true
        },
        stats: {
            totalIssues: dataStore.getIssues().length,
            pendingApprovals: dataStore.getApprovals().filter(a => a.status === 'Pending').length,
            pendingNotifications: notificationService.getPendingQueueCount()
        }
    });
});

// Audit log endpoint (REQ 1)
app.get('/api/audit-log', (req, res) => {
    const dataStore = require('./models/enhancedDataStore');
    const { entityType, entityId, startDate, endDate, limit } = req.query;
    
    let logs = dataStore.getAuditLogs();
    
    if (entityType) logs = logs.filter(l => l.entityType === entityType);
    if (entityId) logs = logs.filter(l => l.entityId === entityId);
    if (startDate) logs = logs.filter(l => new Date(l.timestamp) >= new Date(startDate));
    if (endDate) logs = logs.filter(l => new Date(l.timestamp) <= new Date(endDate));
    
    const limitNum = parseInt(limit) || 100;
    logs = logs.slice(0, limitNum);
    
    res.json({ success: true, data: logs, count: logs.length });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    
    // Log error to audit log (wrapped in try-catch to prevent secondary errors)
    try {
        const dataStore = require('./models/enhancedDataStore');
        dataStore.addAuditLog({
            action: 'Error',
            entityType: 'System',
            entityId: null,
            userId: req.auditInfo?.userId || 'system',
            details: {
                path: req.path,
                method: req.method,
                error: err.message
            }
        });
    } catch (auditError) {
        console.error('Failed to log error to audit:', auditError.message);
    }
    
    res.status(500).json({ error: 'Internal server error', message: err.message });
});

// Start server and notification queue processor
app.listen(PORT, () => {
    console.log(`
    ╔══════════════════════════════════════════════════════════════╗
    ║  Ryan Issues Management System - API Server v2.1             ║
    ║  Running on http://localhost:${PORT}                         ║
    ║                                                              ║
    ║  Core Features:                                              ║
    ║  ✓ Enhanced Issues Management                                ║
    ║  ✓ Task Management with Due Date Tracking                    ║
    ║  ✓ Hierarchical Approval Workflows                           ║
    ║  ✓ Commenting & @Mentions                                    ║
    ║  ✓ File Attachments                                          ║
    ║  ✓ Real-time Notifications                                   ║
    ║  ✓ Advanced Analytics & Heat Maps                            ║
    ║  ✓ AI-Powered Triage & Summarization                         ║
    ║                                                              ║
    ║  NEW - March 2026 Implementation:                            ║
    ║  ✓ Bulk Operations (Upload, Approve, Review)                 ║
    ║  ✓ NIS (Non-Integrated Subs) Workflow                        ║
    ║  ✓ Opportunities Tracking                                    ║
    ║  ✓ AR Credit Memo & Refund Workflow                          ║
    ║  ✓ External Integration Mocks (Workday, Salesforce)          ║
    ║  ✓ Business Hierarchy Support                                ║
    ║  ✓ DOA (Delegation of Authority) Approval Logic              ║
    ╚══════════════════════════════════════════════════════════════╝
    `);
    
    // Start notification queue processor
    notificationService.startQueueProcessor();
});

// Global error handlers to prevent server crashes
process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    console.error('Stack:', error.stack);
    // Don't exit - keep server running
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Promise Rejection at:', promise);
    console.error('Reason:', reason);
    // Don't exit - keep server running
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing server');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('SIGINT signal received: closing server');
    process.exit(0);
});

