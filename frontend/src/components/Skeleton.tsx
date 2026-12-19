import React from 'react';

/** Shimmering placeholder block. Size it with className, e.g. "h-4 w-32". */
export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`skeleton block ${className}`} aria-hidden="true" />
);

/** A KPI-card shaped placeholder. */
export const SkeletonCard: React.FC = () => (
  <div className="nexora-card p-5 h-32 flex flex-col justify-between">
    <Skeleton className="h-3 w-28" />
    <div className="flex items-end justify-between">
      <div className="space-y-2">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-2.5 w-24" />
      </div>
      <Skeleton className="h-10 w-20" />
    </div>
  </div>
);

/** Table rows made of shimmering cells. */
export const SkeletonRows: React.FC<{ rows?: number; cols: number }> = ({ rows = 6, cols }) => (
  <>
    {Array.from({ length: rows }).map((_, r) => (
      <tr key={r}>
        {Array.from({ length: cols }).map((__, c) => (
          <td key={c} className="px-4 py-4">
            <Skeleton className={c === 0 ? 'h-8 w-40' : 'h-3.5 w-20'} />
          </td>
        ))}
      </tr>
    ))}
  </>
);
