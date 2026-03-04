/**
 * AI Service for Issues Management
 * Provides intelligent triage, summarization, and pattern detection
 * Powered by Azure OpenAI GPT-5 Mini
 */

require('dotenv').config();
const { AzureOpenAI } = require('openai');

// Initialize Azure OpenAI Client with timeout
let azureClient = null;

function getAzureClient() {
    if (!azureClient) {
        azureClient = new AzureOpenAI({
            apiKey: process.env.AZURE_OPENAI_API_KEY,
            endpoint: process.env.AZURE_OPENAI_ENDPOINT,
            apiVersion: process.env.AZURE_OPENAI_API_VERSION || '2024-02-15-preview',
            deployment: process.env.AZURE_OPENAI_DEPLOYMENT || 'GPT_5_MINI',
            timeout: 15000 // 15 second timeout
        });
    }
    return azureClient;
}

const DEPLOYMENT_NAME = process.env.AZURE_OPENAI_DEPLOYMENT || 'GPT_5_MINI';

// Risk rating thresholds by practice area
const RISK_THRESHOLDS = {
    'Property Tax': { veryLow: 5000, low: 15000, moderate: 50000, high: 100000 },
    'TCS': { veryLow: 10000, low: 25000, moderate: 75000, high: 150000 },
    'default': { veryLow: 5000, low: 20000, moderate: 50000, high: 100000 }
};

// Category keywords for classification
const CATEGORY_KEYWORDS = {
    'Data Entry Error': ['data entry', 'typo', 'incorrect data', 'wrong value', 'input error'],
    'Calculation Error': ['calculation', 'formula', 'math error', 'computed incorrectly', 'miscalculated'],
    'Process Delay': ['late', 'delayed', 'deadline', 'missed due date', 'timing'],
    'System Outage': ['system down', 'outage', 'portal', 'unavailable', 'downtime'],
    'Communication Gap': ['miscommunication', 'not informed', 'unclear', 'misunderstood'],
    'Missed Opportunity': ['missed', 'exemption', 'credit', 'failed to apply', 'overlooked'],
    'Compliance Issue': ['compliance', 'regulation', 'audit', 'penalty', 'violation'],
    'Client Data Issue': ['client provided', 'incomplete data', 'wrong information from client']
};

/**
 * Intelligent Issue Triage
 * Analyzes issue details and provides AI-powered recommendations using Azure OpenAI
 */
async function triageIssue(issue) {
    console.log('🤖 AI Triage: Analyzing issue with Azure OpenAI GPT-5 Mini...');
    
    try {
        const prompt = `You are an expert issue analyst for Ryan LLC, a professional services firm specializing in tax advisory.

Analyze the following issue and provide a JSON response with your assessment:

Issue Details:
- Title: ${issue.title || 'Not provided'}
- Description: ${issue.description || 'Not provided'}
- Issue Type: ${issue.issueType || 'Not specified'}
- Practice Area: ${issue.practiceArea || 'Not specified'}
- Division: ${issue.reportingDivision || 'Not specified'}
- Financial Exposure: $${issue.financialExposure || 0}
- Client: ${issue.clientName || 'Not specified'}

Provide your analysis in the following JSON format only (no markdown, no explanation):
{
    "suggestedRiskRating": "Very Low|Low|Moderate|High|Very High",
    "suggestedCategory": "Data Entry Error|Calculation Error|Process Delay|System Outage|Communication Gap|Missed Opportunity|Compliance Issue|Client Data Issue|General Issue",
    "confidence": 70-95,
    "reasoning": "Brief explanation of your assessment",
    "requiresRCA": true|false,
    "suggestedOwnerRole": "Issue Owner|Senior Issue Owner"
}

Consider:
- Financial exposure thresholds: Very Low (<$5K), Low ($5K-$20K), Moderate ($20K-$50K), High ($50K-$100K), Very High (>$100K)
- Issues rated Moderate or higher require Root Cause Analysis (RCA)
- High/Very High risk issues need Senior Issue Owner`;

        const response = await getAzureClient().chat.completions.create({
            model: DEPLOYMENT_NAME,
            messages: [
                { role: 'system', content: 'You are an expert issue management analyst. Always respond with valid JSON only.' },
                { role: 'user', content: prompt }
            ],
            max_completion_tokens: 500
        });

        const aiResponse = response.choices[0].message.content.trim();
        console.log('🤖 AI Response:', aiResponse);
        
        // Parse the JSON response
        const parsed = JSON.parse(aiResponse.replace(/```json\n?/g, '').replace(/```\n?/g, ''));
        
        return {
            suggestedRiskRating: parsed.suggestedRiskRating || calculateRiskRating(issue),
            suggestedCategory: parsed.suggestedCategory || 'General Issue',
            confidence: parsed.confidence || 85,
            reasoning: parsed.reasoning || 'AI analysis completed successfully.',
            requiresRCA: parsed.requiresRCA ?? ['Moderate', 'High', 'Very High'].includes(parsed.suggestedRiskRating),
            requiresSustainabilityTesting: parsed.requiresRCA ?? false,
            suggestedOwnerRole: parsed.suggestedOwnerRole || 'Issue Owner',
            processedAt: new Date().toISOString(),
            aiPowered: true,
            model: 'Azure OpenAI GPT-5 Mini'
        };
    } catch (error) {
        console.error('🤖 AI Triage Error:', error.message);
        // Fallback to rule-based triage
        return fallbackTriage(issue);
    }
}

