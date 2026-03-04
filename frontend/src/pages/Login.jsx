import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

function Login({ onLogin }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const demoUsers = [
    { email: 'john.smith@ryan.com', role: 'Reporter', name: 'John Smith' },
    { email: 'admin@ryan.com', role: 'System Admin', name: 'Admin User' },
    { email: 'sarah.johnson@ryan.com', role: 'Issue Owner', name: 'Sarah Johnson' },
    { email: 'mike.davis@ryan.com', role: 'IM', name: 'Mike Davis' }
  ];

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    
    if (!formData.email || !formData.password) {
      setError('Please enter both email and password');
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post('/api/auth/login', {
        email: formData.email,
        password: formData.password
      });

      if (response.data.success) {
        const user = response.data.user;
        
        // Store in localStorage
        localStorage.setItem('userId', user.id);
        localStorage.setItem('userName', user.name);
        localStorage.setItem('userRole', user.role);
        localStorage.setItem('userDivision', user.division);
        localStorage.setItem('userEmail', user.email);
        localStorage.setItem('isAuthenticated', 'true');
        
        // Call parent callback
        if (onLogin) {
          onLogin(user);
        }
        
        // Navigate to dashboard
        navigate('/');
      } else {
        setError(response.data.error || 'Login failed');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.error || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  }

  function handleDemoLogin(user) {
    setFormData({
      email: user.email,
      password: 'password123'
    });
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '440px',
        background: 'white',
        borderRadius: '12px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          padding: '40px 32px',
          textAlign: 'center',
          color: 'white'
        }}>
          <div style={{ fontSize: '32px', fontWeight: '700', marginBottom: '8px' }}>
            RYAN
          </div>
          <div style={{ fontSize: '16px', opacity: 0.9 }}>
            Issues Management System
          </div>
        </div>

        {/* Form */}
        <div style={{ padding: '32px' }}>
          <h2 style={{ 
            fontSize: '24px', 
            fontWeight: '600', 
            marginBottom: '8px',
            color: '#1a202c'
          }}>
            Welcome Back
          </h2>
          <p style={{ 
            fontSize: '14px', 
            color: '#718096',
            marginBottom: '32px'
          }}>
            Sign in to access your dashboard
          </p>

          {error && (
            <div style={{
              padding: '12px 16px',
              background: '#fee',
              border: '1px solid #fcc',
              borderRadius: '6px',
              color: '#c33',
              fontSize: '14px',
              marginBottom: '20px'
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                fontSize: '14px',
                fontWeight: '500',
                color: '#374151',
                marginBottom: '6px'
              }}>
                Email Address
              </label>
              <input
                type="email"
                className="form-control"
                placeholder="you@ryan.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                style={{ fontSize: '15px' }}
              />
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{
                display: 'block',
                fontSize: '14px',
                fontWeight: '500',
                color: '#374151',
                marginBottom: '6px'
              }}>
                Password
              </label>
              <input
                type="password"
                className="form-control"
                placeholder="Enter your password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                style={{ fontSize: '15px' }}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{
                width: '100%',
                padding: '12px',
                fontSize: '15px',
                fontWeight: '600',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                border: 'none'
              }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Demo Users */}
          <div style={{ marginTop: '32px', paddingTop: '24px', borderTop: '1px solid #e5e7eb' }}>
            <p style={{ 
              fontSize: '13px', 
              color: '#6b7280', 
              marginBottom: '12px',
              fontWeight: '500'
            }}>
              Quick Login (Demo):
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {demoUsers.map((user, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleDemoLogin(user)}
                  style={{
                    padding: '10px 14px',
                    background: '#f9fafb',
                    border: '1px solid #e5e7eb',
                    borderRadius: '6px',
                    fontSize: '13px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f3f4f6';
                    e.currentTarget.style.borderColor = '#d1d5db';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#f9fafb';
                    e.currentTarget.style.borderColor = '#e5e7eb';
                  }}
                >
                  <div>
                    <div style={{ fontWeight: '500', color: '#374151' }}>{user.name}</div>
                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>{user.email}</div>
                  </div>
                  <div style={{
                    fontSize: '11px',
                    padding: '3px 8px',
                    background: user.role === 'System Admin' ? '#fef3c7' : '#e0e7ff',
                    color: user.role === 'System Admin' ? '#92400e' : '#3730a3',
                    borderRadius: '4px',
                    fontWeight: '500'
                  }}>
                    {user.role}
                  </div>
                </button>
              ))}
            </div>
            <p style={{ 
              fontSize: '12px', 
              color: '#9ca3af', 
              marginTop: '12px',
              fontStyle: 'italic'
            }}>
              Password for all demo accounts: <strong>password123</strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
