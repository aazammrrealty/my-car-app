import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Loader2, Trash2, X } from 'lucide-react';
import type { CarRecord } from '../types';
import { compressImage } from '../utils/image';

export type CarFormData = Omit<CarRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

interface CarFormModalProps {
  initialCar?: CarRecord | null;
  saving: boolean;
  onClose: () => void;
  onSave: (data: CarFormData) => Promise<void>;
}

const emptyForm: CarFormData = {
  carName: '',
  plateNumber: '',
  odometerKm: 0,
  carImage: '',
  insurancePolicyNumber: '',
  insuranceExpiryDate: '',
  fastagNumber: '',
  fastagBalance: 0,
  pucNumber: '',
  pucExpiryDate: '',
  rcNumber: '',
  rcFrontImage: '',
  rcBackImage: '',
  driverName: '',
  driverPhone: '',
  driverLicenseNumber: '',
  driverLicenseExpiryDate: '',
  driverLicenseImage: '',
};

type ImageFieldKey = 'carImage' | 'rcFrontImage' | 'rcBackImage' | 'driverLicenseImage';

export function CarFormModal({
  initialCar,
  saving,
  onClose,
  onSave,
}: CarFormModalProps) {
  const [form, setForm] = useState<CarFormData>(
    initialCar
      ? {
          carName: initialCar.carName || '',
          plateNumber: initialCar.plateNumber || '',
          odometerKm: initialCar.odometerKm || 0,
          carImage: initialCar.carImage || '',
          insurancePolicyNumber: initialCar.insurancePolicyNumber || '',
          insuranceExpiryDate: initialCar.insuranceExpiryDate || '',
          fastagNumber: initialCar.fastagNumber || '',
          fastagBalance: initialCar.fastagBalance || 0,
          pucNumber: initialCar.pucNumber || '',
          pucExpiryDate: initialCar.pucExpiryDate || '',
          rcNumber: initialCar.rcNumber || '',
          rcFrontImage: initialCar.rcFrontImage || '',
          rcBackImage: initialCar.rcBackImage || '',
          driverName: initialCar.driverName || '',
          driverPhone: initialCar.driverPhone || '',
          driverLicenseNumber: initialCar.driverLicenseNumber || '',
          driverLicenseExpiryDate: initialCar.driverLicenseExpiryDate || '',
          driverLicenseImage: initialCar.driverLicenseImage || '',
        }
      : emptyForm
  );
  const [compressing, setCompressing] = useState<ImageFieldKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImageUpload = async (
    field: ImageFieldKey,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCompressing(field);
    try {
      const dataUrl = await compressImage(file);
      setForm((prev) => ({ ...prev, [field]: dataUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image');
    } finally {
      setCompressing(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.carName.trim() || !form.plateNumber.trim()) {
      setError('Please enter both Car Name/Model and Car Plate Number.');
      return;
    }
    try {
      await onSave({
        ...form,
        carName: form.carName.trim(),
        plateNumber: form.plateNumber.trim().toUpperCase(),
        odometerKm: Math.max(0, Number(form.odometerKm) || 0),
        fastagBalance: Number(form.fastagBalance) || 0,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save car details');
    }
  };

  const renderImagePicker = (
    field: ImageFieldKey,
    label: string,
    hint: string
  ) => {
    const value = form[field];
    const isBusy = compressing === field;
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <p className="text-sm font-medium text-slate-800">{label}</p>
            <p className="text-xs text-slate-500">{hint}</p>
          </div>
          {value && (
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, [field]: '' }))}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          )}
        </div>
        {value ? (
          <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white">
            <img
              src={value}
              alt={label}
              className="h-36 w-full object-cover"
            />
            <label className="absolute bottom-2 right-2 cursor-pointer rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur hover:bg-slate-900">
              Change Photo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(field, e)}
              />
            </label>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-slate-300 bg-white py-5 text-slate-600 hover:border-indigo-400 hover:text-indigo-600">
            {isBusy ? (
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            ) : (
              <Camera className="h-5 w-5" />
            )}
            <span className="text-xs font-medium">
              {isBusy ? 'Compressing...' : 'Tap to upload photo'}
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(field, e)}
            />
          </label>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full sm:max-w-xl flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
          <h2 className="text-lg font-bold text-slate-900">
            {initialCar ? 'Edit Car & Documents' : 'Add New Car'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Car Basics */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Vehicle Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Car Name / Model *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hyundai Creta SX"
                  value={form.carName}
                  onChange={(e) => setForm({ ...form, carName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Car Plate Number *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MH 12 AB 1234"
                  value={form.plateNumber}
                  onChange={(e) => setForm({ ...form, plateNumber: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm uppercase focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Current Odometer (km)
              </label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 42500"
                value={form.odometerKm || ''}
                onChange={(e) =>
                  setForm({ ...form, odometerKm: Number(e.target.value) || 0 })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            {renderImagePicker('carImage', 'Car Picture', 'Visible on your car card')}
          </section>

          {/* Insurance & PUC */}
          <section className="space-y-3 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Insurance & PUC
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Insurance Policy Number
                </label>
                <input
                  type="text"
                  placeholder="Policy number"
                  value={form.insurancePolicyNumber}
                  onChange={(e) =>
                    setForm({ ...form, insurancePolicyNumber: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Insurance Expiry Date
                </label>
                <input
                  type="date"
                  value={form.insuranceExpiryDate}
                  onChange={(e) =>
                    setForm({ ...form, insuranceExpiryDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  PUC Number
                </label>
                <input
                  type="text"
                  placeholder="PUC certificate number"
                  value={form.pucNumber}
                  onChange={(e) => setForm({ ...form, pucNumber: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  PUC Expiry Date
                </label>
                <input
                  type="date"
                  value={form.pucExpiryDate}
                  onChange={(e) => setForm({ ...form, pucExpiryDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* FASTag */}
          <section className="space-y-3 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Active FASTag
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Active FASTag Number
                </label>
                <input
                  type="text"
                  placeholder="Tag ID / Wallet ID"
                  value={form.fastagNumber}
                  onChange={(e) => setForm({ ...form, fastagNumber: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Current FASTag Balance (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  placeholder="e.g. 850"
                  value={form.fastagBalance || ''}
                  onChange={(e) =>
                    setForm({ ...form, fastagBalance: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* RC Number & Optional Images */}
          <section className="space-y-3 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
              Car RC Details
            </h3>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                RC Number
              </label>
              <input
                type="text"
                placeholder="e.g. RC1234567890"
                value={form.rcNumber || ''}
                onChange={(e) => setForm({ ...form, rcNumber: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base uppercase focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {renderImagePicker('rcFrontImage', 'RC Front Image (Optional)', 'Optional registration front side')}
              {renderImagePicker('rcBackImage', 'RC Back Image (Optional)', 'Optional registration back side')}
            </div>
          </section>

          {/* Driver Details */}
          <section className="space-y-3 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Driver Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Driver Name
                </label>
                <input
                  type="text"
                  placeholder="Full name"
                  value={form.driverName}
                  onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Driver Phone
                </label>
                <input
                  type="tel"
                  placeholder="e.g. +91 98765 43210"
                  value={form.driverPhone}
                  onChange={(e) => setForm({ ...form, driverPhone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Driver License Number
                </label>
                <input
                  type="text"
                  placeholder="DL number"
                  value={form.driverLicenseNumber}
                  onChange={(e) =>
                    setForm({ ...form, driverLicenseNumber: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm uppercase focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  License Expiry Date
                </label>
                <input
                  type="date"
                  value={form.driverLicenseExpiryDate}
                  onChange={(e) =>
                    setForm({ ...form, driverLicenseExpiryDate: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
            {renderImagePicker(
              'driverLicenseImage',
              'Driver License Image',
              'Front photo of driving license'
            )}
          </section>

          <div className="sticky bottom-0 flex items-center justify-end gap-2.5 border-t border-slate-200 bg-white pt-3 pb-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || compressing !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {initialCar ? 'Save Changes' : 'Save Car'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