/**
 * Fallback triage using rule-based approach
 */
function fallbackTriage(issue) {
    const suggestedRiskRating = calculateRiskRating(issue);
    const suggestedCategory = categorizeIssue(issue);
    const confidence = calculateConfidence(issue);
    const reasoning = generateReasoning(issue, suggestedRiskRating, suggestedCategory);
    const requiresRCA = ['Moderate', 'High', 'Very High'].includes(suggestedRiskRating);
    const suggestedOwnerRole = suggestOwner(issue, suggestedRiskRating);
    
    return {
        suggestedRiskRating,
        suggestedCategory,
        confidence,
        reasoning,
        requiresRCA,
        requiresSustainabilityTesting: requiresRCA,
        suggestedOwnerRole,
        processedAt: new Date().toISOString(),
        aiPowered: false,
        model: 'Rule-based fallback'
    };
}

/**
 * Generate Executive Summary for an Issue using Azure OpenAI
 */
async function generateSummary(issue, workflowHistory = []) {
    console.log('🤖 Generating AI Summary with Azure OpenAI GPT-5 Mini...');
    
    const daysOpen = issue.resolvedAt 
        ? Math.ceil((new Date(issue.resolvedAt) - new Date(issue.createdAt)) / (1000 * 60 * 60 * 24))
        : Math.ceil((new Date() - new Date(issue.createdAt)) / (1000 * 60 * 60 * 24));
    
    try {
        const historyText = workflowHistory.length > 0 
            ? workflowHistory.map(h => `- ${h.action} by ${h.performedByName} on ${new Date(h.timestamp).toLocaleDateString()}`).join('\n')
            : 'No workflow history yet';

        const prompt = `You are an executive summary writer for Ryan LLC's Issues Management System.

Generate a concise executive summary (2-3 sentences) for the following issue:

Issue: ${issue.title}
Description: ${issue.description || 'No description provided'}
Client: ${issue.clientName || 'Not specified'}
Risk Rating: ${issue.riskRating || 'Not rated'}
Financial Exposure: $${(issue.financialExposure || 0).toLocaleString()}
Current Status: ${issue.status} (${daysOpen} days open)
Current Stage: ${issue.currentStage}
Division: ${issue.reportingDivision || 'Not specified'}
Practice Area: ${issue.practiceArea || 'Not specified'}

Workflow History:
${historyText}

Write a professional executive summary that:
1. States the core issue clearly
2. Highlights financial impact if significant
3. Indicates current status and next steps
4. Uses professional business language

Respond with just the summary text, no JSON or formatting.`;

        const response = await getAzureClient().chat.completions.create({
            model: DEPLOYMENT_NAME,
            messages: [
                { role: 'system', content: 'You are a professional business writer specializing in executive summaries. Be concise and factual.' },
                { role: 'user', content: prompt }
            ],
            max_completion_tokens: 300
        });

        const summary = response.choices[0].message.content.trim();
        console.log('🤖 AI Summary Generated');
        
        return {
            summary,
            generatedAt: new Date().toISOString(),
            aiPowered: true,
            model: 'Azure OpenAI GPT-5 Mini',
            keyMetrics: {
                daysOpen,
                financialExposure: issue.financialExposure,
                riskRating: issue.riskRating,
                workflowSteps: workflowHistory.length
            }
        };
    } catch (error) {
        console.error('🤖 AI Summary Error:', error.message);
        // Fallback to rule-based summary
        return fallbackSummary(issue, workflowHistory, daysOpen);
    }
}

/**
 * Fallback summary using rule-based approach
 */
