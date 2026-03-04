import axios from 'axios';

const API_BASE = '/api';

// Create axios instance with user context
const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add user context to requests
api.interceptors.request.use((config) => {
  // Get user from localStorage or use default
  const userId = localStorage.getItem('userId') || 'user-1';
  const userRole = localStorage.getItem('userRole') || 'Team Member';
  
  config.headers['x-user-id'] = userId;
  config.headers['x-user-role'] = userRole;
  
  return config;
});

// Response interceptor
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('API Error:', error);
    throw error.response?.data || error;
  }
);

// Issues API - Core
export const issuesApi = {
  getAll: (filters = {}) => api.get('/issues', { params: filters }),
  getById: (id) => api.get(`/issues/${id}`),
  create: (data) => api.post('/issues', data),
  update: (id, data) => api.put(`/issues/${id}`, data),
  submitRCA: (id, data) => api.post(`/issues/${id}/rca`, data)
};

// Enhanced Issues API
export const enhancedIssuesApi = {
  search: (filters) => api.get('/enhanced-issues/search', { params: filters }),
  markUrgent: (id, isUrgent, reason) => {
    const userId = localStorage.getItem('userId') || 'user-1';
    const userName = localStorage.getItem('userName') || 'John Smith';
    return api.post(`/enhanced-issues/${id}/urgent`, { isUrgent, reason, userId, userName });
  },
  cancel: (id, reason) => {
    const userId = localStorage.getItem('userId') || 'user-1';
    const userName = localStorage.getItem('userName') || 'John Smith';
    return api.post(`/enhanced-issues/${id}/cancel`, { reason, userId, userName });
  },
  linkIssues: (id, linkedIssueId, linkType) => api.post(`/enhanced-issues/${id}/link`, { linkedIssueId, linkType }),
  setLegalHold: (id, isLegalHold, reason) => {
    const userId = localStorage.getItem('userId') || 'user-1';
    const userName = localStorage.getItem('userName') || 'John Smith';
    return api.post(`/enhanced-issues/${id}/legal-hold`, { isLegalHold, reason, userId, userName });
  },
  submitDualRCA: (id, data) => api.post(`/enhanced-issues/${id}/dual-rca`, data),
  getFinancialByEngagement: (id) => api.get(`/enhanced-issues/${id}/financials-by-engagement`),
  updateEngagementFinancial: (id, engagementId, data) => 
    api.put(`/enhanced-issues/${id}/engagement-financial/${engagementId}`, data),
  submitSustainabilityTest: (id, data) => api.post(`/enhanced-issues/${id}/sustainability-test`, data),
  getSustainabilityTests: (id) => api.get(`/enhanced-issues/${id}/sustainability-tests`),
  bulkUpload: (issues) => api.post('/enhanced-issues/bulk-upload', { issues })
};

// Tasks API
export const tasksApi = {
  getAll: (filters = {}) => api.get('/tasks', { params: filters }),
  getByIssue: (issueId) => api.get(`/tasks/issue/${issueId}`),
  getOverdue: () => api.get('/tasks/overdue'),
  getDueSoon: (days = 7) => api.get('/tasks/due-soon', { params: { days } }),
  getById: (id) => api.get(`/tasks/${id}`),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  complete: (id, completionNotes) => api.post(`/tasks/${id}/complete`, { completionNotes }),
  reopen: (id, reason) => api.post(`/tasks/${id}/reopen`, { reason }),
  requestExtension: (id, newDueDate, reason) => 
    api.post(`/tasks/${id}/request-extension`, { newDueDate, reason }),
  link: (id, linkedTaskId, linkType) => api.post(`/tasks/${id}/link`, { linkedTaskId, linkType }),
  bulkApprove: (taskIds) => api.post('/tasks/bulk-approve', { taskIds }),
  validateComplete: (issueId) => api.get(`/tasks/validate-complete/${issueId}`)
};

// Comments API
export const commentsApi = {
  getByIssue: (issueId) => api.get(`/comments/issue/${issueId}`),
  getByField: (issueId, fieldName) => api.get(`/comments/issue/${issueId}/field/${fieldName}`),
  create: (data) => api.post('/comments', data),
  update: (id, content) => api.put(`/comments/${id}`, { content }),
  delete: (id) => api.delete(`/comments/${id}`)
};

