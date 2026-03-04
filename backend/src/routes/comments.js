/**
 * Comments API Routes  
 * Implements requirements: REQ 44, 55, 134
 * 
 * Features:
 * - Commenting/tagging functionality
 * - Edit/delete/reply to comments
 * - @mention users with notifications
 * - Field-specific comments (general, RCA, sustainability, closure)
 */

const express = require('express');
const router = express.Router();
const dataStore = require('../models/enhancedDataStore');
const notificationService = require('../services/notificationService');

// Helper to parse @mentions from comment content
function parseMentions(content) {
    const mentionRegex = /@(\w+(?:\.\w+)?)/g;
    const mentions = [];
    let match;
    
    while ((match = mentionRegex.exec(content)) !== null) {
        mentions.push(match[1]);
    }
    
    return mentions;
}

// Helper to find users by username/email prefix
function findUsersByMention(mentions) {
    const users = dataStore.getUsers();
    return mentions.map(mention => {
        return users.find(u => 
            u.email.toLowerCase().startsWith(mention.toLowerCase()) ||
            u.name.toLowerCase().replace(/\s/g, '.').startsWith(mention.toLowerCase())
        );
    }).filter(Boolean);
}

// ==== IN-APP NOTIFICATION HELPERS ====

// Notify mentioned users in a comment (REQ 55)
function notifyMentionedUsers(comment, issue, mentionedUsers, authorName) {
    mentionedUsers.forEach(user => {
        dataStore.addNotification({
            type: 'mention',
            issueId: issue.id,
            recipientId: user.id,
            recipientName: user.name,
            recipientEmail: user.email,
            title: `You were mentioned in ${issue.id}`,
            message: `${authorName} mentioned you in a comment: "${comment.content.substring(0, 100)}${comment.content.length > 100 ? '...' : ''}"`,
            link: `/issues/${issue.id}`,
            priority: 'normal'
        });
    });
}

// Notify stakeholders about important field comments (REQ 134)
function notifyFieldCommentStakeholders(comment, issue, stakeholders, authorName, field) {
    const fieldLabels = {
        'rca': 'Root Cause Analysis',
        'sustainability': 'Sustainability',
        'closure': 'Closure',
        'issue_update': 'Issue Update'
    };
    
    const fieldLabel = fieldLabels[field] || field;
    
    stakeholders.forEach(user => {
        dataStore.addNotification({
            type: 'comment',
            issueId: issue.id,
            recipientId: user.id,
            recipientName: user.name,
            recipientEmail: user.email,
            title: `New ${fieldLabel} comment on ${issue.id}`,
            message: `${authorName} added a ${fieldLabel} comment: "${comment.content.substring(0, 100)}${comment.content.length > 100 ? '...' : ''}"`,
            link: `/issues/${issue.id}`,
            priority: field === 'closure' ? 'high' : 'normal'
        });
    });
}

// Notify parent comment author about replies
function notifyCommentReply(comment, parentComment, issue, authorName) {
    // Don't notify if replying to own comment
    if (parentComment.authorId === comment.authorId) return;
    
    const parentAuthor = dataStore.getUserById(parentComment.authorId);
    if (!parentAuthor) return;
    
    dataStore.addNotification({
        type: 'reply',
        issueId: issue.id,
        recipientId: parentAuthor.id,
        recipientName: parentAuthor.name,
        recipientEmail: parentAuthor.email,
        title: `Reply to your comment on ${issue.id}`,
        message: `${authorName} replied to your comment: "${comment.content.substring(0, 100)}${comment.content.length > 100 ? '...' : ''}"`,
        link: `/issues/${issue.id}`,
        priority: 'normal'
    });
}