function fallbackSummary(issue, workflowHistory, daysOpen) {
    const summaryParts = [];
    
    if (issue.riskRating === 'High' || issue.riskRating === 'Very High') {
        summaryParts.push(`⚠️ HIGH PRIORITY: `);
    }
    
    summaryParts.push(`${issue.title}. `);
    
    if (issue.financialExposure > 0) {
        summaryParts.push(`Financial exposure: $${issue.financialExposure.toLocaleString()}. `);
    }
    
    if (issue.clientName) {
        summaryParts.push(`Client: ${issue.clientName}. `);
    }
    
    summaryParts.push(`Status: ${issue.status} (${daysOpen} days). `);
    
    if (workflowHistory.length > 0) {
        const lastAction = workflowHistory[workflowHistory.length - 1];
        summaryParts.push(`Last action: ${lastAction.action} by ${lastAction.performedByName}. `);
    }
    
    const nextSteps = determineNextSteps(issue);
    if (nextSteps) {
        summaryParts.push(`Next: ${nextSteps}`);
    }
    
    return {
        summary: summaryParts.join(''),
        generatedAt: new Date().toISOString(),
        aiPowered: false,
        model: 'Rule-based fallback',
        keyMetrics: {
            daysOpen,
            financialExposure: issue.financialExposure,
            riskRating: issue.riskRating,
            workflowSteps: workflowHistory.length
        }
    };
}

/**
 * Detect Patterns Across Issues with AI Enhancement
 */
async function detectPatterns(issues) {
    console.log('🤖 Detecting patterns with Azure OpenAI GPT-5 Mini...');
    
    const patterns = [];
    
    // Pattern 1: By Division
    const byDivision = groupBy(issues, 'reportingDivision');
    const divisionCounts = Object.entries(byDivision).map(([division, items]) => ({
        division,
        count: items.length,
        totalExposure: items.reduce((sum, i) => sum + (i.financialExposure || 0), 0)
    })).sort((a, b) => b.count - a.count);
    
    if (divisionCounts.length > 0 && divisionCounts[0].count >= 2) {
        patterns.push({
            type: 'Division Concentration',
            severity: 'Medium',
            description: `${divisionCounts[0].division} has ${divisionCounts[0].count} issues with $${divisionCounts[0].totalExposure.toLocaleString()} total exposure`,
            recommendation: `Review processes in ${divisionCounts[0].division} division for systemic improvements`,
            affectedIssues: byDivision[divisionCounts[0].division].map(i => i.id)
        });
    }
    
    // Pattern 2: By Category
    const byCategory = groupBy(issues.filter(i => i.aiSuggestedCategory), 'aiSuggestedCategory');
    const categoryCounts = Object.entries(byCategory).map(([category, items]) => ({
        category,
        count: items.length
    })).sort((a, b) => b.count - a.count);
    
    if (categoryCounts.length > 0 && categoryCounts[0].count >= 2) {
        patterns.push({
            type: 'Root Cause Pattern',
            severity: 'High',
            description: `${categoryCounts[0].count} issues attributed to "${categoryCounts[0].category}"`,
            recommendation: `Implement controls to prevent ${categoryCounts[0].category.toLowerCase()} issues`,
            affectedIssues: byCategory[categoryCounts[0].category].map(i => i.id)
        });
    }
    
    // Pattern 3: High-value issues
    const highValueIssues = issues.filter(i => i.financialExposure > 50000);
    if (highValueIssues.length >= 2) {
        patterns.push({
            type: 'High Exposure Cluster',
            severity: 'Critical',
            description: `${highValueIssues.length} issues with exposure > $50K, totaling $${highValueIssues.reduce((s, i) => s + i.financialExposure, 0).toLocaleString()}`,
            recommendation: 'Escalate for leadership review and prioritize resolution',
            affectedIssues: highValueIssues.map(i => i.id)
        });
    }
    
    // Pattern 4: Aging issues
    const now = new Date();
    const agingIssues = issues.filter(i => {
        if (i.resolvedAt) return false;
        const daysOpen = (now - new Date(i.createdAt)) / (1000 * 60 * 60 * 24);
        return daysOpen > 7;
    });
    
    if (agingIssues.length >= 1) {
        patterns.push({
            type: 'Aging Issues',
            severity: 'Medium',
            description: `${agingIssues.length} issues open for more than 7 days`,
            recommendation: 'Review and expedite resolution for aging issues',
            affectedIssues: agingIssues.map(i => i.id)
        });
    }
    
    // Generate AI insight for detected patterns
    let aiInsight = null;
    if (patterns.length > 0) {
        try {
            const patternSummary = patterns.map(p => `- ${p.type}: ${p.description}`).join('\n');
            const response = await getAzureClient().chat.completions.create({
                model: DEPLOYMENT_NAME,
                messages: [
                    { role: 'system', content: 'You are a business analyst expert. Provide brief, actionable insights.' },
                    { role: 'user', content: `Based on these detected patterns in our issues management system, provide a brief strategic insight (2-3 sentences):\n\n${patternSummary}\n\nTotal issues analyzed: ${issues.length}` }
                ],
                max_completion_tokens: 150
            });
            aiInsight = response.choices[0].message.content.trim();
        } catch (error) {
            console.error('🤖 Pattern AI Insight Error:', error.message);
            aiInsight = 'AI analysis unavailable. Review patterns above for actionable insights.';
        }
    }
    
    return {
        patterns,
        analyzedIssues: issues.length,
        generatedAt: new Date().toISOString(),
        aiInsight,
        aiPowered: true,
        model: 'Azure OpenAI GPT-5 Mini'
    };
}

