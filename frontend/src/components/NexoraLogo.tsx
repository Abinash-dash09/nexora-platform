import React from 'react';

interface LogoProps {
  collapsed?: boolean;
  variant?: 'light' | 'dark';
  className?: string;
}

export const NexoraLogo: React.FC<LogoProps> = ({ collapsed = false, variant = 'light', className = '' }) => {
  const textColor = variant === 'dark' ? '#FFFFFF' : '#1F1A17';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="NEXORA Icon"
        className="shrink-0"
      >
        <rect width="40" height="40" rx="10" fill="#1F1A17" />
        <ellipse
          cx="20"
          cy="20"
          rx="14"
          ry="7"
          transform="rotate(-28 20 20)"
          stroke="#F97316"
          strokeWidth="1.5"
          strokeOpacity="0.65"
        />
        <path
          d="M12 28.5V11.5H15.4L24.6 22.8V11.5H28V28.5H24.6L15.4 17.2V28.5H12Z"
          fill="#FFFFFF"
        />
        <circle cx="31.5" cy="11.5" r="3" fill="#F97316" />
        <circle cx="8.5" cy="28.5" r="2.2" fill="#EA580C" />
      </svg>

      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span
            className="text-lg font-bold tracking-tight"
            style={{ color: textColor }}
          >
            NEXORA
          </span>
          <span
            className="text-[10px] font-medium tracking-wider uppercase"
            style={{ color: variant === 'dark' ? 'rgba(255,255,255,0.78)' : '#86695A' }}
          >
            Workforce AI
          </span>
        </div>
      )}
    </div>
  );
};
