/**
 * Email Service
 * Sends actual emails to team groups for issue notifications
 */

const nodemailer = require('nodemailer');
require('dotenv').config();

// Email group mapping from .env
const EMAIL_GROUPS = {
    'Service Delivery': process.env.EMAIL_GROUP_SERVICE_DELIVERY,
    'Property Tax': process.env.EMAIL_GROUP_PROPERTY_TAX,
    'Issues Management': process.env.EMAIL_GROUP_ISSUES_MANAGEMENT,
    'Quality Assurance': process.env.EMAIL_GROUP_QUALITY_ASSURANCE,
    'Legal': process.env.EMAIL_GROUP_LEGAL,
    'Leadership': process.env.EMAIL_GROUP_LEADERSHIP,
    'Finance': process.env.EMAIL_GROUP_FINANCE,
    'TCS': process.env.EMAIL_GROUP_TCS,
    'Urgent': process.env.EMAIL_GROUP_ALL_URGENT,
    // Role mappings
    'IM': process.env.EMAIL_GROUP_ISSUES_MANAGEMENT,
    'QA': process.env.EMAIL_GROUP_QUALITY_ASSURANCE,
    'AR': process.env.EMAIL_GROUP_FINANCE
};

// Default email for all groups (fallback)
const DEFAULT_EMAIL = 'sagarpuppala123@gmail.com';

// Create reusable transporter
let transporter = null;

function getTransporter() {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'smtp.gmail.com',
            port: parseInt(process.env.SMTP_PORT) || 587,
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            },
            // Add timeout to prevent hanging connections
            connectionTimeout: 5000, // 5 seconds
            greetingTimeout: 5000,
            socketTimeout: 10000
        });
    }
    return transporter;
}

/**
 * Get email addresses for a group/division
 */
function getGroupEmail(groupName) {
    return EMAIL_GROUPS[groupName] || DEFAULT_EMAIL;
}

/**
 * Get all relevant group emails based on issue division/practice area
 */
function getRelevantGroupEmails(issue) {
    const emails = new Set();
    
    // Add division-based email
    if (issue.reportingDivision) {
        emails.add(getGroupEmail(issue.reportingDivision));
    }
    
    // Add practice area email if different
    if (issue.practiceArea) {
        emails.add(getGroupEmail(issue.practiceArea));
    }
    
    // Always notify issues management
    emails.add(getGroupEmail('Issues Management'));
    
    return Array.from(emails);
}

/**
 * Send email notification with timeout protection
 */
async function sendEmail(options) {
    const { to, cc, bcc, subject, text, html, priority } = options;
    
    // Check if email is enabled
    const emailEnabled = process.env.EMAIL_ENABLED === 'true';
    
    // Always log the email attempt
    console.log('[Email Service] Email notification triggered:');
    console.log(`  To: ${Array.isArray(to) ? to.join(', ') : to}`);
    console.log(`  Subject: ${subject}`);
    
    if (!emailEnabled || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
        console.log('[Email Service] Email disabled - logging only');
        console.log(`  Body Preview: ${text?.substring(0, 150)}...`);
        return { success: true, message: 'Email logged (SMTP disabled)' };
    }
    
    // Wrap in Promise with timeout to prevent hanging
    const sendWithTimeout = async () => {
        return new Promise(async (resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Email send timeout after 10 seconds'));
            }, 10000);
            
            try {
                const transport = getTransporter();
                
                const mailOptions = {
                    from: process.env.EMAIL_FROM || 'Ryan Issues Management <noreply@ryan.com>',
                    to: Array.isArray(to) ? to.join(', ') : to,
                    subject,
                    text,
                    html,
                    priority: priority === 'high' ? 'high' : 'normal'
                };
                
                if (cc) mailOptions.cc = Array.isArray(cc) ? cc.join(', ') : cc;
                if (bcc) mailOptions.bcc = Array.isArray(bcc) ? bcc.join(', ') : bcc;
                
                const result = await transport.sendMail(mailOptions);
                clearTimeout(timeout);
                resolve(result);
            } catch (error) {
                clearTimeout(timeout);
                reject(error);
            }
        });
    };
    
    try {
        const result = await sendWithTimeout();
        console.log(`[Email Service] ✅ Email sent successfully: ${subject}`);
        return { success: true, messageId: result.messageId };
    } catch (error) {
        console.error(`[Email Service] ❌ Failed to send email: ${error.message}`);
        // Reset transporter on failure so it can be recreated
        transporter = null;
        return { success: false, error: error.message };
    }
}

