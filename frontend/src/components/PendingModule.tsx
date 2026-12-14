import { Construction } from 'lucide-react';

interface PendingModuleProps {
  title: string;
  description: string;
  dataSources?: string[];
}

export default function PendingModule({ title, description, dataSources }: PendingModuleProps) {
  return (
    <div className="bg-surface rounded-xl border border-border border-dashed p-8 text-center">
      <Construction className="w-10 h-10 text-amber mx-auto mb-3" />
      <h3 className="text-lg font-semibold text-text-primary mb-1">{title}</h3>
      <p className="text-sm text-text-secondary mb-3 max-w-md mx-auto">{description}</p>
      {dataSources && dataSources.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {dataSources.map((source) => (
            <span key={source} className="text-xs bg-amber/10 text-amber px-2 py-1 rounded-full">
              {source}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
