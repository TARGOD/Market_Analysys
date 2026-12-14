import type { ReactNode } from 'react';

interface CardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export default function Card({ title, subtitle, action, children, className = '', noPadding }: CardProps) {
  return (
    <div className={`bg-surface rounded-xl border border-border ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between px-3 sm:px-5 pt-3 sm:pt-4 pb-1.5 sm:pb-2">
          <div>
            {title && <h3 className="text-xs sm:text-sm font-semibold text-text-primary">{title}</h3>}
            {subtitle && <p className="text-[10px] sm:text-xs text-text-muted mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={noPadding ? '' : 'px-3 sm:px-5 pb-3 sm:pb-4'}>{children}</div>
    </div>
  );
}