/**
 * Notify groups when issue state changes
 */
async function notifyStateChange(issue, previousState, newState, changedByName) {
    const groupEmails = getRelevantGroupEmails(issue);
    
    const subject = `Issue ${issue.id} State Changed: ${previousState} → ${newState}`;
    const text = `
Issue State Change Notification
================================

Issue ID: ${issue.id}
Title: ${issue.title}
Client: ${issue.clientName || 'N/A'}

State Change:
  Previous: ${previousState}
  New: ${newState}
  Changed By: ${changedByName || 'System'}

${issue.financialExposure ? `Financial Exposure: $${issue.financialExposure.toLocaleString()}` : ''}

View Issue: ${process.env.SYSTEM_BASE_URL || 'http://localhost:3000'}/issues/${issue.id}

---
Ryan Issues Management System
    `.trim();
    
    return sendEmail({
        to: groupEmails,
        subject,
        text,
        priority: 'normal'
    });
}

/**
 * Notify groups when issue is marked urgent
 */
async function notifyUrgent(issue, markedByName, urgentReason) {
    // Get all relevant group emails plus the urgent notification group
    const groupEmails = getRelevantGroupEmails(issue);
    groupEmails.push(getGroupEmail('Urgent'));
    const uniqueEmails = [...new Set(groupEmails)];
    
    const subject = `🚨 URGENT: Issue ${issue.id} - ${issue.title}`;
    const text = `
🚨 URGENT ISSUE NOTIFICATION 🚨
================================

Issue ${issue.id} has been marked as URGENT and requires immediate attention.

Issue ID: ${issue.id}
Title: ${issue.title}
Client: ${issue.clientName || 'N/A'}
Division: ${issue.reportingDivision || 'N/A'}

Marked Urgent By: ${markedByName || 'Unknown'}
Reason: ${urgentReason || 'No reason provided'}

${issue.financialExposure ? `Financial Exposure: $${issue.financialExposure.toLocaleString()}` : ''}

Please prioritize this issue accordingly.

View Issue: ${process.env.SYSTEM_BASE_URL || 'http://localhost:3000'}/issues/${issue.id}

---
Ryan Issues Management System
    `.trim();
    
    return sendEmail({
        to: uniqueEmails,
        subject,
        text,
        priority: 'high'
    });
}

/**
 * Notify groups when issue is created
 */
async function notifyIssueCreated(issue, reporterName) {
    const groupEmails = getRelevantGroupEmails(issue);
    
    const subject = `New Issue Submitted: ${issue.id} - ${issue.title}`;
    const text = `
New Issue Submitted
====================

A new issue has been submitted and requires attention.

Issue ID: ${issue.id}
Title: ${issue.title}
Reporter: ${reporterName || issue.reporterName || 'Unknown'}
Division: ${issue.reportingDivision || 'N/A'}
Practice Area: ${issue.practiceArea || 'N/A'}
Client: ${issue.clientName || 'N/A'}

Description:
${issue.description || 'No description provided'}

${issue.financialExposure ? `Financial Exposure: $${issue.financialExposure.toLocaleString()}` : ''}

View Issue: ${process.env.SYSTEM_BASE_URL || 'http://localhost:3000'}/issues/${issue.id}

---
Ryan Issues Management System
    `.trim();
    
    return sendEmail({
        to: groupEmails,
        subject,
        text,
        priority: 'normal'
    });
}

/**
 * Notify groups when issue stage advances
 */
