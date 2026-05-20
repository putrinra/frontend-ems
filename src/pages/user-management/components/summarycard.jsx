import React from 'react';

export default function SummaryCard({ label, value, icon, color }) {
  return (
    <div className="um-stat-card" style={{ borderLeftColor: color }}>
      
      <div className="um-stat-card-content">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      
      <div className="um-stat-icon" style={{ color: color }}>
        {icon}
      </div>
      
    </div>
  );
}