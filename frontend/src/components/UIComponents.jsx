/**
 * Reusable UI Components
 * Status badges, urgency indicators, and other common UI elements
 */

// Status Badge Component
export const StatusBadge = ({ status }) => {
  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'submitted': return 'bg-gray-100 text-gray-800';
      case 'triage': return 'bg-blue-100 text-blue-800';
      case 'investigation': return 'bg-yellow-100 text-yellow-800';
      case 'qa review': return 'bg-purple-100 text-purple-800';
      case 'rca': return 'bg-orange-100 text-orange-800';
      case 'legal review': return 'bg-red-100 text-red-800';
      case 'remediation': return 'bg-pink-100 text-pink-800';
      case 'sustainability testing': return 'bg-indigo-100 text-indigo-800';
      case 'pending closure': return 'bg-teal-100 text-teal-800';
      case 'resolved': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-gray-400 text-white';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(status)}`}>
      {status}
    </span>
  );
};

// Risk Rating Badge
export const RiskBadge = ({ rating }) => {
  const getRiskColor = (rating) => {
    switch (rating?.toLowerCase()) {
      case 'very low': return 'bg-green-500 text-white';
      case 'low': return 'bg-green-300 text-green-900';
      case 'moderate': return 'bg-yellow-400 text-yellow-900';
      case 'high': return 'bg-red-400 text-white';
      case 'very high': return 'bg-red-600 text-white';
      default: return 'bg-gray-200 text-gray-800';
    }
  };

  return (
    <span className={`px-2 py-1 rounded text-xs font-medium ${getRiskColor(rating)}`}>
      {rating || 'Unrated'}
    </span>
  );
};

// Urgency Indicator
export const UrgencyIndicator = ({ isUrgent, reason }) => {
  if (!isUrgent) return null;

  return (
    <div className="inline-flex items-center gap-1 px-2 py-1 bg-red-600 text-white rounded-full text-xs font-bold animate-pulse">
      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
      </svg>
      URGENT
      {reason && <span className="ml-1 font-normal">({reason})</span>}
    </div>
  );
};

// Legal Hold Badge
export const LegalHoldBadge = ({ isLegalHold }) => {
  if (!isLegalHold) return null;

  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-600 text-white rounded text-xs font-medium">
      🔒 Legal Hold
    </span>
  );
};

// ACP Badge
export const ACPBadge = ({ isACP }) => {
  if (!isACP) return null;

  return (
    <span className="inline-flex items-center px-2 py-0.5 bg-yellow-200 text-yellow-800 rounded text-xs font-medium">
      ACP
    </span>
  );
};

// Priority Badge
export const PriorityBadge = ({ priority }) => {
  const getPriorityStyle = (priority) => {
    switch (priority?.toLowerCase()) {
      case 'critical': return 'bg-red-600 text-white';
      case 'high': return 'bg-orange-500 text-white';
      case 'medium': return 'bg-yellow-400 text-yellow-900';
      case 'low': return 'bg-gray-300 text-gray-700';
      default: return 'bg-gray-200 text-gray-800';
    }
  };

  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getPriorityStyle(priority)}`}>
      {priority}
    </span>
  );
};

// Financial Exposure Display
export const FinancialExposure = ({ amount, label = 'Exposure' }) => {
  const formatAmount = (val) => {
    if (!val && val !== 0) return '$0';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(val);
  };

  const getAmountColor = (val) => {
    if (!val || val < 10000) return 'text-gray-700';
    if (val < 50000) return 'text-yellow-600';
    if (val < 100000) return 'text-orange-600';
    return 'text-red-600';
  };

  return (
    <div>
      <span className="text-xs text-gray-500">{label}</span>
      <div className={`font-semibold ${getAmountColor(amount)}`}>
        {formatAmount(amount)}
      </div>
    </div>
  );
};

// Due Date Display with warning
export const DueDate = ({ date, status }) => {
  if (!date) return <span className="text-gray-400">No due date</span>;

  const dueDate = new Date(date);
  const now = new Date();
  const diffDays = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
  const isOverdue = diffDays < 0 && status !== 'Completed';
  const isDueSoon = diffDays >= 0 && diffDays <= 3 && status !== 'Completed';

  return (
    <span className={`
      ${isOverdue ? 'text-red-600 font-medium' : ''}
      ${isDueSoon ? 'text-orange-600 font-medium' : ''}
    `}>
      {isOverdue && '⚠️ '}
      {dueDate.toLocaleDateString()}
      {isOverdue && ` (${Math.abs(diffDays)} days overdue)`}
      {isDueSoon && ` (${diffDays} days left)`}
    </span>
  );
};

// Loading Spinner
export const LoadingSpinner = ({ size = 'md', message = 'Loading...' }) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12'
  };

  return (
    <div className="flex flex-col items-center justify-center p-8">
      <div className={`${sizeClasses[size]} border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin`} />
      {message && <p className="mt-2 text-gray-600">{message}</p>}
    </div>
  );
};

// Empty State
export const EmptyState = ({ icon = '📭', title, message, action }) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center">
      <span className="text-6xl mb-4">{icon}</span>
      <h3 className="text-lg font-medium text-gray-700">{title}</h3>
      {message && <p className="mt-1 text-gray-500">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};

// Stat Card
export const StatCard = ({ label, value, change, icon, color = 'blue' }) => {
  const colorClasses = {
    blue: 'bg-blue-500',
    green: 'bg-green-500',
    yellow: 'bg-yellow-500',
    red: 'bg-red-500',
    purple: 'bg-purple-500'
  };

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
          {change && (
            <p className={`text-xs mt-1 ${change > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {change > 0 ? '↑' : '↓'} {Math.abs(change)}% from last period
            </p>
          )}
        </div>
        {icon && (
          <div className={`${colorClasses[color]} p-3 rounded-full text-white text-xl`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
};
