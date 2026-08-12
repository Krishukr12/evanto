import type { LucideIcon } from 'lucide-react';

export type StaffSummaryCard = {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
};

export function StaffSummaryCards({
  cards,
  loading,
}: {
  cards: StaffSummaryCard[];
  loading?: boolean;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className="sa-card p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                {card.label}
              </p>
              <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-slate-900">
              {loading ? '—' : card.value}
            </p>
            {card.hint ? <p className="mt-1 text-xs text-slate-400">{card.hint}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
