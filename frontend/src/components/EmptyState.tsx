import React from 'react';

interface EmptyStateProps {
  icon: React.ElementType;
  title: string;
  hint?: string;
  action?: { label: string; onClick: () => void };
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, hint, action }) => (
  <div className="nx-empty">
    <div className="nx-empty-art">
      <span className="nx-empty-ring" />
      <span className="nx-empty-ring r2" />
      <span className="nx-empty-icon">
        <Icon className="w-7 h-7" />
      </span>
    </div>
    <div className="text-sm font-semibold">{title}</div>
    {hint && <div className="text-xs text-[#86695A] max-w-xs">{hint}</div>}
    {action && (
      <button onClick={action.onClick} className="nexora-btn-primary text-xs py-1.5 px-3.5 mt-1">
        {action.label}
      </button>
    )}
  </div>
);