async function notifyStageChange(issue, previousStage, newStage, changedByName) {
    const groupEmails = getRelevantGroupEmails(issue);
    
    const subject = `Issue ${issue.id} Advanced: ${previousStage} → ${newStage}`;
    const text = `
Issue Stage Advancement
========================

Issue ID: ${issue.id}
Title: ${issue.title}
Client: ${issue.clientName || 'N/A'}

Stage Change:
  Previous: ${previousStage}
  New: ${newStage}
  Advanced By: ${changedByName || 'System'}

View Issue: ${process.env.SYSTEM_BASE_URL || 'http://localhost:3000'}/issues/${issue.id}

---
Ryan Issues Management System
    `.trim();
    
    return sendEmail({
        to: groupEmails,
        subject,
        text,
        priority: 'normal'
    });
}

/**
 * Notify groups when issue is cancelled
 */
async function notifyIssueCancelled(issue, cancelledByName, reason) {
    const groupEmails = getRelevantGroupEmails(issue);
    
    const subject = `Issue ${issue.id} Cancelled`;
    const text = `
Issue Cancelled
================

Issue ID: ${issue.id}
Title: ${issue.title}
Client: ${issue.clientName || 'N/A'}

Cancelled By: ${cancelledByName || 'Unknown'}
Reason: ${reason || 'No reason provided'}

View Issue: ${process.env.SYSTEM_BASE_URL || 'http://localhost:3000'}/issues/${issue.id}

---
Ryan Issues Management System
    `.trim();
    
    return sendEmail({
        to: groupEmails,
        subject,
        text,
        priority: 'normal'
    });
}

/**
 * Notify groups when legal hold is applied/removed
 */
async function notifyLegalHold(issue, isHold, changedByName) {
    const groupEmails = getRelevantGroupEmails(issue);
    // Also notify legal team
    groupEmails.push(getGroupEmail('Legal'));
    const uniqueEmails = [...new Set(groupEmails)];
    
    const action = isHold ? 'Applied' : 'Removed';
    const subject = `⚖️ Legal Hold ${action}: Issue ${issue.id}`;
    const text = `
Legal Hold ${action}
${'='.repeat(15 + action.length)}

Issue ID: ${issue.id}
Title: ${issue.title}
Client: ${issue.clientName || 'N/A'}

Legal Hold Status: ${isHold ? 'ACTIVE' : 'Removed'}
Changed By: ${changedByName || 'Unknown'}

${isHold ? 'This issue is now under legal hold. All actions require Legal team approval.' : 'Legal hold has been removed. Normal workflow resumed.'}

View Issue: ${process.env.SYSTEM_BASE_URL || 'http://localhost:3000'}/issues/${issue.id}

---
Ryan Issues Management System
    `.trim();
    
    return sendEmail({
        to: uniqueEmails,
        subject,
        text,
        priority: 'high'
    });
}

/**
 * Notify groups when issue is updated
 */
async function notifyIssueUpdated(issue, changes, updatedByName) {
    const groupEmails = getRelevantGroupEmails(issue);
    
    // Format changes for email
    const changesList = Object.entries(changes)
        .map(([field, { old, new: newVal }]) => `  ${field}: ${old || 'N/A'} → ${newVal || 'N/A'}`)
        .join('\n');
    
    const subject = `Issue ${issue.id} Updated`;
    const text = `
Issue Updated
==============

Issue ID: ${issue.id}
Title: ${issue.title}
Client: ${issue.clientName || 'N/A'}
Updated By: ${updatedByName || 'Unknown'}

Changes:
${changesList}

View Issue: ${process.env.SYSTEM_BASE_URL || 'http://localhost:3000'}/issues/${issue.id}

---
Ryan Issues Management System
    `.trim();
    
    return sendEmail({
        to: groupEmails,
        subject,
        text,
        priority: 'normal'
    });
}

module.exports = {
    sendEmail,
    getGroupEmail,
    getRelevantGroupEmails,
    notifyStateChange,
    notifyUrgent,
    notifyIssueCreated,
    notifyStageChange,
    notifyIssueCancelled,
    notifyLegalHold,
    notifyIssueUpdated,
    EMAIL_GROUPS
};
