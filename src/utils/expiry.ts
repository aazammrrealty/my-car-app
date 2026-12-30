export type ExpiryStatus = 'expired' | 'soon' | 'valid' | 'missing';

export interface ExpiryInfo {
  status: ExpiryStatus;
  daysLeft: number | null;
  label: string;
}

export function getExpiryInfo(dateStr?: string): ExpiryInfo {
  if (!dateStr || !dateStr.trim()) {
    return { status: 'missing', daysLeft: null, label: 'Not set' };
  }
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { status: 'missing', daysLeft: null, label: 'Invalid date' };
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = parsed.getTime() - today.getTime();
  const daysLeft = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return {
      status: 'expired',
      daysLeft,
      label: `Expired ${Math.abs(daysLeft)}d ago`,
    };
  }
  if (daysLeft === 0) {
    return { status: 'expired', daysLeft: 0, label: 'Expires today' };
  }
  if (daysLeft <= 30) {
    return {
      status: 'soon',
      daysLeft,
      label: `Expires in ${daysLeft}d`,
    };
  }
  return {
    status: 'valid',
    daysLeft,
    label: `Valid (${daysLeft}d left)`,
  };
}

export function formatCurrencyINR(value?: number): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatKm(value?: number): string {
  const num = Number(value ?? 0);
  return `${new Intl.NumberFormat('en-IN').format(Number.isFinite(num) ? num : 0)} km`;
}
