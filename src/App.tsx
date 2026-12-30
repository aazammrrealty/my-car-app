import { useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  Car,
  CheckCircle2,
  CreditCard,
  Droplets,
  ExternalLink,
  FileText,
  Fuel,
  Gauge,
  LogIn,
  LogOut,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { CarRecord, FuelLogRecord, ServiceLogRecord } from './types';
import { formatCurrencyINR, formatKm, getExpiryInfo, type ExpiryStatus } from './utils/expiry';
import { CarFormModal, type CarFormData } from './components/CarFormModal';
import { ServiceLogModal, type ServiceLogFormData } from './components/ServiceLogModal';
import { FuelLogModal, type FuelLogFormData } from './components/FuelLogModal';
import { ImageLightbox } from './components/ImageLightbox';

type ActiveTab = 'overview' | 'service' | 'fuel' | 'driver';

interface AlertItem {
  carId: string;
  carName: string;
  plateNumber: string;
  docLabel: string;
  expiryDate: string;
  status: 'expired' | 'soon';
  label: string;
}

function StatusBadge({ status, label }: { status: ExpiryStatus; label: string }) {
  const styles: Record<ExpiryStatus, string> = {
    expired: 'bg-rose-100 text-rose-800 border-rose-200',
    soon: 'bg-amber-100 text-amber-800 border-amber-200',
    valid: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    missing: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {status === 'expired' && <AlertTriangle className="h-3 w-3" />}
      {status === 'soon' && <BellRing className="h-3 w-3" />}
      {status === 'valid' && <CheckCircle2 className="h-3 w-3" />}
      {label}
    </span>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cars, setCars] = useState<CarRecord[]>([]);
  const [serviceLogs, setServiceLogs] = useState<ServiceLogRecord[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLogRecord[]>([]);
  const [selectedCarId, setSelectedCarId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');

  const [showCarModal, setShowCarModal] = useState(false);
  const [editingCar, setEditingCar] = useState<CarRecord | null>(null);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showFuelModal, setShowFuelModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fastagEditCar, setFastagEditCar] = useState<CarRecord | null>(null);
  const [fastagInput, setFastagInput] = useState('');
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [showExternalBrowserLink, setShowExternalBrowserLink] = useState(false);

  // Normalize 127.0.0.1 to localhost for Firebase Auth popup compatibility
  const standaloneUrl = useMemo(() => {
    const u = new URL(window.location.href);
    if (u.hostname === '127.0.0.1') {
      u.hostname = 'localhost';
    }
    return u.toString();
  }, []);

  useEffect(() => {
    if (window.location.hostname === '127.0.0.1') {
      const target = new URL(window.location.href);
      target.hostname = 'localhost';
      window.location.replace(target.toString());
    }
  }, []);

  // Auth & scoped Firestore listeners
  useEffect(() => {
    let unsubCars: (() => void) | null = null;
    let unsubLogs: (() => void) | null = null;
    let unsubFuel: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubCars?.();
      unsubLogs?.();
      unsubFuel?.();
      unsubCars = null;
      unsubLogs = null;
      unsubFuel = null;

      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setCars([]);
        setServiceLogs([]);
        setFuelLogs([]);
        setSelectedCarId('');
        return;
      }

      const carsQuery = query(
        collection(db, 'cars'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubCars = onSnapshot(
        carsQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CarRecord, 'id'>) }))
            .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
          setCars(list);
          setSelectedCarId((prev) =>
            prev && list.some((c) => c.id === prev) ? prev : list[0]?.id || ''
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'cars')
      );

      const logsQuery = query(
        collection(db, 'serviceLogs'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubLogs = onSnapshot(
        logsQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceLogRecord, 'id'>) }))
            .sort((a, b) => (b.serviceDate || '').localeCompare(a.serviceDate || ''));
          setServiceLogs(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'serviceLogs')
      );

      const fuelQuery = query(
        collection(db, 'fuelLogs'),
        where('ownerId', '==', currentUser.uid)
      );
      unsubFuel = onSnapshot(
        fuelQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<FuelLogRecord, 'id'>) }))
            .sort((a, b) => (b.odometerKm || 0) - (a.odometerKm || 0));
          setFuelLogs(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'fuelLogs')
      );
    });

    return () => {
      unsubAuth();
      unsubCars?.();
      unsubLogs?.();
      unsubFuel?.();
    };
  }, []);

  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    setAuthNotice(null);
    setShowExternalBrowserLink(false);
    try {
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      return result.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        window.self !== window.top ||
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowExternalBrowserLink(true);
        setAuthNotice(
          'Sign-in popup was blocked or closed. Open the app in a full browser tab to sign in.'
        );
      } else {
        setAuthNotice(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
      }
      return null;
    }
  };

  const selectedCar = useMemo(
    () => cars.find((c) => c.id === selectedCarId) || cars[0] || null,
    [cars, selectedCarId]
  );

  const carLogs = useMemo(
    () => serviceLogs.filter((log) => log.carId === selectedCar?.id),
    [serviceLogs, selectedCar]
  );

  const latestOilLog = useMemo(
    () => carLogs.find((l) => l.oilChanged),
    [carLogs]
  );

  const carFuelLogs = useMemo(() => {
    const filtered = fuelLogs.filter((log) => log.carId === selectedCar?.id);
    // Sort ascending by odometerKm to compute per-fill mileage
    const asc = [...filtered].sort((a, b) => (a.odometerKm || 0) - (b.odometerKm || 0));
    const withMileage = asc.map((log, idx) => {
      if (idx === 0) return { ...log, tripKm: null as number | null, mileageKmpl: null as number | null };
      const prev = asc[idx - 1];
      const tripKm = log.odometerKm - prev.odometerKm;
      const mileageKmpl = tripKm > 0 && log.liters > 0 ? tripKm / log.liters : null;
      return { ...log, tripKm: tripKm > 0 ? tripKm : null, mileageKmpl };
    });
    return withMileage.reverse(); // newest / highest odometer first
  }, [fuelLogs, selectedCar]);

  const fuelStats = useMemo(() => {
    const totalLiters = carFuelLogs.reduce((sum, l) => sum + (Number(l.liters) || 0), 0);
    const totalCost = carFuelLogs.reduce((sum, l) => sum + (Number(l.cost) || 0), 0);
    let avgMileage: number | null = null;
    let avgCostPerKm: number | null = null;
    if (carFuelLogs.length >= 2) {
      const highestOdo = carFuelLogs[0].odometerKm;
      const lowestOdo = carFuelLogs[carFuelLogs.length - 1].odometerKm;
      const totalDistance = highestOdo - lowestOdo;
      const litersAfterFirst = carFuelLogs
        .slice(0, carFuelLogs.length - 1)
        .reduce((sum, l) => sum + (Number(l.liters) || 0), 0);
      const costAfterFirst = carFuelLogs
        .slice(0, carFuelLogs.length - 1)
        .reduce((sum, l) => sum + (Number(l.cost) || 0), 0);
      if (totalDistance > 0 && litersAfterFirst > 0) {
        avgMileage = totalDistance / litersAfterFirst;
        avgCostPerKm = costAfterFirst / totalDistance;
      }
    }
    return { totalLiters, totalCost, avgMileage, avgCostPerKm };
  }, [carFuelLogs]);

  const alerts: AlertItem[] = useMemo(() => {
    const items: AlertItem[] = [];
    for (const car of cars) {
      const checks: Array<{ docLabel: string; date: string }> = [
        { docLabel: 'Insurance', date: car.insuranceExpiryDate },
        { docLabel: 'PUC', date: car.pucExpiryDate },
        { docLabel: 'Driver License', date: car.driverLicenseExpiryDate },
      ];
      for (const chk of checks) {
        const info = getExpiryInfo(chk.date);
        if (info.status === 'expired' || info.status === 'soon') {
          items.push({
            carId: car.id,
            carName: car.carName,
            plateNumber: car.plateNumber,
            docLabel: chk.docLabel,
            expiryDate: chk.date,
            status: info.status,
            label: info.label,
          });
        }
      }
    }
    return items.sort((a, b) => (a.status === 'expired' ? -1 : b.status === 'expired' ? 1 : 0));
  }, [cars]);

  const handleSaveCar = async (data: CarFormData) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    setSaving(true);
    const now = new Date().toISOString();
    try {
      if (editingCar) {
        await updateDoc(doc(db, 'cars', editingCar.id), {
          ...data,
          updatedAt: now,
        });
      } else {
        const created = await addDoc(collection(db, 'cars'), {
          ...data,
          ownerId: activeUser.uid,
          createdAt: now,
          updatedAt: now,
        });
        setSelectedCarId(created.id);
      }
      setShowCarModal(false);
      setEditingCar(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'cars');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCar = async (car: CarRecord) => {
    if (!window.confirm(`Delete ${car.carName} (${car.plateNumber})?`)) return;
    try {
      await deleteDoc(doc(db, 'cars', car.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cars/${car.id}`);
    }
  };

  const handleSaveFastagBalance = async () => {
    if (!fastagEditCar) return;
    const balance = Number(fastagInput);
    if (!Number.isFinite(balance)) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'cars', fastagEditCar.id), {
        fastagBalance: balance,
        updatedAt: new Date().toISOString(),
      });
      setFastagEditCar(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cars/${fastagEditCar.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveServiceLog = async (data: ServiceLogFormData) => {
    if (!selectedCar) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    setSaving(true);
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'serviceLogs'), {
        ...data,
        ownerId: activeUser.uid,
        carId: selectedCar.id,
        createdAt: now,
      });
      if (data.odometerKm > (selectedCar.odometerKm || 0)) {
        await updateDoc(doc(db, 'cars', selectedCar.id), {
          odometerKm: data.odometerKm,
          updatedAt: now,
        });
      }
      setShowServiceModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'serviceLogs');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteServiceLog = async (logId: string) => {
    if (!window.confirm('Delete this service record?')) return;
    try {
      await deleteDoc(doc(db, 'serviceLogs', logId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `serviceLogs/${logId}`);
    }
  };

  const handleSaveFuelLog = async (data: FuelLogFormData) => {
    if (!selectedCar) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    setSaving(true);
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'fuelLogs'), {
        ...data,
        ownerId: activeUser.uid,
        carId: selectedCar.id,
        createdAt: now,
      });
      if (data.odometerKm > (selectedCar.odometerKm || 0)) {
        await updateDoc(doc(db, 'cars', selectedCar.id), {
          odometerKm: data.odometerKm,
          updatedAt: now,
        });
      }
      setShowFuelModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'fuelLogs');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFuelLog = async (logId: string) => {
    if (!window.confirm('Delete this fuel record?')) return;
    try {
      await deleteDoc(doc(db, 'fuelLogs', logId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `fuelLogs/${logId}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header with Aazam MR Logo */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-900 text-white shadow-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Aazam MR Logo"
              className="h-10 w-10 rounded-xl bg-white object-contain p-0.5 shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-lg font-bold leading-tight tracking-tight truncate">
                My Car
              </h1>
              <p className="text-[11px] text-slate-300 truncate">
                Aazam MR • Docs, FASTag & Service
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {authReady && user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCar(null);
                    setShowCarModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-400"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Car</span>
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20"
                  title={`Signed in as ${user.email || 'User'} — Sign out`}
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void ensureSignedIn()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 shadow-sm hover:bg-slate-100"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-4 space-y-4">
        {authNotice && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 flex flex-col gap-2">
            <p>{authNotice}</p>
            {showExternalBrowserLink && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in Browser to Sign In
              </a>
            )}
          </div>
        )}

        {/* Unauthenticated Welcome / Interactive Entry */}
        {authReady && !user && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-600 shrink-0">
                <Car className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  All Your Car & Driver Details in One Place
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Keep your car photo, plate number, insurance, active FASTag balance, PUC, RC front & back, servicing & oil change km, and driver license ready on your mobile screen—with automatic expiry reminders.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                { icon: ShieldCheck, title: 'Insurance & PUC', sub: 'Expiry alerts' },
                { icon: CreditCard, title: 'FASTag Balance', sub: 'Quick updates' },
                { icon: Wrench, title: 'Service & Oil', sub: 'Parts, cost & km' },
                { icon: FileText, title: 'RC & License', sub: 'Front & back photos' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <item.icon className="h-4 w-4 text-indigo-600 mb-1.5" />
                  <p className="font-semibold text-slate-800">{item.title}</p>
                  <p className="text-slate-500">{item.sub}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditingCar(null);
                  setShowCarModal(true);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Add Your First Car
              </button>
              <button
                type="button"
                onClick={() => void ensureSignedIn()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogIn className="h-4 w-4" />
                Sign in with Google
              </button>
            </div>
          </div>
        )}

        {/* Expiry Alerts Banner */}
        {user && alerts.length > 0 && (
          <section className="rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-rose-900">
              <BellRing className="h-4 w-4 shrink-0 text-rose-600" />
              <h2 className="text-sm font-bold">
                Document Expiry Reminders ({alerts.length})
              </h2>
            </div>
            <div className="space-y-1.5">
              {alerts.map((a, idx) => (
                <button
                  key={`${a.carId}-${a.docLabel}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedCarId(a.carId);
                    setActiveTab(a.docLabel === 'Driver License' ? 'driver' : 'overview');
                  }}
                  className="flex w-full items-center justify-between rounded-xl bg-white/90 px-3 py-2 text-left text-xs shadow-2xs hover:bg-white"
                >
                  <div>
                    <span className="font-bold text-slate-900">{a.carName}</span>{' '}
                    <span className="text-slate-500">({a.plateNumber})</span>
                    <span className="mx-1.5 text-slate-300">•</span>
                    <span className="font-semibold text-slate-800">{a.docLabel}</span>
                  </div>
                  <StatusBadge status={a.status} label={a.label} />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Signed-in Empty Garage */}
        {user && cars.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Car className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Your Garage is Empty</h2>
            <p className="text-sm text-slate-600 max-w-sm mx-auto">
              Add your car to store plate number, insurance, FASTag balance, PUC, RC images, servicing history, and driver details.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingCar(null);
                setShowCarModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Add Your Car
            </button>
          </div>
        )}

        {/* Multi-Car Selector */}
        {user && cars.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {cars.map((car) => {
              const active = car.id === selectedCar?.id;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => setSelectedCarId(car.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {car.carName} • {car.plateNumber}
                </button>
              );
            })}
          </div>
        )}

        {/* Selected Car Dashboard */}
        {user && selectedCar && (
          <div className="space-y-4">
            {/* Car Hero Card */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              {selectedCar.carImage ? (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      src: selectedCar.carImage,
                      title: `${selectedCar.carName} (${selectedCar.plateNumber})`,
                    })
                  }
                  className="block w-full bg-slate-100"
                >
                  <img
                    src={selectedCar.carImage}
                    alt={selectedCar.carName}
                    className="h-52 w-full object-cover"
                  />
                </button>
              ) : (
                <div className="flex h-36 items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-slate-400">
                  <div className="flex flex-col items-center gap-1.5">
                    <Car className="h-10 w-10" />
                    <span className="text-xs">No car photo uploaded</span>
                  </div>
                </div>
              )}

              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-extrabold tracking-wider text-slate-900">
                      {selectedCar.plateNumber}
                    </span>
                    <h2 className="mt-1.5 text-xl font-bold text-slate-900">
                      {selectedCar.carName}
                    </h2>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      <Gauge className="h-3.5 w-3.5 text-indigo-600" />
                      Odometer: {formatKm(selectedCar.odometerKm)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCar(selectedCar);
                        setShowCarModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCar(selectedCar)}
                      className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                      aria-label="Delete car"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Section Tabs */}
                <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
                  {(
                    [
                      { id: 'overview', label: 'Docs', icon: FileText },
                      { id: 'service', label: 'Service', icon: Wrench },
                      { id: 'fuel', label: 'Fuel', icon: Droplets },
                      { id: 'driver', label: 'Driver', icon: UserIcon },
                    ] as const
                  ).map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                          active
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <tab.icon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* TAB 1: OVERVIEW & DOCS */}
            {activeTab === 'overview' && (
              <div className="space-y-3">
                {/* FASTag Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                        <CreditCard className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Active FASTag
                        </p>
                        <p className="text-sm font-bold text-slate-900">
                          {selectedCar.fastagNumber || 'Not set'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Current Balance</p>
                      <p className="text-lg font-extrabold text-emerald-700">
                        {formatCurrencyINR(selectedCar.fastagBalance)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setFastagEditCar(selectedCar);
                        setFastagInput(String(selectedCar.fastagBalance || 0));
                      }}
                      className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      Update FASTag Balance
                    </button>
                  </div>
                </div>

                {/* Insurance & PUC */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <ShieldCheck className="h-4 w-4 text-indigo-600" />
                        Insurance
                      </span>
                      <StatusBadge
                        {...getExpiryInfo(selectedCar.insuranceExpiryDate)}
                      />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Policy Number</p>
                      <p className="text-sm font-semibold text-slate-900 break-all">
                        {selectedCar.insurancePolicyNumber || 'Not set'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Expiry Date</p>
                      <p className="text-sm font-semibold text-slate-800">
                        {selectedCar.insuranceExpiryDate || 'Not set'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <Fuel className="h-4 w-4 text-indigo-600" />
                        PUC Certificate
                      </span>
                      <StatusBadge {...getExpiryInfo(selectedCar.pucExpiryDate)} />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">PUC Number</p>
                      <p className="text-sm font-semibold text-slate-900 break-all">
                        {selectedCar.pucNumber || 'Not set'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Expiry Date</p>
                      <p className="text-sm font-semibold text-slate-800">
                        {selectedCar.pucExpiryDate || 'Not set'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* RC Front & Back Images */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Car RC (Registration Certificate)
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCar(selectedCar);
                        setShowCarModal(true);
                      }}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      Upload / Update
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { label: 'RC Front', src: selectedCar.rcFrontImage },
                      { label: 'RC Back', src: selectedCar.rcBackImage },
                    ].map((docImg) => (
                      <div
                        key={docImg.label}
                        className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden"
                      >
                        <p className="px-3 py-1.5 text-xs font-semibold text-slate-700 border-b border-slate-200 bg-white">
                          {docImg.label}
                        </p>
                        {docImg.src ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLightbox({
                                src: docImg.src,
                                title: `${selectedCar.carName} — ${docImg.label}`,
                              })
                            }
                            className="block w-full"
                          >
                            <img
                              src={docImg.src}
                              alt={docImg.label}
                              className="h-40 w-full object-cover"
                            />
                          </button>
                        ) : (
                          <div className="flex h-32 items-center justify-center text-xs text-slate-400">
                            Not uploaded
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SERVICING & OIL CHANGE */}
            {activeTab === 'service' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Servicing & Oil Change Summary
                      </h3>
                      <p className="text-xs text-slate-500">
                        Track service dates, replaced parts, costs & oil km
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowServiceModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
                    >
                      <Plus className="h-4 w-4" />
                      Log Service
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <p className="text-[11px] text-slate-500">Last Service Date</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {carLogs[0]?.serviceDate || 'No records'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <p className="text-[11px] text-slate-500">Last Oil Change</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {latestOilLog ? formatKm(latestOilLog.oilChangeKm) : 'Not logged'}
                      </p>
                    </div>
                    <div className="col-span-2 sm:col-span-1 rounded-xl bg-indigo-50 p-3 border border-indigo-100">
                      <p className="text-[11px] text-indigo-700">Next Oil Change Due</p>
                      <p className="mt-0.5 text-sm font-bold text-indigo-900">
                        {latestOilLog && latestOilLog.nextOilChangeKm
                          ? formatKm(latestOilLog.nextOilChangeKm)
                          : 'Not set'}
                      </p>
                    </div>
                  </div>
                </div>

                {carLogs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                    No servicing records yet. Tap <strong>Log Service</strong> above to record your first service, replaced parts, cost, and oil change km.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {carLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-indigo-600" />
                            <span className="text-sm font-bold text-slate-900">
                              {log.serviceDate}
                            </span>
                            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {formatKm(log.odometerKm)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-slate-900">
                              {formatCurrencyINR(log.cost)}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteServiceLog(log.id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Delete service log"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {log.oilChanged && (
                          <div className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-800">
                            <span>Oil changed at {formatKm(log.oilChangeKm)}</span>
                            {log.nextOilChangeKm > 0 && (
                              <span>• Next due at {formatKm(log.nextOilChangeKm)}</span>
                            )}
                          </div>
                        )}

                        {log.partsReplaced && (
                          <div className="text-xs text-slate-700">
                            <span className="font-semibold text-slate-900">
                              Parts replaced:{' '}
                            </span>
                            {log.partsReplaced}
                          </div>
                        )}

                        {log.notes && (
                          <p className="text-xs text-slate-500">{log.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: FUEL & MILEAGE */}
            {activeTab === 'fuel' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Fuel Recharge & Mileage
                      </h3>
                      <p className="text-xs text-slate-500">
                        Log fuel liters, cost & km to track car mileage
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFuelModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
                    >
                      <Plus className="h-4 w-4" />
                      Add Fuel
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-100">
                      <p className="text-[11px] text-emerald-700">Avg Mileage</p>
                      <p className="mt-0.5 text-base font-extrabold text-emerald-900">
                        {fuelStats.avgMileage !== null
                          ? `${fuelStats.avgMileage.toFixed(1)} km/L`
                          : 'Need 2+ logs'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <p className="text-[11px] text-slate-500">Total Fuel</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {fuelStats.totalLiters.toFixed(1)} L
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                      <p className="text-[11px] text-slate-500">Total Fuel Cost</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {formatCurrencyINR(fuelStats.totalCost)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-indigo-50 p-3 border border-indigo-100">
                      <p className="text-[11px] text-indigo-700">Running Cost</p>
                      <p className="mt-0.5 text-sm font-bold text-indigo-900">
                        {fuelStats.avgCostPerKm !== null
                          ? `₹${fuelStats.avgCostPerKm.toFixed(2)}/km`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {carFuelLogs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                    No fuel recharge records yet. Tap <strong>Add Fuel</strong> above to log liters, cost, and odometer km.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {carFuelLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Calendar className="h-4 w-4 text-indigo-600" />
                            <span className="text-sm font-bold text-slate-900">
                              {log.fillDate}
                            </span>
                            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {formatKm(log.odometerKm)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-slate-900">
                              {formatCurrencyINR(log.cost)}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteFuelLog(log.id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Delete fuel log"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-lg bg-indigo-50 border border-indigo-100 px-2.5 py-1 font-semibold text-indigo-800">
                            {log.liters} L recharged
                          </span>
                          {log.mileageKmpl !== null && (
                            <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-semibold text-emerald-800">
                              Mileage: {log.mileageKmpl.toFixed(1)} km/L
                              {log.tripKm ? ` (${log.tripKm} km)` : ''}
                            </span>
                          )}
                        </div>

                        {log.notes && (
                          <p className="text-xs text-slate-500">{log.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: DRIVER DETAILS */}
            {activeTab === 'driver' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                      <UserIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {selectedCar.driverName || 'No Driver Assigned'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Driver details & license
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    {...getExpiryInfo(selectedCar.driverLicenseExpiryDate)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <p className="text-xs text-slate-500">Phone Number</p>
                    {selectedCar.driverPhone ? (
                      <a
                        href={`tel:${selectedCar.driverPhone}`}
                        className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {selectedCar.driverPhone}
                      </a>
                    ) : (
                      <p className="mt-0.5 font-medium text-slate-400">Not set</p>
                    )}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <p className="text-xs text-slate-500">License Number</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {selectedCar.driverLicenseNumber || 'Not set'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                    <p className="text-xs text-slate-500">License Expiry Date</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {selectedCar.driverLicenseExpiryDate || 'Not set'}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Driver License Image
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCar(selectedCar);
                        setShowCarModal(true);
                      }}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      Edit Driver Info
                    </button>
                  </div>
                  {selectedCar.driverLicenseImage ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          src: selectedCar.driverLicenseImage,
                          title: `${selectedCar.driverName || 'Driver'} — License`,
                        })
                      }
                      className="block w-full overflow-hidden rounded-xl border border-slate-200"
                    >
                      <img
                        src={selectedCar.driverLicenseImage}
                        alt="Driver License"
                        className="h-52 w-full object-cover"
                      />
                    </button>
                  ) : (
                    <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
                      No driver license image uploaded
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      {showCarModal && (
        <CarFormModal
          initialCar={editingCar}
          saving={saving}
          onClose={() => {
            setShowCarModal(false);
            setEditingCar(null);
          }}
          onSave={handleSaveCar}
        />
      )}

      {showServiceModal && selectedCar && (
        <ServiceLogModal
          currentOdometer={selectedCar.odometerKm}
          saving={saving}
          onClose={() => setShowServiceModal(false)}
          onSave={handleSaveServiceLog}
        />
      )}

      {showFuelModal && selectedCar && (
        <FuelLogModal
          currentOdometer={selectedCar.odometerKm}
          saving={saving}
          onClose={() => setShowFuelModal(false)}
          onSave={handleSaveFuelLog}
        />
      )}

      {fastagEditCar && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Update FASTag Balance
            </h3>
            <p className="text-xs text-slate-500">
              {fastagEditCar.carName} ({fastagEditCar.plateNumber})
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                New Balance (₹)
              </label>
              <input
                type="number"
                step="any"
                autoFocus
                value={fastagInput}
                onChange={(e) => setFastagInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFastagEditCar(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveFastagBalance()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                Save Balance
              </button>
            </div>
          </div>
        </div>
      )}

      {lightbox && (
        <ImageLightbox
          src={lightbox.src}
          title={lightbox.title}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
