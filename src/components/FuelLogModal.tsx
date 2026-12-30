import { useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';

export interface FuelLogFormData {
  fillDate: string;
  odometerKm: number;
  liters: number;
  cost: number;
  notes: string;
}

interface FuelLogModalProps {
  currentOdometer: number;
  saving: boolean;
  onClose: () => void;
  onSave: (data: FuelLogFormData) => Promise<void>;
}

export function FuelLogModal({
  currentOdometer,
  saving,
  onClose,
  onSave,
}: FuelLogModalProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [fillDate, setFillDate] = useState(todayStr);
  const [odometerKm, setOdometerKm] = useState<number>(currentOdometer || 0);
  const [liters, setLiters] = useState<string>('');
  const [cost, setCost] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedLiters = Number(liters);
    const parsedCost = Number(cost);
    if (!fillDate) {
      setError('Please select a date.');
      return;
    }
    if (!Number.isFinite(parsedLiters) || parsedLiters <= 0) {
      setError('Please enter valid fuel liters (> 0).');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      setError('Please enter a valid fuel cost.');
      return;
    }
    try {
      await onSave({
        fillDate,
        odometerKm: Math.max(0, Number(odometerKm) || 0),
        liters: Math.round(parsedLiters * 100) / 100,
        cost: Math.round(parsedCost * 100) / 100,
        notes: notes.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save fuel log');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full sm:max-w-lg flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
          <h2 className="text-lg font-bold text-slate-900">Log Fuel Recharge</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Recharge Date *
              </label>
              <input
                type="date"
                required
                value={fillDate}
                onChange={(e) => setFillDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Odometer at Recharge (km) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={odometerKm || ''}
                onChange={(e) => setOdometerKm(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Total Fuel Recharged (Liters) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="e.g. 32.5"
                value={liters}
                onChange={(e) => setLiters(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fuel Cost (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="e.g. 3150"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes (Fuel Station / Type)
            </label>
            <input
              type="text"
              placeholder="e.g. IndianOil XP95, Full Tank"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Fuel Log
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
