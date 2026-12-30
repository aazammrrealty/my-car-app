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
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Droplets,
  ExternalLink,
  FileText,
  Fuel,
  Gauge,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  Wrench,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { CarRecord, FuelLogRecord, ServiceLogRecord } from './types';
import { formatCurrencyINR, formatKm, getExpiryInfo, type ExpiryStatus } from './utils/expiry';
import { CarFormModal, type CarFormData } from './components/CarFormModal';
import { ServiceLogModal, type ServiceLogFormData } from './components/ServiceLogModal';
import { FuelLogModal, type FuelLogFormData } from './components/FuelLogModal';
import { ImageLightbox } from './components/ImageLightbox';
import {
  CarIllustration,
  DocHealthRing,
  MileageChart,
  OilChangeBar,
} from './components/DashboardCharts';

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
    expired: 'bg-rose-100 text-rose-800 border-rose-300',
    soon: 'bg-yellow-100 text-blue-950 border-yellow-400',
    valid: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    missing: 'bg-slate-100 text-slate-700 border-slate-300',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-bold ${styles[status]}`}
    >
      {status === 'expired' && <AlertTriangle className="h-3.5 w-3.5" />}
      {status === 'soon' && <BellRing className="h-3.5 w-3.5" />}
      {status === 'valid' && <CheckCircle2 className="h-3.5 w-3.5" />}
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

  const [showCarModal, setShowCarModal] = useState(false);
  const [editingCar, setEditingCar] = useState<CarRecord | null>(null);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showFuelModal, setShowFuelModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fastagEditCar, setFastagEditCar] = useState<CarRecord | null>(null);
  const [fastagInput, setFastagInput] = useState('');
  const [copiedFastag, setCopiedFastag] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [showExternalBrowserLink, setShowExternalBrowserLink] = useState(false);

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
      if (currentUser) {
        setAuthNotice(null);
        setShowExternalBrowserLink(false);
      }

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
    const asc = [...filtered].sort((a, b) => (a.odometerKm || 0) - (b.odometerKm || 0));
    const withMileage = asc.map((log, idx) => {
      if (idx === 0) return { ...log, tripKm: null as number | null, mileageKmpl: null as number | null };
      const prev = asc[idx - 1];
      const tripKm = log.odometerKm - prev.odometerKm;
      const mileageKmpl = tripKm > 0 && log.liters > 0 ? tripKm / log.liters : null;
      return { ...log, tripKm: tripKm > 0 ? tripKm : null, mileageKmpl };
    });
    return withMileage.reverse();
  }, [fuelLogs, selectedCar]);

  const mileageChartPoints = useMemo(
    () =>
      [...carFuelLogs]
        .reverse()
        .filter((l) => l.mileageKmpl !== null)
        .map((l) => ({
          label: l.fillDate,
          mileage: l.mileageKmpl as number,
          cost: l.cost,
        })),
    [carFuelLogs]
  );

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

  const insInfo = getExpiryInfo(selectedCar?.insuranceExpiryDate);
  const pucInfo = getExpiryInfo(selectedCar?.pucExpiryDate);
  const dlInfo = getExpiryInfo(selectedCar?.driverLicenseExpiryDate);

  return (
    <div className="min-h-screen bg-blue-50/50 pb-12 text-slate-900">
      {/* Header: Royal Blue + Golden Yellow + Circular Logo */}
      <header className="sticky top-0 z-30 border-b-4 border-yellow-400 bg-blue-900 text-white shadow-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png?v=3"
              alt="Aazam MR Logo"
              className="h-12 w-12 rounded-full object-contain shadow-md shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-2xl font-black leading-tight tracking-tight truncate">
                My Car
              </h1>
              <p className="text-sm font-bold text-yellow-300 truncate">
                Aazam MR • Vehicle Hub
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-4 py-2.5 text-base font-extrabold text-blue-950 shadow-sm hover:bg-yellow-300"
                >
                  <Plus className="h-5 w-5" />
                  <span>Add Car</span>
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="rounded-xl bg-white/15 p-3 text-white hover:bg-white/25"
                  title={`Signed in as ${user.email || 'User'} — Sign out`}
                  aria-label="Sign out"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void ensureSignedIn()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-4 py-2.5 text-base font-extrabold text-blue-950 shadow-sm hover:bg-yellow-300"
              >
                <LogIn className="h-5 w-5" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-3 sm:px-4 pt-3 space-y-3">
        {authNotice && (
          <div className="rounded-2xl border border-yellow-300 bg-yellow-50 p-4 text-sm text-blue-950 flex flex-col gap-2">
            <p className="font-medium">{authNotice}</p>
            {showExternalBrowserLink && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800"
              >
                <ExternalLink className="h-4 w-4" />
                Open in Browser to Sign In
              </a>
            )}
          </div>
        )}

        {/* Unauthenticated Welcome */}
        {authReady && !user && (
          <div className="rounded-2xl border border-blue-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex justify-center rounded-2xl bg-blue-50 p-3 border border-blue-100 shrink-0">
                <CarIllustration className="w-36 h-20" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-blue-950">
                  Your Complete Car & Driver Hub
                </h2>
                <p className="mt-1 text-base text-slate-700">
                  Track plate & RC number, insurance, FASTag balance, PUC, servicing & oil km, fuel mileage charts, and driver details—all on one mobile screen.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { icon: ShieldCheck, title: 'Insurance & PUC', sub: 'Expiry alerts' },
                { icon: CreditCard, title: 'FASTag & RC', sub: 'Balance & RC no.' },
                { icon: Wrench, title: 'Service & Oil', sub: 'Parts & km bar' },
                { icon: Droplets, title: 'Fuel & Mileage', sub: 'Live km/L chart' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-blue-100 bg-blue-50/60 p-3"
                >
                  <item.icon className="h-5 w-5 text-blue-700 mb-1" />
                  <p className="text-sm font-bold text-blue-950">{item.title}</p>
                  <p className="text-xs font-medium text-slate-600">{item.sub}</p>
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
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-blue-800"
              >
                <Plus className="h-5 w-5" />
                Add Your First Car
              </button>
              <button
                type="button"
                onClick={() => void ensureSignedIn()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-yellow-400 bg-yellow-300/30 px-5 py-3 text-base font-bold text-blue-950 hover:bg-yellow-300/50"
              >
                <LogIn className="h-5 w-5" />
                Sign in with Google
              </button>
            </div>
          </div>
        )}

        {/* Expiry Alerts Banner */}
        {user && alerts.length > 0 && (
          <section className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-rose-900">
              <BellRing className="h-5 w-5 shrink-0 text-rose-600" />
              <h2 className="text-base font-extrabold">
                Expiry Reminders ({alerts.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {alerts.map((a, idx) => (
                <button
                  key={`${a.carId}-${a.docLabel}-${idx}`}
                  type="button"
                  onClick={() => setSelectedCarId(a.carId)}
                  className="flex w-full items-center justify-between rounded-xl bg-white px-3 py-2 text-left text-sm shadow-2xs border border-rose-100 hover:bg-rose-50/30"
                >
                  <div className="truncate pr-2">
                    <span className="font-bold text-blue-950">{a.carName}</span>{' '}
                    <span className="text-slate-600">• {a.docLabel}</span>
                  </div>
                  <StatusBadge status={a.status} label={a.label} />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Signed-in Empty Garage */}
        {user && cars.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-blue-300 bg-white p-7 text-center space-y-3">
            <div className="mx-auto flex justify-center">
              <CarIllustration className="w-44 h-24" />
            </div>
            <h2 className="text-xl font-extrabold text-blue-950">Your Garage is Empty</h2>
            <p className="text-base text-slate-600 max-w-md mx-auto">
              Add your car to track plate & RC number, insurance, FASTag balance, PUC, servicing, fuel mileage, and driver details.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingCar(null);
                setShowCarModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-base font-bold text-white shadow-sm hover:bg-blue-800"
            >
              <Plus className="h-5 w-5" />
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
                  className={`shrink-0 rounded-xl px-4 py-2 text-sm font-bold transition ${
                    active
                      ? 'bg-blue-800 text-white border-2 border-yellow-400 shadow-sm'
                      : 'bg-white text-blue-950 border border-blue-200 hover:bg-blue-50'
                  }`}
                >
                  {car.carName} • {car.plateNumber}
                </button>
              );
            })}
          </div>
        )}

        {/* SINGLE-PAGE DASHBOARD WITH ALL SECTIONS */}
        {user && selectedCar && (
          <div className="space-y-3">
            {/* SECTION 1: CAR HERO + DOCUMENT HEALTH RING */}
            <section className="overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12">
                {/* Car Image or Custom Illustration */}
                <div className="sm:col-span-5 bg-gradient-to-br from-blue-900 to-blue-800 flex items-center justify-center">
                  {selectedCar.carImage ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          src: selectedCar.carImage,
                          title: `${selectedCar.carName} (${selectedCar.plateNumber})`,
                        })
                      }
                      className="block h-44 sm:h-full w-full"
                    >
                      <img
                        src={selectedCar.carImage}
                        alt={selectedCar.carName}
                        className="h-44 sm:h-full w-full object-cover"
                      />
                    </button>
                  ) : (
                    <div className="py-5 px-4 flex flex-col items-center gap-1.5 text-center">
                      <CarIllustration className="w-40 h-24" />
                      <span className="text-xs font-semibold text-blue-100">
                        Tap Edit to upload car photo
                      </span>
                    </div>
                  )}
                </div>

                {/* Car Info & Doc Health Gauge */}
                <div className="sm:col-span-7 p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-lg bg-yellow-300 border border-yellow-500 px-3 py-0.5 text-sm font-black tracking-wider text-blue-950">
                        {selectedCar.plateNumber}
                      </span>
                      <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold text-blue-950">
                        {selectedCar.carName}
                      </h2>
                      <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-bold text-blue-700">
                        <Gauge className="h-4 w-4" />
                        Odometer: {formatKm(selectedCar.odometerKm)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCar(selectedCar);
                          setShowCarModal(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-sm font-bold text-white hover:bg-blue-800"
                      >
                        <Pencil className="h-4 w-4" />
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

                  <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3">
                    <DocHealthRing
                      statuses={[
                        { label: 'Insurance', status: insInfo.status, daysLeft: insInfo.daysLeft },
                        { label: 'PUC', status: pucInfo.status, daysLeft: pucInfo.daysLeft },
                        { label: 'License', status: dlInfo.status, daysLeft: dlInfo.daysLeft },
                      ]}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* SECTION 2: ACTIVE FASTAG */}
            <section className="rounded-2xl border border-blue-200 bg-white p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-blue-700" />
                  <h3 className="text-base font-extrabold text-blue-950">
                    Active FASTag
                  </h3>
                </div>
                <span className="text-2xl font-black text-blue-800">
                  {formatCurrencyINR(selectedCar.fastagBalance)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50/70 border border-blue-100 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    FASTag Number
                  </p>
                  <p className="text-base font-bold text-blue-950 break-all">
                    {selectedCar.fastagNumber || 'Not set — tap Edit to add'}
                  </p>
                </div>
                {selectedCar.fastagNumber && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(selectedCar.fastagNumber);
                      setCopiedFastag(true);
                      setTimeout(() => setCopiedFastag(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-blue-200 px-2.5 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-50 shrink-0"
                  >
                    {copiedFastag ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy No.
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFastagEditCar(selectedCar);
                    setFastagInput(String(selectedCar.fastagBalance || 0));
                  }}
                  className="rounded-xl bg-yellow-400 py-2.5 text-sm font-extrabold text-blue-950 hover:bg-yellow-300"
                >
                  Update Balance
                </button>
                <a
                  href="https://www.npci.org.in/what-we-do/netc-fastag/check-your-fastag-status"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 py-2.5 text-sm font-bold text-blue-800 hover:bg-blue-100"
                >
                  <ExternalLink className="h-4 w-4" />
                  Check Online
                </a>
              </div>
            </section>

            {/* SECTION 3: INSURANCE & PUC SIDE BY SIDE */}
            <section className="grid grid-cols-2 gap-2.5">
              {/* Insurance */}
              <div className="rounded-2xl border border-blue-200 bg-white p-3 sm:p-4 shadow-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-sm font-extrabold text-blue-950">
                    <ShieldCheck className="h-4 w-4 text-blue-700 shrink-0" />
                    Insurance
                  </span>
                  <StatusBadge {...insInfo} />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Policy No.</p>
                  <p className="text-sm sm:text-base font-bold text-slate-900 break-all">
                    {selectedCar.insurancePolicyNumber || 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Expiry</p>
                  <p className="text-sm sm:text-base font-bold text-blue-900">
                    {selectedCar.insuranceExpiryDate || 'Not set'}
                  </p>
                </div>
              </div>

              {/* PUC */}
              <div className="rounded-2xl border border-blue-200 bg-white p-3 sm:p-4 shadow-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-sm font-extrabold text-blue-950">
                    <Fuel className="h-4 w-4 text-blue-700 shrink-0" />
                    PUC
                  </span>
                  <StatusBadge {...pucInfo} />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">PUC No.</p>
                  <p className="text-sm sm:text-base font-bold text-slate-900 break-all">
                    {selectedCar.pucNumber || 'Not set'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Expiry</p>
                  <p className="text-sm sm:text-base font-bold text-blue-900">
                    {selectedCar.pucExpiryDate || 'Not set'}
                  </p>
                </div>
              </div>
            </section>

            {/* SECTION 4: SERVICING & OIL CHANGE */}
            <section className="rounded-2xl border border-blue-200 bg-white p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wrench className="h-5 w-5 text-blue-700" />
                  <h3 className="text-base font-extrabold text-blue-950">
                    Servicing & Oil Change
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowServiceModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-sm font-bold text-white shadow-sm hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" />
                  Log Service
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-blue-50/70 p-2.5 border border-blue-100">
                  <p className="text-xs font-semibold text-slate-600">Last Service</p>
                  <p className="mt-0.5 text-sm sm:text-base font-extrabold text-blue-950">
                    {carLogs[0]?.serviceDate || 'None'}
                  </p>
                </div>
                <div className="rounded-xl bg-blue-50/70 p-2.5 border border-blue-100">
                  <p className="text-xs font-semibold text-slate-600">Last Oil km</p>
                  <p className="mt-0.5 text-sm sm:text-base font-extrabold text-blue-950">
                    {latestOilLog ? formatKm(latestOilLog.oilChangeKm) : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-yellow-100/80 p-2.5 border border-yellow-300">
                  <p className="text-xs font-semibold text-blue-950">Next Oil Due</p>
                  <p className="mt-0.5 text-sm sm:text-base font-extrabold text-blue-950">
                    {latestOilLog && latestOilLog.nextOilChangeKm
                      ? formatKm(latestOilLog.nextOilChangeKm)
                      : '—'}
                  </p>
                </div>
              </div>

              <OilChangeBar
                currentOdo={selectedCar.odometerKm || 0}
                lastOilKm={latestOilLog?.oilChangeKm || 0}
                nextOilKm={latestOilLog?.nextOilChangeKm || 0}
              />

              {carLogs.length > 0 && (
                <div className="space-y-2 pt-1">
                  {carLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-blue-100 bg-blue-50/30 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Calendar className="h-4 w-4 text-blue-700" />
                          <span className="text-sm font-extrabold text-blue-950">
                            {log.serviceDate}
                          </span>
                          <span className="rounded-lg bg-white border border-blue-200 px-2 py-0.5 text-xs font-bold text-blue-900">
                            {formatKm(log.odometerKm)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-extrabold text-blue-950">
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
                        <p className="text-xs font-bold text-emerald-700">
                          Oil changed at {formatKm(log.oilChangeKm)}
                          {log.nextOilChangeKm > 0
                            ? ` • Next due at ${formatKm(log.nextOilChangeKm)}`
                            : ''}
                        </p>
                      )}
                      {log.partsReplaced && (
                        <p className="text-sm text-slate-800">
                          <span className="font-bold text-blue-950">Parts: </span>
                          {log.partsReplaced}
                        </p>
                      )}
                      {log.notes && (
                        <p className="text-xs text-slate-600">{log.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* SECTION 5: FUEL RECHARGE & MILEAGE CHART */}
            <section className="rounded-2xl border border-blue-200 bg-white p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Droplets className="h-5 w-5 text-blue-700" />
                  <h3 className="text-base font-extrabold text-blue-950">
                    Fuel Recharge & Mileage
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFuelModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-3.5 py-2 text-sm font-extrabold text-blue-950 shadow-sm hover:bg-yellow-300"
                >
                  <Plus className="h-4 w-4" />
                  Add Fuel
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-xl bg-blue-900 text-white p-3">
                  <p className="text-xs font-semibold text-yellow-300">Avg Mileage</p>
                  <p className="mt-0.5 text-lg font-black">
                    {fuelStats.avgMileage !== null
                      ? `${fuelStats.avgMileage.toFixed(1)} km/L`
                      : 'Need 2+ logs'}
                  </p>
                </div>
                <div className="rounded-xl bg-blue-50/70 p-3 border border-blue-100">
                  <p className="text-xs font-semibold text-slate-600">Total Fuel</p>
                  <p className="mt-0.5 text-base font-extrabold text-blue-950">
                    {fuelStats.totalLiters.toFixed(1)} L
                  </p>
                </div>
                <div className="rounded-xl bg-blue-50/70 p-3 border border-blue-100">
                  <p className="text-xs font-semibold text-slate-600">Total Cost</p>
                  <p className="mt-0.5 text-base font-extrabold text-blue-950">
                    {formatCurrencyINR(fuelStats.totalCost)}
                  </p>
                </div>
                <div className="rounded-xl bg-yellow-100/80 p-3 border border-yellow-300">
                  <p className="text-xs font-semibold text-blue-950">Running Cost</p>
                  <p className="mt-0.5 text-base font-extrabold text-blue-950">
                    {fuelStats.avgCostPerKm !== null
                      ? `₹${fuelStats.avgCostPerKm.toFixed(2)}/km`
                      : '—'}
                  </p>
                </div>
              </div>

              <MileageChart points={mileageChartPoints} />

              {carFuelLogs.length > 0 && (
                <div className="space-y-2 pt-1">
                  {carFuelLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-blue-100 bg-blue-50/30 p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-blue-950">
                            {log.fillDate}
                          </span>
                          <span className="rounded-lg bg-white border border-blue-200 px-2 py-0.5 text-xs font-bold text-blue-900">
                            {formatKm(log.odometerKm)}
                          </span>
                          <span className="rounded-lg bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-950">
                            {log.liters} L
                          </span>
                          {log.mileageKmpl !== null && (
                            <span className="rounded-lg bg-yellow-300 px-2 py-0.5 text-xs font-extrabold text-blue-950">
                              {log.mileageKmpl.toFixed(1)} km/L
                            </span>
                          )}
                        </div>
                        {log.notes && (
                          <p className="text-xs text-slate-600">{log.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold text-blue-950">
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
                  ))}
                </div>
              )}
            </section>

            {/* SECTION 6: CAR RC NUMBER & OPTIONAL RC IMAGES */}
            <section className="rounded-2xl border border-blue-200 bg-white p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-blue-700" />
                  <h3 className="text-base font-extrabold text-blue-950">
                    Car RC Details
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1 text-sm font-bold text-blue-950">
                    RC No: {selectedCar.rcNumber || 'Not set'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCar(selectedCar);
                      setShowCarModal(true);
                    }}
                    className="text-sm font-bold text-blue-700 hover:underline"
                  >
                    Edit RC
                  </button>
                </div>
              </div>

              {(selectedCar.rcFrontImage || selectedCar.rcBackImage) ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { label: 'RC Front', src: selectedCar.rcFrontImage },
                    { label: 'RC Back', src: selectedCar.rcBackImage },
                  ]
                    .filter((d) => Boolean(d.src))
                    .map((docImg) => (
                      <button
                        key={docImg.label}
                        type="button"
                        onClick={() =>
                          setLightbox({
                            src: docImg.src,
                            title: `${selectedCar.carName} — ${docImg.label}`,
                          })
                        }
                        className="rounded-xl border border-blue-200 bg-blue-50/40 overflow-hidden text-left"
                      >
                        <p className="px-3 py-1.5 text-sm font-bold text-blue-950 border-b border-blue-100 bg-white">
                          {docImg.label} (Tap to zoom)
                        </p>
                        <img
                          src={docImg.src}
                          alt={docImg.label}
                          className="h-36 w-full object-cover"
                        />
                      </button>
                    ))}
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  RC Front &amp; Back images are optional — tap <strong>Edit RC</strong> if you want to attach photos.
                </p>
              )}
            </section>

            {/* SECTION 7: DRIVER DETAILS */}
            <section className="rounded-2xl border border-blue-200 bg-white p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-xl bg-blue-100 p-2 text-blue-800">
                    <UserIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-blue-950">
                      Driver Details
                    </h3>
                    <p className="text-xs font-medium text-slate-600">
                      Assigned driver & license status
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge {...dlInfo} />
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCar(selectedCar);
                      setShowCarModal(true);
                    }}
                    className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
                  >
                    Update Driver
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-blue-50/60 p-3 border border-blue-100">
                  <p className="text-xs font-semibold text-slate-500">Driver Name</p>
                  <p className="mt-0.5 text-base font-bold text-blue-950">
                    {selectedCar.driverName || 'Self / Not set'}
                  </p>
                </div>
                <div className="rounded-xl bg-blue-50/60 p-3 border border-blue-100">
                  <p className="text-xs font-semibold text-slate-500">Phone</p>
                  {selectedCar.driverPhone ? (
                    <a
                      href={`tel:${selectedCar.driverPhone}`}
                      className="mt-0.5 inline-flex items-center gap-1 text-base font-bold text-blue-700 hover:underline"
                    >
                      <Phone className="h-4 w-4" />
                      {selectedCar.driverPhone}
                    </a>
                  ) : (
                    <p className="mt-0.5 text-base font-semibold text-slate-500">Not set</p>
                  )}
                </div>
                <div className="rounded-xl bg-blue-50/60 p-3 border border-blue-100">
                  <p className="text-xs font-semibold text-slate-500">License No.</p>
                  <p className="mt-0.5 text-base font-bold text-blue-950 break-all">
                    {selectedCar.driverLicenseNumber || 'Not set'}
                  </p>
                </div>
                <div className="rounded-xl bg-blue-50/60 p-3 border border-blue-100">
                  <p className="text-xs font-semibold text-slate-500">License Expiry</p>
                  <p className="mt-0.5 text-base font-bold text-blue-950">
                    {selectedCar.driverLicenseExpiryDate || 'Not set'}
                  </p>
                </div>
              </div>

              {selectedCar.driverLicenseImage && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      src: selectedCar.driverLicenseImage,
                      title: `${selectedCar.driverName || 'Driver'} — License`,
                    })
                  }
                  className="block w-full overflow-hidden rounded-xl border border-blue-200"
                >
                  <img
                    src={selectedCar.driverLicenseImage}
                    alt="Driver License"
                    className="h-44 w-full object-cover"
                  />
                </button>
              )}
            </section>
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
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-blue-950/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-4 border-2 border-yellow-400">
            <h3 className="text-lg font-extrabold text-blue-950">
              Update FASTag Balance
            </h3>
            <p className="text-sm font-medium text-slate-600">
              {fastagEditCar.carName} ({fastagEditCar.plateNumber})
            </p>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                New Balance (₹)
              </label>
              <input
                type="number"
                step="any"
                autoFocus
                value={fastagInput}
                onChange={(e) => setFastagInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base font-bold focus:border-blue-600 focus:outline-none"
              />
              <div className="mt-2 flex gap-2">
                {[500, 1000, -100].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() =>
                      setFastagInput(String((Number(fastagInput) || 0) + delta))
                    }
                    className="flex-1 rounded-lg bg-blue-50 border border-blue-200 py-1.5 text-xs font-extrabold text-blue-900 hover:bg-blue-100"
                  >
                    {delta > 0 ? `+₹${delta}` : `-₹${Math.abs(delta)}`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFastagEditCar(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveFastagBalance()}
                className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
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

      {/* Privacy & Data Protection Footer Disclaimer */}
      <footer className="mx-auto max-w-4xl px-4 pt-6 pb-8">
        <div className="rounded-2xl border border-blue-200 bg-white p-4 shadow-xs text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-blue-950">
            <Lock className="h-4 w-4 text-blue-700" />
            <span>Privacy & Data Protection</span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            <strong>Disclaimer:</strong> All your car details, documents, RC &amp; license photos, servicing, fuel logs, and driver information are strictly private to your signed-in account and are <strong>never shared with, sold to, or accessible by anyone else</strong>.
          </p>
          <button
            type="button"
            onClick={() => setShowPrivacyModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 px-4 py-2 text-sm font-bold text-blue-800 hover:bg-blue-100"
          >
            <ShieldCheck className="h-4 w-4" />
            View Privacy &amp; Data Protection Policy
          </button>
        </div>
      </footer>

      {/* Privacy & Data Protection Policy Modal */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-blue-950/60 p-0 sm:p-4">
          <div className="flex max-h-[90vh] w-full sm:max-w-lg flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl border-t-4 sm:border-2 border-yellow-400">
            <div className="flex items-center justify-between border-b border-blue-100 px-4 py-3.5 bg-blue-900 text-white rounded-t-xl">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-yellow-400" />
                <h2 className="text-lg font-extrabold">
                  Privacy &amp; Data Protection Policy
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="rounded-full p-1.5 text-white hover:bg-white/20"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-base text-slate-700">
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5">
                <p className="font-bold text-blue-950">
                  1. Strictly Private Account Isolation
                </p>
                <p className="mt-1 text-sm">
                  Every vehicle, document number, FASTag balance, servicing record, fuel log, driver detail, and uploaded photo (Car, RC, Driver License) is tied exclusively to your authenticated Google account. No other user can view, edit, or access your records.
                </p>
              </div>
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5">
                <p className="font-bold text-blue-950">
                  2. Zero Data Sharing
                </p>
                <p className="mt-1 text-sm">
                  My Car (Aazam MR) never sells, rents, or shares your personal, vehicle, or driver information with any third party, advertiser, or external service.
                </p>
              </div>
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5">
                <p className="font-bold text-blue-950">
                  3. Full User Control &amp; Deletion
                </p>
                <p className="mt-1 text-sm">
                  You own your data. You can update or permanently delete any car, uploaded document photo, servicing entry, or fuel log at any time directly from the app.
                </p>
              </div>
              <div className="rounded-xl bg-yellow-50 border border-yellow-300 p-3.5">
                <p className="font-bold text-blue-950">
                  4. Encrypted Transmission &amp; Access Rules
                </p>
                <p className="mt-1 text-sm">
                  All connections use HTTPS encryption, and server-enforced database security rules verify your signed-in identity on every read and write request.
                </p>
              </div>
            </div>
            <div className="border-t border-slate-200 p-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-base font-bold text-white hover:bg-blue-800"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
