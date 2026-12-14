interface StatusBadgeProps {
  type: 'live' | 'delayed' | 'eod' | 'pending' | 'open' | 'closed' | 'upcoming' | 'closing_soon' | 'listed';
}

const styles: Record<string, string> = {
  live: 'bg-green/10 text-green',
  delayed: 'bg-amber/10 text-amber',
  eod: 'bg-text-muted/10 text-text-muted',
  pending: 'bg-amber/10 text-amber',
  open: 'bg-green/10 text-green',
  closing_soon: 'bg-amber/10 text-amber',
  closed: 'bg-text-muted/10 text-text-muted',
  upcoming: 'bg-primary/10 text-primary',
  listed: 'bg-green/10 text-green',
};

const labels: Record<string, string> = {
  live: 'LIVE',
  delayed: 'DELAYED',
  eod: 'EOD',
  pending: 'PENDING',
  open: 'OPEN',
  closing_soon: 'CLOSING TODAY',
  closed: 'CLOSED',
  upcoming: 'UPCOMING',
  listed: 'LISTED',
};

export default function StatusBadge({ type }: StatusBadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${styles[type]}`}>
      {type === 'live' && <span className="w-1.5 h-1.5 bg-green rounded-full animate-pulse" />}
      {labels[type]}
    </span>
  );
}
