import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface PriceChangeProps {
  change: number;
  changePercent: number;
  size?: 'sm' | 'md' | 'lg';
}

export default function PriceChange({ change, changePercent, size = 'md' }: PriceChangeProps) {
  const isPositive = change > 0;
  const isZero = change === 0;

  const color = isZero ? 'text-text-muted' : isPositive ? 'text-green' : 'text-red';
  const bgColor = isZero ? 'bg-gray-100' : isPositive ? 'bg-green/10' : 'bg-red/10';
  const Icon = isZero ? Minus : isPositive ? TrendingUp : TrendingDown;

  const sizeClasses = {
    sm: 'text-xs px-1.5 py-0.5 gap-0.5',
    md: 'text-sm px-2 py-1 gap-1',
    lg: 'text-base px-2.5 py-1 gap-1',
  };

  const iconSize = size === 'sm' ? 10 : size === 'md' ? 12 : 14;

  return (
    <span className={`inline-flex items-center ${sizeClasses[size]} rounded-md font-medium ${color} ${bgColor}`}>
      <Icon size={iconSize} />
      {change > 0 ? '+' : ''}{change.toFixed(2)} ({changePercent > 0 ? '+' : ''}{changePercent.toFixed(2)}%)
    </span>
  );
}
