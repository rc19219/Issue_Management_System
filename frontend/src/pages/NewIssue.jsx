import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { issuesApi, lookupsApi, aiApi } from '../services/api';

function NewIssue({ currentUser }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [triaging, setTriaging] = useState(false);
  const [aiTriage, setAiTriage] = useState(null);
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    issueType: '',
    reportingDivision: currentUser?.division || '',
    practiceArea: '',
    financialExposure: '',
    clientId: '',
    clientName: '',
    engagementId: '',
    engagementName: '', 
    reporterId: currentUser?.id || 'USR001',
    reporterName: currentUser?.name || 'John Smith',
    issueOwnerId: '',
    issueOwnerName: ''
  });
  
  const [clients, setClients] = useState([]);
  const [engagements, setEngagements] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [practiceAreas, setPracticeAreas] = useState([]);
  const [issueTypes, setIssueTypes] = useState([]);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (formData.clientId) {
      loadEngagements(formData.clientId);
    } else {
      setEngagements([]);
      setFormData(prev => ({ ...prev, engagementId: '', engagementName: '' }));
    }
  }, [formData.clientId]);

  // Trigger AI triage when relevant fields change
  useEffect(() => {
    if (formData.title && formData.description && formData.description.length > 20) {
      triggerAiTriage();
    }
  }, [formData.title, formData.description, formData.financialExposure, formData.practiceArea]);

  async function loadLookups() {
    try {
      const [clientsRes, divisionsRes, practiceRes, typesRes, usersRes] = await Promise.all([
        lookupsApi.getClients(),
        lookupsApi.getDivisions(),
        lookupsApi.getPracticeAreas(),
        lookupsApi.getIssueTypes(),
        lookupsApi.getUsers()
      ]);
      setClients(clientsRes.data);
      setDivisions(divisionsRes.data);
      setPracticeAreas(practiceRes.data);
      setIssueTypes(typesRes.data);
      setUsers(usersRes.data || []);
    } catch (error) {
      console.error('Failed to load lookups:', error);
    }
  }

  async function loadEngagements(clientId) {
    try {
      const res = await lookupsApi.getEngagements(clientId);
      setEngagements(res.data);
    } catch (error) {
      console.error('Failed to load engagements:', error);
    }
  }

  async function triggerAiTriage() {
    try {
      setTriaging(true);
      const res = await aiApi.triage({
        title: formData.title,
        description: formData.description,
        financialExposure: parseFloat(formData.financialExposure) || 0,
        practiceArea: formData.practiceArea,
        division: formData.reportingDivision
      });
      setAiTriage(res.data);
    } catch (error) {
      console.error('AI triage failed:', error);
    } finally {
      setTriaging(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    
    if (!formData.title || !formData.description || !formData.issueType) {
      alert('Please fill in all required fields');
      return;
    }
    
    try {
      setLoading(true);
      
      const submitData = {
        ...formData,
        financialExposure: parseFloat(formData.financialExposure) || 0,
        isEngagementBased: formData.issueType === 'service_delivery',
        riskRating: aiTriage?.suggestedRiskRating
      };
      
      const res = await issuesApi.create(submitData);
      
      if (res.success) {
        navigate(`/issues/${res.data.id}`);
      }
    } catch (error) {
      console.error('Failed to create issue:', error);
      alert('Failed to create issue. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleChange(field, value) {
    setFormData(prev => ({ ...prev, [field]: value }));
  }

  function handleClientChange(clientId) {
    const client = clients.find(c => c.id === clientId);
    setFormData(prev => ({
      ...prev,
      clientId,
      clientName: client?.name || '',
      engagementId: '',
      engagementName: ''
    }));
  }

  function handleEngagementChange(engagementId) {
    const engagement = engagements.find(e => e.id === engagementId);
    setFormData(prev => ({
      ...prev,
      engagementId,
      engagementName: engagement?.name || '',
      practiceArea: engagement?.practiceArea || prev.practiceArea
    }));
  }

  const selectedIssueType = issueTypes.find(t => t.value === formData.issueType);
  const requiresClient = selectedIssueType?.requiresClient;

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Report New Issue</h1>
          <p className="page-subtitle">Submit a service delivery issue for tracking and resolution</p>
        </div>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: '1fr 380px' }}>
        {/* Form */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Issue Details</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              {/* Issue Type */}
              <div className="form-group">
                <label className="form-label">
                  Issue Type <span className="required">*</span>
                </label>
                <select
                  className="form-control"
                  value={formData.issueType}
                  onChange={(e) => handleChange('issueType', e.target.value)}
                  required
                >
                  <option value="">Select issue type...</option>
                  {issueTypes.map(type => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
                {selectedIssueType && (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    {selectedIssueType.description}
                  </div>
                )}
              </div>

              {/* Client & Engagement (conditional) */}
              {requiresClient && (
                <>
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Client</label>
                      <select
                        className="form-control"
                        value={formData.clientId}
                        onChange={(e) => handleClientChange(e.target.value)}
                      >
                        <option value="">Select client...</option>
                        {clients.map(client => (
                          <option key={client.id} value={client.id}>{client.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Engagement</label>
                      <select
                        className="form-control"
                        value={formData.engagementId}
                        onChange={(e) => handleEngagementChange(e.target.value)}
                        disabled={!formData.clientId}
                      >
                        <option value="">Select engagement...</option>
                        {engagements.map(eng => (
                          <option key={eng.id} value={eng.id}>{eng.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {/* Title */}
              <div className="form-group">
                <label className="form-label">
                  Issue Title <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Brief description of the issue"
                  value={formData.title}
                  onChange={(e) => handleChange('title', e.target.value)}
                  required
                />
              </div>

              {/* Description */}
              <div className="form-group">
                <label className="form-label">
                  Description <span className="required">*</span>
                </label>
                <textarea
                  className="form-control"
                  placeholder="Provide detailed information about the issue, including context, impact, and any relevant background..."
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  required
                />
              </div>

              <div className="grid-2">
                {/* Division */}
                <div className="form-group">
                  <label className="form-label">Reporting Division</label>
                  <select
                    className="form-control"
                    value={formData.reportingDivision}
                    onChange={(e) => handleChange('reportingDivision', e.target.value)}
                  >
                    <option value="">Select division...</option>
                    {divisions.map(div => (
                      <option key={div} value={div}>{div}</option>
                    ))}
                  </select>
                </div>

                {/* Practice Area */}
                <div className="form-group">
                  <label className="form-label">Practice Area</label>
                  <select
                    className="form-control"
                    value={formData.practiceArea}
                    onChange={(e) => handleChange('practiceArea', e.target.value)}
                  >
                    <option value="">Select practice area...</option>
                    {practiceAreas.map(area => (
                      <option key={area} value={area}>{area}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Assign To */}
              <div className="form-group">
                <label className="form-label">Assign To (Optional)</label>
                <select
                  className="form-control"
                  value={formData.issueOwnerId}
                  onChange={(e) => handleOwnerChange(e.target.value)}
                >
                  <option value="">Unassigned - Will be assigned during triage</option>
                  {users.map(user => (
                    <option key={user.id} value={user.id}>{user.name} ({user.role})</option>
                  ))}
                </select>
                {formData.issueOwnerId && (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px' }}>
                    ✓ Will be assigned to {formData.issueOwnerName}
                  </div>
                )}
              </div>

              {/* Financial Exposure */}
              <div className="form-group">
                <label className="form-label">Estimated Financial Exposure (USD)</label>
                <input
                  type="number"
                  className="form-control"
                  placeholder="0.00"
                  value={formData.financialExposure}
                  onChange={(e) => handleChange('financialExposure', e.target.value)}
                  min="0"
                  step="0.01"
                />
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Include any potential client refunds, penalties, or costs
                </div>
              </div>

              {/* Submit */}
              <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Submitting...' : 'Submit Issue'}
                </button>
                <button 
                  type="button" 
                  className="btn btn-secondary"
                  onClick={() => navigate('/issues')}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* AI Triage Panel */}
        <div>
          <div className="card" style={{ position: 'sticky', top: '24px' }}>
            <div className="card-header">
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
                AI Triage
              </h3>
            </div>
            <div className="card-body">
              {!formData.title && !formData.description ? (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{ opacity: 0.5, marginBottom: '12px' }}>
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                  </svg>
                  <p style={{ fontSize: '14px' }}>Start entering issue details to see AI-powered recommendations</p>
                </div>
              ) : triaging ? (
                <div className="loading" style={{ padding: '30px' }}>
                  <div className="spinner"></div>
                  Analyzing issue...
                </div>
              ) : aiTriage ? (
                <div>
                  <div className="ai-insight" style={{ marginBottom: '16px' }}>
                    <div className="ai-insight-content">
                      <div className="ai-insight-title">Suggested Risk Rating</div>
                      <div style={{ marginTop: '8px' }}>
                        <span className={`risk-badge ${aiTriage.suggestedRiskRating?.toLowerCase().replace(' ', '-')}`} style={{ fontSize: '14px', padding: '6px 14px' }}>
                          {aiTriage.suggestedRiskRating}
                        </span>
                      </div>
                      <div className="ai-insight-confidence">
                        Confidence: {aiTriage.confidence}%
                      </div>
                    </div>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '13px', fontWeight: '500', marginBottom: '8px' }}>Suggested Category</div>
                    <div style={{ 
                      padding: '10px 14px', 
                      background: 'var(--bg-tertiary)', 
                      borderRadius: '6px',
                      fontSize: '14px'
                    }}>
                      {aiTriage.suggestedCategory}
                    </div>
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '13px', fontWeight: '500', marginBottom: '8px' }}>Analysis</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
                      {aiTriage.reasoning}
                    </div>
                  </div>

                  <div style={{ 
                    padding: '12px', 
                    background: aiTriage.requiresRCA ? 'rgba(245, 158, 11, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                    borderRadius: '6px',
                    fontSize: '13px'
                  }}>
                    {aiTriage.requiresRCA ? (
                      <span style={{ color: 'var(--risk-moderate)' }}>
                        ⚠️ This issue will require Root Cause Analysis (RCA)
                      </span>
                    ) : (
                      <span style={{ color: 'var(--risk-very-low)' }}>
                        ✓ Standard workflow - no RCA required
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
                  <p style={{ fontSize: '14px' }}>Add more details to see AI analysis</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NewIssue;