// Attachments API
export const attachmentsApi = {
  getByIssue: (issueId, includeACP = false) => 
    api.get(`/attachments/issue/${issueId}`, { params: { includeACP } }),
  upload: (formData) => api.post('/attachments/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  download: (id) => `${API_BASE}/attachments/${id}/download`,
  getMetadata: (id) => api.get(`/attachments/${id}`),
  updateMetadata: (id, data) => api.put(`/attachments/${id}`, data),
  delete: (id) => api.delete(`/attachments/${id}`)
};

// Approvals API
export const approvalsApi = {
  getPending: (approverId) => api.get('/approvals/pending', { params: { approverId } }),
  getByIssue: (issueId) => api.get(`/approvals/issue/${issueId}`),
  getById: (id) => api.get(`/approvals/${id}`),
  create: (data) => api.post('/approvals', data),
  approve: (id, comments) => api.post(`/approvals/${id}/approve`, { comments }),
  reject: (id, reason) => api.post(`/approvals/${id}/reject`, { reason }),
  decide: (id, decision, approverId, approverName, comments) => 
    api.put(`/approvals/${id}/decide`, { decision, approverId, approverName, comments }),
  processEmailAction: (token) => api.get('/approvals/email-action', { params: { token } }),
  bulkApprove: (approvalIds, comments) => api.post('/approvals/bulk-approve', { approvalIds, comments }),
  assignResolutionApprovers: (issueId, approverIds, assignedBy, assignedByName, comments) =>
    api.post('/approvals/resolution/assign', { issueId, approverIds, assignedBy, assignedByName, comments }),
  getResolutionApproval: (issueId) => api.get(`/approvals/resolution/${issueId}`)
};

// Notifications API
export const notificationsApi = {
  getAll: (userId) => api.get('/notifications', { params: { userId } }),
  getUnreadCount: (userId) => api.get('/notifications/unread-count', { params: { userId } }),
  markAsRead: (id) => api.post(`/notifications/${id}/read`),
  markAllAsRead: (userId) => api.post('/notifications/mark-all-read', { userId })
};

// Workflow API
export const workflowApi = {
  getDefinition: () => api.get('/workflow/definition'),
  getStats: () => api.get('/workflow/stats'),
  getActions: (issueId) => api.get(`/workflow/${issueId}/actions`),
  getPath: (issueId) => api.get(`/workflow/${issueId}/path`),
  getHistory: (issueId) => api.get(`/workflow/${issueId}/history`),
  advance: (issueId, targetStage, userId, comments) => 
    api.post(`/workflow/${issueId}/advance`, { targetStage, userId, comments })
};

// Analytics API - Core
export const analyticsApi = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getByDivision: () => api.get('/analytics/by-division'),
  getByPractice: () => api.get('/analytics/by-practice'),
  getByClient: () => api.get('/analytics/by-client'),
  getWorkflow: () => api.get('/analytics/workflow'),
  getTrends: () => api.get('/analytics/trends')
};

// Enhanced Analytics API
export const enhancedAnalyticsApi = {
  getDashboard: (filters = {}) => api.get('/enhanced-analytics/dashboard', { params: filters }),
  getHeatMap: (groupBy) => api.get('/enhanced-analytics/heat-map', { params: { groupBy } }),
  getByTeamMember: (role) => api.get('/enhanced-analytics/by-team-member', { params: { role } }),
  getByDivision: () => api.get('/enhanced-analytics/by-division'),
  getByPractice: () => api.get('/enhanced-analytics/by-practice'),
  getByClient: () => api.get('/enhanced-analytics/by-client'),
  getByRootCause: () => api.get('/enhanced-analytics/by-root-cause'),
  getTrends: (period = 'weekly') => api.get('/enhanced-analytics/trends', { params: { period } }),
  getFinancialSummary: () => api.get('/enhanced-analytics/financial-summary'),
  getTaskSummary: () => api.get('/enhanced-analytics/task-summary'),
  export: (format, reportType) => api.get('/enhanced-analytics/export', { params: { format, reportType } })
};

// AI API
export const aiApi = {
  triage: (data) => api.post('/ai/triage', data),
  getSummary: (issueId) => api.get(`/ai/summary/${issueId}`),
  getPatterns: () => api.get('/ai/patterns'),
  getSimilar: (issueId) => api.get(`/ai/similar/${issueId}`)
};

// Lookups API - Enhanced
export const lookupsApi = {
  getClients: (search = '') => api.get('/lookups/clients', { params: { search } }),
  getEngagements: (clientId = '') => api.get('/lookups/engagements', { params: { clientId } }),
  getUsers: (filters = {}) => api.get('/lookups/users', { params: filters }),
  getUserHierarchy: (userId) => api.get(`/lookups/users/${userId}/hierarchy`),
  getDivisions: () => api.get('/lookups/divisions'),
  getPracticeAreas: () => api.get('/lookups/practice-areas'),
  getRiskRatings: () => api.get('/lookups/risk-ratings'),
  getIssueTypes: () => api.get('/lookups/issue-types'),
  getRootCauseCategories: () => api.get('/lookups/root-cause-categories'),
  getTaskTypes: () => api.get('/lookups/task-types'),
  getApprovalTypes: () => api.get('/lookups/approval-types'),
  getMitigationTypes: () => api.get('/lookups/mitigation-types'),
  getRolePermissions: (role) => api.get('/lookups/role-permissions', { params: { role } }),
  getWorkflowStages: () => api.get('/lookups/workflow-stages'),
  getStatuses: () => api.get('/lookups/statuses'),
  getDOAThresholds: () => api.get('/lookups/doa-thresholds'),
  getRegions: () => api.get('/lookups/regions'),
  getOffices: () => api.get('/lookups/offices')
};

// Audit Log API
export const auditApi = {
  getLogs: (filters = {}) => api.get('/audit-log', { params: filters })
};

// Health API
export const healthApi = {
  check: () => api.get('/health')
};

export default api;
