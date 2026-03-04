/**
 * Heat Map Component
 * Displays issue distribution heat map with drill-down capability
 * Implements requirement: REQ 62
 */

import { useState, useEffect } from 'react';
import { enhancedAnalyticsApi } from '../services/api';

const HeatMap = ({ initialGroupBy = 'division' }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [groupBy, setGroupBy] = useState(initialGroupBy);
  const [selectedItem, setSelectedItem] = useState(null);

  const groupByOptions = [
    { value: 'division', label: 'Division' },
    { value: 'practice', label: 'Practice Area' },
    { value: 'client', label: 'Client' },
    { value: 'owner', label: 'Issue Owner' },
    { value: 'cp', label: 'Client Principal' },
    { value: 'ep', label: 'Engagement Principal' },
    { value: 'em', label: 'Engagement Manager' },
    { value: 'region', label: 'Region' },
    { value: 'office', label: 'Office' }
  ];

  useEffect(() => {
    loadHeatMapData();
  }, [groupBy]);

  const loadHeatMapData = async () => {
    try {
      setLoading(true);
      const response = await enhancedAnalyticsApi.getHeatMap(groupBy);
      setData(response.data || []);
    } catch (error) {
      console.error('Failed to load heat map data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getColorIntensity = (count, maxCount) => {
    if (maxCount === 0) return 'bg-gray-100';
    const intensity = Math.ceil((count / maxCount) * 5);
    
    switch (intensity) {
      case 1: return 'bg-blue-100 text-blue-800';
      case 2: return 'bg-blue-200 text-blue-800';
      case 3: return 'bg-blue-300 text-blue-900';
      case 4: return 'bg-blue-400 text-white';
      case 5: return 'bg-blue-600 text-white';
      default: return 'bg-gray-100';
    }
  };

  const getRiskColor = (risk) => {
    switch (risk?.toLowerCase()) {
      case 'very high': return 'bg-red-600 text-white';
      case 'high': return 'bg-red-400 text-white';
      case 'moderate': return 'bg-yellow-400 text-yellow-900';
      case 'low': return 'bg-green-300 text-green-900';
      case 'very low': return 'bg-green-500 text-white';
      default: return 'bg-gray-200';
    }
  };

  const maxCount = Math.max(...data.map(d => d.totalIssues || 0), 1);
  const totalIssues = data.reduce((sum, d) => sum + (d.totalIssues || 0), 0);
  const totalExposure = data.reduce((sum, d) => sum + (d.totalExposure || 0), 0);

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-8 text-center">
        Loading heat map...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Header */}
      <div className="p-4 border-b">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-semibold">Issues Heat Map</h3>
          <select
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value)}
            className="px-3 py-2 border rounded-md text-sm"
          >
            {groupByOptions.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div className="mt-2 flex gap-4 text-sm text-gray-600">
          <span>Total: {totalIssues} issues</span>
          <span>Exposure: ${totalExposure.toLocaleString()}</span>
        </div>
      </div>

      {/* Heat Map Grid */}
      <div className="p-4">
        {data.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            No data available for this grouping
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {data.map((item, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-lg cursor-pointer transition-all hover:scale-105 ${
                  getColorIntensity(item.totalIssues, maxCount)
                } ${selectedItem === idx ? 'ring-2 ring-blue-600' : ''}`}
                onClick={() => setSelectedItem(selectedItem === idx ? null : idx)}
              >
                <h4 className="font-medium truncate" title={item.name}>
                  {item.name || 'Unknown'}
                </h4>
                <div className="mt-2 text-2xl font-bold">
                  {item.totalIssues || 0}
                </div>
                <div className="text-xs opacity-80">
                  issues
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Legend */}
        <div className="mt-4 flex items-center justify-center gap-2 text-xs">
          <span className="text-gray-600">Fewer</span>
          <div className="flex gap-1">
            <div className="w-6 h-4 bg-blue-100 rounded" />
            <div className="w-6 h-4 bg-blue-200 rounded" />
            <div className="w-6 h-4 bg-blue-300 rounded" />
            <div className="w-6 h-4 bg-blue-400 rounded" />
            <div className="w-6 h-4 bg-blue-600 rounded" />
          </div>
          <span className="text-gray-600">More</span>
        </div>
      </div>

      {/* Drill-down Details */}
      {selectedItem !== null && data[selectedItem] && (
        <div className="p-4 border-t bg-gray-50">
          <h4 className="font-medium mb-3">
            Details: {data[selectedItem].name}
          </h4>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div className="bg-white p-3 rounded shadow-sm">
              <div className="text-2xl font-bold text-blue-600">
                {data[selectedItem].totalIssues || 0}
              </div>
              <div className="text-xs text-gray-600">Total Issues</div>
            </div>
            <div className="bg-white p-3 rounded shadow-sm">
              <div className="text-2xl font-bold text-green-600">
                {data[selectedItem].openIssues || 0}
              </div>
              <div className="text-xs text-gray-600">Open</div>
            </div>
            <div className="bg-white p-3 rounded shadow-sm">
              <div className="text-2xl font-bold text-gray-600">
                {data[selectedItem].resolvedIssues || 0}
              </div>
              <div className="text-xs text-gray-600">Resolved</div>
            </div>
            <div className="bg-white p-3 rounded shadow-sm">
              <div className="text-2xl font-bold text-purple-600">
                ${(data[selectedItem].totalExposure || 0).toLocaleString()}
              </div>
              <div className="text-xs text-gray-600">Exposure</div>
            </div>
          </div>

          {/* Risk Breakdown */}
          {data[selectedItem].byRisk && (
            <div>
              <h5 className="text-sm font-medium mb-2">By Risk Rating</h5>
              <div className="flex gap-2">
                {Object.entries(data[selectedItem].byRisk).map(([risk, count]) => (
                  count > 0 && (
                    <span 
                      key={risk}
                      className={`px-2 py-1 rounded text-xs ${getRiskColor(risk)}`}
                    >
                      {risk}: {count}
                    </span>
                  )
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HeatMap;
