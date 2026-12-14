interface StatusBadgeProps {
  type: 'live' | 'delayed' | 'eod' | 'pending' | 'open' | 'closed' | 'upcoming';
}

const styles: Record<string, string> = {
  live: 'bg-green/10 text-green',
  delayed: 'bg-amber/10 text-amber',
  eod: 'bg-text-muted/10 text-text-muted',
  pending: 'bg-amber/10 text-amber',
  open: 'bg-green/10 text-green',
  closed: 'bg-red/10 text-red',
  upcoming: 'bg-primary/10 text-primary',
};

const labels: Record<string, string> = {
  live: 'LIVE',
  delayed: 'DELAYED',
  eod: 'EOD',
  pending: 'PENDING',
  open: 'OPEN',
  closed: 'CLOSED',
  upcoming: 'UPCOMING',
};

export default function StatusBadge({ type }: StatusBadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${styles[type]}`}>
      {type === 'live' && <span className="w-1.5 h-1.5 bg-green rounded-full animate-pulse" />}
      {labels[type]}
    </span>
  );
}