// GET /api/comments/:issueId - Get all comments for an issue
router.get('/:issueId', (req, res) => {
    try {
        const { field } = req.query;
        let comments = dataStore.getCommentsByIssue(req.params.issueId);
        
        // Filter by field if specified
        if (field) {
            comments = comments.filter(c => c.field === field);
        }
        
        // Build threaded structure
        const rootComments = comments.filter(c => !c.parentCommentId);
        const threadedComments = rootComments.map(comment => {
            const replies = comments.filter(c => c.parentCommentId === comment.id);
            return { ...comment, replies };
        });
        
        // Sort by date (newest first for root, oldest first for replies)
        threadedComments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        threadedComments.forEach(c => {
            if (c.replies) {
                c.replies.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            }
        });
        
        res.json({
            success: true,
            data: threadedComments,
            count: comments.length
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// POST /api/comments/:issueId - Add comment to issue (REQ 44)
router.post('/:issueId', (req, res) => {
    try {
        const {
            content,
            authorId,
            authorName,
            parentCommentId,
            field, // general, rca, sustainability, closure, issue_update (REQ 134)
            tags
        } = req.body;
        
        if (!content || !authorId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: content, authorId'
            });
        }
        
        // Verify issue exists
        const issue = dataStore.getIssueById(req.params.issueId);
        if (!issue) {
            return res.status(404).json({ success: false, error: 'Issue not found' });
        }
        
        // Verify parent comment exists if replying
        if (parentCommentId) {
            const parentComment = dataStore.getCommentsByIssue(req.params.issueId)
                .find(c => c.id === parentCommentId);
            if (!parentComment) {
                return res.status(404).json({ success: false, error: 'Parent comment not found' });
            }
        }
        
        // Parse @mentions from content (REQ 55)
        const mentionUsernames = parseMentions(content);
        const mentionedUsers = findUsersByMention(mentionUsernames);
        const mentionUserIds = mentionedUsers.map(u => u.id);
        
        const comment = dataStore.addComment({
            issueId: req.params.issueId,
            content,
            authorId,
            authorName,
            parentCommentId: parentCommentId || null,
            field: field || 'general',
            tags: tags || [],
            mentions: mentionUserIds
        });
        
        // Send notifications for mentions (REQ 55)
        if (mentionedUsers.length > 0) {
            // In-app notifications
            notifyMentionedUsers(comment, issue, mentionedUsers, authorName || 'Someone');
            
            // Email notifications (if service available)
            notificationService.notifyCommentAdded(
                { ...comment, authorName },
                issue,
                mentionedUsers,
                [] // Other recipients handled separately
            );
        }
        
        // Handle reply notifications
        if (parentCommentId) {
            const parentComment = dataStore.getCommentsByIssue(req.params.issueId)
                .find(c => c.id === parentCommentId);
            if (parentComment) {
                notifyCommentReply(comment, parentComment, issue, authorName || 'Someone');
            }
        }
        
        // Notify issue stakeholders for important field comments (REQ 134)
        if (['rca', 'sustainability', 'closure', 'issue_update'].includes(field)) {
            const stakeholders = [
                dataStore.getUserById(issue.issueOwnerId),
                ...dataStore.getUsersByRole('IM'),
                ...dataStore.getUsersByRole('QA')
            ].filter(Boolean);
            
            // Remove already mentioned users and comment author
            const otherStakeholders = stakeholders.filter(s => 
                s.id !== authorId && !mentionUserIds.includes(s.id)
            );
            
            if (otherStakeholders.length > 0) {
                // In-app notifications
                notifyFieldCommentStakeholders(comment, issue, otherStakeholders, authorName || 'Someone', field);
                
                // Email notifications (if service available)
                notificationService.notifyCommentAdded(
                    { ...comment, authorName },
                    issue,
                    [],
                    otherStakeholders
                );
            }
        }
        
        res.status(201).json({
            success: true,
            data: comment,
            mentionedUsers: mentionedUsers.map(u => ({ id: u.id, name: u.name }))
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// PUT /api/comments/:issueId/:commentId - Edit comment (REQ 44)
router.put('/:issueId/:commentId', (req, res) => {
    try {
        const { content, userId } = req.body;
        
        if (!content || !userId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: content, userId'
            });
        }
        
        const updatedComment = dataStore.updateComment(req.params.commentId, content, userId);
        
        if (!updatedComment) {
            return res.status(404).json({ 
                success: false, 
                error: 'Comment not found or you do not have permission to edit it' 
            });
        }
        
        res.json({
            success: true,
            data: updatedComment
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// DELETE /api/comments/:issueId/:commentId - Delete comment (REQ 44)
router.delete('/:issueId/:commentId', (req, res) => {
    try {
        const { userId } = req.body;
        
        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'Missing required field: userId'
            });
        }
        
        const deletedComment = dataStore.deleteComment(req.params.commentId, userId);
        
        if (!deletedComment) {
            return res.status(404).json({ 
                success: false, 
                error: 'Comment not found or you do not have permission to delete it' 
            });
        }
        
        res.json({
            success: true,
            message: 'Comment deleted successfully'
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
