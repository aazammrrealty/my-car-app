import { useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';

export interface ServiceLogFormData {
  serviceDate: string;
  odometerKm: number;
  oilChanged: boolean;
  oilChangeKm: number;
  nextOilChangeKm: number;
  partsReplaced: string;
  cost: number;
  notes: string;
}

interface ServiceLogModalProps {
  currentOdometer: number;
  saving: boolean;
  onClose: () => void;
  onSave: (data: ServiceLogFormData) => Promise<void>;
}

export function ServiceLogModal({
  currentOdometer,
  saving,
  onClose,
  onSave,
}: ServiceLogModalProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [serviceDate, setServiceDate] = useState(todayStr);
  const [odometerKm, setOdometerKm] = useState<number>(currentOdometer || 0);
  const [oilChanged, setOilChanged] = useState(true);
  const [oilChangeKm, setOilChangeKm] = useState<number>(currentOdometer || 0);
  const [nextOilChangeKm, setNextOilChangeKm] = useState<number>(
    (currentOdometer || 0) + 10000
  );
  const [partsReplaced, setPartsReplaced] = useState('');
  const [cost, setCost] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!serviceDate) {
      setError('Please select a service date.');
      return;
    }
    try {
      await onSave({
        serviceDate,
        odometerKm: Math.max(0, Number(odometerKm) || 0),
        oilChanged,
        oilChangeKm: oilChanged ? Math.max(0, Number(oilChangeKm) || 0) : 0,
        nextOilChangeKm: oilChanged ? Math.max(0, Number(nextOilChangeKm) || 0) : 0,
        partsReplaced: partsReplaced.trim(),
        cost: Math.max(0, Number(cost) || 0),
        notes: notes.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save service record');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full sm:max-w-lg flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
          <h2 className="text-lg font-bold text-slate-900">Log Car Servicing</h2>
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
                Servicing Date *
              </label>
              <input
                type="date"
                required
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Odometer at Service (km) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={odometerKm || ''}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  setOdometerKm(val);
                  if (oilChanged) {
                    setOilChangeKm(val);
                    setNextOilChangeKm(val + 10000);
                  }
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={oilChanged}
                onChange={(e) => setOilChanged(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm font-semibold text-slate-800">
                Engine Oil Changed
              </span>
            </label>

            {oilChanged && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Oil Change at (km)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={oilChangeKm || ''}
                    onChange={(e) => setOilChangeKm(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Next Oil Change Due (km)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={nextOilChangeKm || ''}
                    onChange={(e) => setNextOilChangeKm(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Replaced Parts & Work Done
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Oil filter, air filter, front brake pads, wiper blades"
              value={partsReplaced}
              onChange={(e) => setPartsReplaced(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Total Cost (₹) *
            </label>
            <input
              type="number"
              min={0}
              required
              placeholder="e.g. 6500"
              value={cost || ''}
              onChange={(e) => setCost(Number(e.target.value) || 0)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes (Service Center / Mechanic)
            </label>
            <input
              type="text"
              placeholder="Optional notes"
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
              Save Service Log
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
