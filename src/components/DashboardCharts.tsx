import type { ExpiryStatus } from '../utils/expiry';

export function CarIllustration({ className = 'w-40 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle road shadow */}
      <ellipse cx="120" cy="102" rx="95" ry="7" fill="#1e3a8a" fillOpacity="0.18" />
      {/* Car body */}
      <path
        d="M32 76C32 67 38 61 48 59L68 38C74 32 82 29 94 29H148C160 29 170 33 177 41L195 59C206 61 212 67 212 76V84C212 88 209 91 205 91H39C35 91 32 88 32 84V76Z"
        fill="#1d4ed8"
      />
      {/* Yellow racing stripe */}
      <path d="M40 73H204V78H40V73Z" fill="#facc15" />
      {/* Windows */}
      <path
        d="M74 41L57 58H112V36H94C85 36 79 38 74 41Z"
        fill="#dbeafe"
      />
      <path
        d="M120 36V58H182L168 43C162 38 155 36 146 36H120Z"
        fill="#dbeafe"
      />
      {/* Headlight & Taillight */}
      <rect x="200" y="64" width="10" height="7" rx="3" fill="#fde047" />
      <rect x="33" y="64" width="8" height="7" rx="2.5" fill="#fb7185" />
      {/* Wheels */}
      <circle cx="72" cy="91" r="16" fill="#0f172a" />
      <circle cx="72" cy="91" r="8" fill="#facc15" />
      <circle cx="72" cy="91" r="3.5" fill="#1e3a8a" />
      <circle cx="172" cy="91" r="16" fill="#0f172a" />
      <circle cx="172" cy="91" r="8" fill="#facc15" />
      <circle cx="172" cy="91" r="3.5" fill="#1e3a8a" />
    </svg>
  );
}

export function DocHealthRing({
  statuses,
}: {
  statuses: Array<{ label: string; status: ExpiryStatus; daysLeft: number | null }>;
}) {
  const validCount = statuses.filter((s) => s.status === 'valid').length;
  const total = statuses.length;
  const pct = Math.round((validCount / Math.max(1, total)) * 100);
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const hasExpired = statuses.some((s) => s.status === 'expired');
  const strokeColor = hasExpired ? '#e11d48' : validCount === total ? '#16a34a' : '#eab308';

  return (
    <div className="flex items-center gap-3.5">
      <div className="relative h-16 w-16 shrink-0">
        <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="7"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-extrabold text-blue-950">
            {validCount}/{total}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-1 text-sm">
        {statuses.map((s) => {
          const dotColor =
            s.status === 'valid'
              ? 'bg-emerald-500'
              : s.status === 'soon'
              ? 'bg-yellow-400'
              : s.status === 'expired'
              ? 'bg-rose-500'
              : 'bg-slate-300';
          return (
            <div key={s.label} className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor}`} />
              <span className="font-semibold text-slate-800">{s.label}:</span>
              <span className="text-slate-600">
                {s.daysLeft === null
                  ? 'Not set'
                  : s.daysLeft < 0
                  ? `${Math.abs(s.daysLeft)}d overdue`
                  : `${s.daysLeft}d left`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OilChangeBar({
  currentOdo,
  lastOilKm,
  nextOilKm,
}: {
  currentOdo: number;
  lastOilKm: number;
  nextOilKm: number;
}) {
  if (!nextOilKm || nextOilKm <= lastOilKm) {
    return (
      <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-sm text-blue-900">
        Log an oil change in Servicing to see the live km progress bar.
      </div>
    );
  }
  const span = nextOilKm - lastOilKm;
  const driven = Math.max(0, currentOdo - lastOilKm);
  const pct = Math.min(100, Math.round((driven / span) * 100));
  const remaining = nextOilKm - currentOdo;
  const barColor =
    remaining <= 0
      ? 'bg-rose-500'
      : pct >= 85
      ? 'bg-yellow-400'
      : 'bg-blue-600';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span className="text-blue-950">Oil Change Progress</span>
        <span className={remaining <= 0 ? 'text-rose-600 font-bold' : 'text-blue-700'}>
          {remaining <= 0
            ? `Overdue by ${Math.abs(remaining).toLocaleString('en-IN')} km`
            : `${remaining.toLocaleString('en-IN')} km remaining`}
        </span>
      </div>
      <div className="h-3.5 w-full overflow-hidden rounded-full bg-blue-100 border border-blue-200">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between text-xs font-medium text-slate-600">
        <span>Last: {lastOilKm.toLocaleString('en-IN')} km</span>
        <span>Current: {currentOdo.toLocaleString('en-IN')} km</span>
        <span>Due: {nextOilKm.toLocaleString('en-IN')} km</span>
      </div>
    </div>
  );
}

export function MileageChart({
  points,
}: {
  points: Array<{ label: string; mileage: number; cost: number }>;
}) {
  if (points.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/50 py-5 px-4 text-center text-sm text-blue-800">
        Add at least <strong>2 fuel recharges</strong> at different odometer readings to see your Mileage Bar Chart.
      </div>
    );
  }

  const recent = points.slice(-6);
  const maxVal = Math.max(...recent.map((p) => p.mileage), 15);

  return (
    <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3.5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-bold text-blue-950">
          Mileage Trend (km/L)
        </span>
        <span className="text-xs font-semibold text-blue-700">
          Last {recent.length} {recent.length === 1 ? 'trip' : 'trips'}
        </span>
      </div>
      <div className="flex items-end justify-around gap-2 h-32 pt-4">
        {recent.map((pt, idx) => {
          const heightPct = Math.max(14, Math.round((pt.mileage / maxVal) * 100));
          return (
            <div
              key={`${pt.label}-${idx}`}
              className="flex flex-1 flex-col items-center justify-end h-full gap-1"
            >
              <span className="text-xs font-extrabold text-blue-950">
                {pt.mileage.toFixed(1)}
              </span>
              <div className="w-full max-w-[38px] flex-1 flex items-end">
                <div
                  className="w-full rounded-t-lg bg-gradient-to-t from-blue-700 to-blue-500 border-t-4 border-yellow-400 shadow-xs"
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-600 truncate max-w-full">
                {pt.label.slice(5)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
