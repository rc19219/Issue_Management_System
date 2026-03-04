/**
 * Attachments API Routes
 * Implements requirement: REQ 3
 * 
 * Features:
 * - Upload/download file attachments
 * - Support for multiple file types
 * - ACP/confidential document handling
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// Configure multer for file uploads
// In production, use Azure Blob Storage or similar
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit
    },
    fileFilter: (req, file, cb) => {
        // Allow common document types
        const allowedTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'image/jpeg',
            'image/png',
            'image/gif',
            'text/plain',
            'text/csv',
            'application/zip'
        ];
        
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error(`File type ${file.mimetype} is not allowed`), false);
        }
    }
});

// Attachment categories
const ATTACHMENT_CATEGORIES = [
    'Supporting Document',
    'Evidence',
    'RCA Documentation',
    'Remediation Plan',
    'Client Communication',
    'Legal Document',
    'Financial Document',
    'Test Results',
    'Other'
];

// ==== IN-APP NOTIFICATION HELPERS ====

// Notify issue stakeholders when a new attachment is uploaded
function notifyAttachmentUploaded(attachment, issue, uploadedByName) {
    // Get stakeholders to notify
    const stakeholders = [
        dataStore.getUserById(issue.issueOwnerId),
        ...dataStore.getUsersByRole('IM')
    ].filter(Boolean);
    
    // Remove the uploader from notifications
    const recipients = stakeholders.filter(s => s.id !== attachment.uploadedBy);
    
    recipients.forEach(user => {
        dataStore.addNotification({
            type: 'attachment',
            issueId: issue.id,
            recipientId: user.id,
            recipientName: user.name,
            recipientEmail: user.email,
            title: `New Attachment on ${issue.id}`,
            message: `${uploadedByName || 'Someone'} uploaded "${attachment.fileName}" (${attachment.category}) to issue: ${issue.title}`,
            link: `/issues/${issue.id}`,
            priority: attachment.isACP ? 'high' : 'normal'
        });
    });
}

// GET /api/attachments/:issueId - Get all attachments for an issue
router.get('/:issueId', (req, res) => {
    try {
        const { userId, userRole } = req.query;
        
        let attachments = dataStore.getAttachmentsByIssue(req.params.issueId);
        
        // Filter ACP documents based on user permissions (REQ 38)
        if (userRole && !['Legal', 'Leadership', 'Admin'].includes(userRole)) {
            attachments = attachments.filter(a => !a.isACP);
        }
        
        res.json({
            success: true,
            data: attachments,
            count: attachments.length,
            categories: ATTACHMENT_CATEGORIES
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/attachments/:issueId - Upload attachment
router.post('/:issueId', upload.single('file'), (req, res) => {
    try {
        // Check if issue exists
        const issue = dataStore.getIssueById(req.params.issueId);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }
        
        const {
            uploadedBy,
            uploadedByName,
            description,
            category,
            isACP
        } = req.body;
        
        if (!uploadedBy) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: uploadedBy'
            });
        }
        
        const attachment = dataStore.addAttachment({
            issueId: req.params.issueId,
            fileName: req.file.originalname,
            storedFileName: req.file.filename,
            filePath: req.file.path,
            fileType: req.file.mimetype,
            fileSize: req.file.size,
            uploadedBy,
            uploadedByName,
            description: description || '',
            category: category || 'Supporting Document',
            isACP: isACP === 'true' || isACP === true
        });
        
        // Add audit log entry
        dataStore.addAuditEntry({
            issueId: req.params.issueId,
            action: 'UPLOAD',
            entityType: 'Attachment',
            entityId: attachment.id,
            performedBy: uploadedBy,
            performedByName: uploadedByName,
            details: `Uploaded file: ${req.file.originalname}`
        });
        
        // Notify stakeholders about new attachment
        notifyAttachmentUploaded(attachment, issue, uploadedByName);
        
        res.status(201).json({
            success: true,
            data: attachment
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// GET /api/attachments/:issueId/:attachmentId/download - Download attachment
router.get('/:issueId/:attachmentId/download', (req, res) => {
    try {
        const attachments = dataStore.getAttachmentsByIssue(req.params.issueId);
        const attachment = attachments.find(a => a.id === req.params.attachmentId);
        
        if (!attachment) {
            return res.status(404).json({ success: false, error: 'Attachment not found' });
        }
        
        // In production, stream from cloud storage
        res.download(attachment.filePath, attachment.fileName);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/attachments/:issueId/:attachmentId - Delete attachment
router.delete('/:issueId/:attachmentId', (req, res) => {
    try {
        const { userId, userName } = req.body;
        
        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: userId'
            });
        }
        
        const attachments = dataStore.getAttachmentsByIssue(req.params.issueId);
        const attachment = attachments.find(a => a.id === req.params.attachmentId);
        
        if (!attachment) {
            return res.status(404).json({ success: false, error: 'Attachment not found' });
        }
        
        const deleted = dataStore.deleteAttachment(req.params.attachmentId);
        
        if (deleted) {
            // Add audit log entry
            dataStore.addAuditEntry({
                issueId: req.params.issueId,
                action: 'DELETE',
                entityType: 'Attachment',
                entityId: req.params.attachmentId,
                performedBy: userId,
                performedByName: userName,
                details: `Deleted file: ${attachment.fileName}`
            });
            
            res.json({
                success: true,
                message: 'Attachment deleted successfully'
            });
        } else {
            res.status(500).json({ success: false, error: 'Failed to delete attachment' });
        }
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/attachments/:issueId/:attachmentId - Update attachment metadata
router.put('/:issueId/:attachmentId', (req, res) => {
    try {
        const { description, category, isACP } = req.body;
        
        const attachments = dataStore.getAttachmentsByIssue(req.params.issueId);
        const attachmentIndex = attachments.findIndex(a => a.id === req.params.attachmentId);
        
        if (attachmentIndex === -1) {
            return res.status(404).json({ success: false, error: 'Attachment not found' });
        }
        
        // Update the attachment
        const attachment = attachments[attachmentIndex];
        if (description !== undefined) attachment.description = description;
        if (category !== undefined) attachment.category = category;
        if (isACP !== undefined) attachment.isACP = isACP;
        
        res.json({
            success: true,
            data: attachment
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
