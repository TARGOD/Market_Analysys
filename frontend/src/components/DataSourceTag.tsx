import { Clock } from 'lucide-react';
import StatusBadge from './StatusBadge';

interface DataSourceTagProps {
  source: string;
  dataType: 'live' | 'delayed' | 'eod';
  lastUpdated: string;
}

export default function DataSourceTag({ source, dataType, lastUpdated }: DataSourceTagProps) {
  return (
    <div className="flex items-center gap-2 text-xs text-text-muted">
      <StatusBadge type={dataType} />
      <span>{source}</span>
      <span className="flex items-center gap-1">
        <Clock size={10} />
        {lastUpdated}
      </span>
    </div>
  );
}