/**
 * Smart Search - Find Similar Issues
 */
async function findSimilarIssues(issue, allIssues) {
    await simulateDelay(300);
    
    const similar = allIssues
        .filter(i => i.id !== issue.id)
        .map(candidate => {
            let score = 0;
            
            // Same division
            if (candidate.reportingDivision === issue.reportingDivision) score += 30;
            
            // Same practice area
            if (candidate.practiceArea === issue.practiceArea) score += 25;
            
            // Same client
            if (candidate.clientId === issue.clientId) score += 20;
            
            // Same category
            if (candidate.aiSuggestedCategory === issue.aiSuggestedCategory) score += 25;
            
            // Similar financial exposure (within 50%)
            if (issue.financialExposure > 0 && candidate.financialExposure > 0) {
                const ratio = Math.min(issue.financialExposure, candidate.financialExposure) / 
                             Math.max(issue.financialExposure, candidate.financialExposure);
                if (ratio > 0.5) score += 15 * ratio;
            }
            
            // Keyword matching in title/description
            const issueWords = (issue.title + ' ' + issue.description).toLowerCase().split(/\s+/);
            const candidateWords = (candidate.title + ' ' + candidate.description).toLowerCase().split(/\s+/);
            const commonWords = issueWords.filter(w => w.length > 4 && candidateWords.includes(w));
            score += Math.min(commonWords.length * 3, 15);
            
            return { ...candidate, similarityScore: Math.round(score) };
        })
        .filter(i => i.similarityScore > 30)
        .sort((a, b) => b.similarityScore - a.similarityScore)
        .slice(0, 5);
    
    return similar;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function calculateRiskRating(issue) {
    const thresholds = RISK_THRESHOLDS[issue.practiceArea] || RISK_THRESHOLDS.default;
    const exposure = issue.financialExposure || 0;
    
    if (exposure <= thresholds.veryLow) return 'Very Low';
    if (exposure <= thresholds.low) return 'Low';
    if (exposure <= thresholds.moderate) return 'Moderate';
    if (exposure <= thresholds.high) return 'High';
    return 'Very High';
}

function categorizeIssue(issue) {
    const text = (issue.title + ' ' + issue.description).toLowerCase();
    
    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
        if (keywords.some(kw => text.includes(kw))) {
            return category;
        }
    }
    
    return 'General Issue';
}

function calculateConfidence(issue) {
    let confidence = 70; // Base confidence
    
    if (issue.financialExposure > 0) confidence += 10;
    if (issue.description && issue.description.length > 100) confidence += 10;
    if (issue.practiceArea) confidence += 5;
    if (issue.clientId) confidence += 5;
    
    return Math.min(confidence, 95);
}

function generateReasoning(issue, riskRating, category) {
    const reasons = [];
    
    if (issue.financialExposure > 0) {
        reasons.push(`Financial exposure of $${issue.financialExposure.toLocaleString()} indicates ${riskRating.toLowerCase()} risk level`);
    }
    
    if (category !== 'General Issue') {
        reasons.push(`Issue description suggests ${category.toLowerCase()}`);
    }
    
    if (issue.practiceArea) {
        reasons.push(`${issue.practiceArea} practice area has specific risk thresholds applied`);
    }
    
    return reasons.join('. ') + '.';
}

function suggestOwner(issue, riskRating) {
    if (['High', 'Very High'].includes(riskRating)) {
        return 'Senior Issue Owner';
    }
    return 'Issue Owner';
}

function determineNextSteps(issue) {
    const stageActions = {
        'submitted': 'Awaiting triage by Issues Management team',
        'triage': 'Being reviewed for assignment and prioritization',
        'investigation': 'Under investigation by Issue Owner',
        'rca': 'Root Cause Analysis in progress',
        'qa_review': 'Quality review in progress',
        'legal_review': 'Legal team review required',
        'ar_review': 'Accounts Receivable review in progress',
        'leadership_approval': 'Pending leadership approval',
        'sustainability_testing': 'Sustainability testing in progress',
        'resolved': 'Issue has been resolved'
    };
    
    return stageActions[issue.currentStage] || 'Processing';
}

function groupBy(array, key) {
    return array.reduce((result, item) => {
        const groupKey = item[key] || 'Unknown';
        (result[groupKey] = result[groupKey] || []).push(item);
        return result;
    }, {});
}

function simulateDelay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
    triageIssue,
    generateSummary,
    detectPatterns,
    findSimilarIssues
};
