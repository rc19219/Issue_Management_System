/**
 * Workflow Engine Service
 * Manages issue lifecycle, state transitions, and approval workflows
 */

const dataStore = require('../models/enhancedDataStore');

// Workflow Definition
const WORKFLOW_STAGES = {
    submitted: {
        name: 'Submitted',
        role: 'Reporter',
        nextStages: ['triage'],
        color: '#6B7280'
    },
    triage: {
        name: 'Triage',
        role: 'IM',
        nextStages: ['investigation'],
        color: '#3B82F6'
    },
    investigation: {
        name: 'Investigation',
        role: 'Issue Owner',
        nextStages: ['rca', 'qa_review'],
        color: '#8B5CF6'
    },
    rca: {
        name: 'Root Cause Analysis',
        role: 'Issue Owner',
        nextStages: ['qa_review'],
        requiresForm: true,
        color: '#F59E0B'
    },
    qa_review: {
        name: 'QA Review',
        role: 'QA',
        nextStages: ['legal_review', 'ar_review', 'leadership_approval', 'sustainability_testing', 'resolved', 'rca', 'investigation'],
        previousStages: ['rca', 'investigation'], // For sending back
        color: '#10B981'
    },
    legal_review: {
        name: 'Legal Review',
        role: 'Legal',
        nextStages: ['ar_review', 'leadership_approval', 'resolved'],
        conditional: true,
        color: '#EF4444'
    },
    ar_review: {
        name: 'AR Review',
        role: 'AR',
        nextStages: ['leadership_approval', 'resolved'],
        conditional: true,
        color: '#EC4899'
    },
    leadership_approval: {
        name: 'Leadership Approval',
        role: 'Leadership',
        nextStages: ['sustainability_testing', 'resolved'],
        conditional: true,
        requiresApproval: true,
        color: '#6366F1'
    },
    sustainability_testing: {
        name: 'Sustainability Testing',
        role: 'QA',
        nextStages: ['resolved'],
        conditional: true,
        color: '#14B8A6'
    },
    resolved: {
        name: 'Resolved',
        role: null,
        nextStages: [],
        final: true,
        color: '#22C55E'
    }
};

// Conditional rules for stages
const CONDITIONAL_RULES = {
    rca: (issue) => ['Moderate', 'High', 'Very High'].includes(issue.riskRating),
    legal_review: (issue) => issue.financialExposure > 100000 || issue.requiresLegalReview,
    ar_review: (issue) => issue.financialExposure > 0,
    leadership_approval: (issue) => ['High', 'Very High'].includes(issue.riskRating),
    sustainability_testing: (issue) => ['Moderate', 'High', 'Very High'].includes(issue.riskRating)
};

/**
 * Get workflow definition
 */
function getWorkflowDefinition() {
    return WORKFLOW_STAGES;
}

/**
 * Get available actions for an issue based on current stage
 */
function getAvailableActions(issue) {
    const currentStage = WORKFLOW_STAGES[issue.currentStage];
    if (!currentStage) return [];
    
    const actions = [];
    
    for (const nextStageId of currentStage.nextStages) {
        const nextStage = WORKFLOW_STAGES[nextStageId];
        
        // Check if stage is conditional
        if (CONDITIONAL_RULES[nextStageId]) {
            if (!CONDITIONAL_RULES[nextStageId](issue)) {
                continue; // Skip this stage if condition not met
            }
        }
        
        actions.push({
            stageId: nextStageId,
            stageName: nextStage.name,
            requiresApproval: nextStage.requiresApproval || false,
            requiresForm: nextStage.requiresForm || false,
            assignedRole: nextStage.role
        });
    }
    
    return actions;
}

/**
 * Advance issue to next stage
 */
function advanceIssue(issueId, targetStage, userId, comments = '') {
    const issue = dataStore.getIssueById(issueId);
    if (!issue) {
        throw new Error('Issue not found');
    }
    
    const currentStageConfig = WORKFLOW_STAGES[issue.currentStage];
    const targetStageConfig = WORKFLOW_STAGES[targetStage];
    
    if (!targetStageConfig) {
        throw new Error('Invalid target stage');
    }
    
    // Validate transition is allowed
    if (!currentStageConfig.nextStages.includes(targetStage)) {
        throw new Error(`Cannot transition from ${issue.currentStage} to ${targetStage}`);
    }
    
    // Check conditional rules
    if (CONDITIONAL_RULES[targetStage] && !CONDITIONAL_RULES[targetStage](issue)) {
        throw new Error(`Conditions not met for ${targetStage}`);
    }
    
    const user = dataStore.getUserById(userId);
    const userName = user ? user.name : 'System';
    
    // Update issue
    const updatedIssue = dataStore.updateIssue(issueId, {
        currentStage: targetStage,
        status: targetStageConfig.name,
        resolvedAt: targetStageConfig.final ? new Date().toISOString() : null
    });
    
    // Add workflow history entry
    dataStore.addWorkflowEntry({
        issueId,
        stage: targetStage,
        action: `Moved to ${targetStageConfig.name}`,
        performedBy: userId,
        performedByName: userName,
        comments
    });
    
    // Add audit log
    dataStore.addAuditEntry({
        issueId,
        action: 'STAGE_TRANSITION',
        performedBy: userId,
        details: {
            from: issue.currentStage,
            to: targetStage,
            comments
        }
    });
    
    return {
        issue: updatedIssue,
        transition: {
            from: issue.currentStage,
            to: targetStage,
            timestamp: new Date().toISOString()
        }
    };
}

/**
 * Get the full workflow path for an issue (what stages it will go through)
 */
function getExpectedWorkflowPath(issue) {
    const path = ['submitted', 'triage', 'investigation'];
    
    if (CONDITIONAL_RULES.rca(issue)) {
        path.push('rca');
    }
    
    path.push('qa_review');
    
    if (CONDITIONAL_RULES.legal_review(issue)) {
        path.push('legal_review');
    }
    
    if (CONDITIONAL_RULES.ar_review(issue)) {
        path.push('ar_review');
    }
    
    if (CONDITIONAL_RULES.leadership_approval(issue)) {
        path.push('leadership_approval');
    }
    
    if (CONDITIONAL_RULES.sustainability_testing(issue)) {
        path.push('sustainability_testing');
    }
    
    path.push('resolved');
    
    return path.map(stageId => ({
        stageId,
        ...WORKFLOW_STAGES[stageId],
        isRequired: !CONDITIONAL_RULES[stageId],
        isConditional: !!CONDITIONAL_RULES[stageId]
    }));
}

/**
 * Get workflow statistics
 */
function getWorkflowStats() {
    const issues = dataStore.getIssues();
    
    const stats = {
        byStage: {},
        avgTimeByStage: {},
        bottlenecks: []
    };
    
    // Count by stage
    for (const stage of Object.keys(WORKFLOW_STAGES)) {
        const stageIssues = issues.filter(i => i.currentStage === stage);
        stats.byStage[stage] = {
            count: stageIssues.length,
            name: WORKFLOW_STAGES[stage].name,
            color: WORKFLOW_STAGES[stage].color,
            totalExposure: stageIssues.reduce((sum, i) => sum + (i.financialExposure || 0), 0)
        };
        
        // Identify bottlenecks
        if (stageIssues.length > 2 && stage !== 'resolved') {
            stats.bottlenecks.push({
                stage,
                name: WORKFLOW_STAGES[stage].name,
                count: stageIssues.length,
                recommendation: `Consider adding resources to ${WORKFLOW_STAGES[stage].role} team`
            });
        }
    }
    
    return stats;
}

/**
 * Create an approval request
 */
function createApprovalRequest(issueId, approvalType, approverId) {
    const issue = dataStore.getIssueById(issueId);
    if (!issue) {
        throw new Error('Issue not found');
    }
    
    const approver = dataStore.getUserById(approverId);
    
    const approval = dataStore.createApproval({
        issueId,
        approvalType,
        approverId,
        approverName: approver ? approver.name : 'Unknown',
        status: 'Pending',
        requestedAt: new Date().toISOString()
    });
    
    return approval;
}

/**
 * Process approval decision
 */
function processApproval(approvalId, decision, comments = '') {
    const approval = dataStore.updateApproval(approvalId, {
        status: decision,
        decidedAt: new Date().toISOString(),
        comments
    });
    
    return approval;
}

module.exports = {
    getWorkflowDefinition,
    getAvailableActions,
    advanceIssue,
    getExpectedWorkflowPath,
    getWorkflowStats,
    createApprovalRequest,
    processApproval,
    WORKFLOW_STAGES
};
