import { useEffect, useState } from 'react';
import { getIdTokenResult, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  doc,
  onSnapshot,
} from 'firebase/firestore';
import {
  Award,
  CheckCircle2,
  Coins,
  LogOut,
  Recycle,
  ShieldCheck,
  Sparkles,
  Store,
  ScanLine,
} from 'lucide-react';
import { auth, db } from './firebase';
import AuthCard from './components/AuthCard';
import ScanStep from './components/ScanStep';
import ListStep from './components/ListStep';
import CertificateStep from './components/CertificateStep';
import HistoryView from './components/HistoryView';
import MarketplaceTab from './components/MarketplaceTab';
import { apiRequest, publicApiRequest } from './api';

const SELLER_STEPS = [
  { id: 1, label: 'Sign Up' },
  { id: 2, label: 'AI Scan' },
  { id: 3, label: 'List to Market' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [privilegedRole, setPrivilegedRole] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [step, setStep] = useState(2);
  const [view, setView] = useState('market'); // 'market' | 'flow' | 'history'
  const [marketRole, setMarketRole] = useState(null); // null | 'buyer' | 'seller'
  const [marketResetKey, setMarketResetKey] = useState(0);
  const [scanResult, setScanResult] = useState(null);
  const [activeCert, setActiveCert] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [certificateError, setCertificateError] = useState('');
  const [certificateSaving, setCertificateSaving] = useState(false);

  const [marketListings, setMarketListings] = useState([]);

  const refreshMarketplaceListings = async () => {
    const { listings } = await publicApiRequest('/api/listings');
    setMarketListings(
      listings.map((listing) => ({
        ...listing,
        rating: listing.rating || 0,
        verified: false,
      }))
    );
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      setMarketRole(null);
      setProfile(null);
      setPrivilegedRole(null);
      if (currentUser) {
        setStep(2);
        getIdTokenResult(currentUser).then(({ claims }) => {
          const roleFromClaims =
            claims.admin === true ? 'admin' : claims.inspector === true ? 'inspector' : null;
          if (auth.currentUser?.uid === currentUser.uid) {
            setPrivilegedRole(roleFromClaims);
            if (roleFromClaims) setMarketRole('operator');
          }
        }).catch((error) => {
          if (auth.currentUser?.uid === currentUser.uid) {
            setCertificateError(`Account permissions could not be loaded: ${error.message}`);
          }
        });
      } else {
        setScanResult(null);
        setActiveCert(null);
        setView((prev) => (prev === 'history' ? 'market' : prev));
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        const userProfile = snap.data();
        setProfile(userProfile);
        if (userProfile.role === 'buyer') {
          setMarketRole('buyer');
          setView('market');
        }
      }
    });
    return unsub;
  }, [user]);

  useEffect(() => {
    let active = true;
    publicApiRequest('/api/listings')
      .then(({ listings }) => {
        if (active) {
          setMarketListings(
            listings.map((listing) => ({
              ...listing,
              rating: listing.rating || 0,
              verified: false,
            }))
          );
        }
      })
      .catch((error) => {
        if (active) {
          setCertificateError(`Marketplace listings could not be loaded: ${error.message}`);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const loadCertificates = async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const { certificates: rows } = await apiRequest('/api/certificates');
      setCertificates(rows);
    } catch (error) {
      setCertificateError(`Certificates could not be loaded: ${error.message}`);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleOpenHistory = () => {
    setView('history');
    loadCertificates();
  };

  const handleRestart = () => {
    setScanResult(null);
    setActiveCert(null);
    setCertificateError('');
    setView('flow');
    setStep(2);
  };

  const handleIssueCertificate = async (order) => {
    setCertificateError('');
    setCertificateSaving(true);
    try {
      const { certificate } = await apiRequest(
        `/api/orders/${encodeURIComponent(order.id || order.orderId)}/certificate`,
        { method: 'POST', body: JSON.stringify({}) }
      );
      setActiveCert(certificate);
      setCertificates((previous) => [
        certificate,
        ...previous.filter((savedCertificate) => savedCertificate.id !== certificate.id),
      ]);
      setView('flow');
      setStep(5);
    } catch (error) {
      setCertificateError(`Certificate could not be issued: ${error.message}`);
    } finally {
      setCertificateSaving(false);
    }
  };

  const handleSellerListed = (listing) => {
    const safeListing = listing || {};
    const firstAvailable = (...values) =>
      values.find((value) => value !== undefined && value !== null && value !== '');
    const material =
      firstAvailable(
        safeListing.material,
        safeListing.category,
        scanResult?.material,
        scanResult?.category
      ) || 'Other';
    const grade = firstAvailable(safeListing.grade, scanResult?.grade) || 'B';
    const title =
      firstAvailable(safeListing.title, safeListing.name) ||
      `${material || 'Industrial'} Lot (Grade ${grade})`;
    const pricePerKg = Number(
      firstAvailable(
        safeListing.pricePerKg,
        safeListing.price,
        safeListing.expectedPrice,
        scanResult?.pricePerKg,
        scanResult?.price,
        scanResult?.expectedPrice
      ) ?? 45
    );
    const weightKg = Number(
      firstAvailable(
        safeListing.weightKg,
        safeListing.availableWeightKg,
        safeListing.weight,
        safeListing.quantity,
        safeListing.estimatedWeightKg,
        scanResult?.weightKg,
        scanResult?.weight,
        scanResult?.quantity,
        scanResult?.estimatedWeightKg
      ) ?? 100
    );
    const newMarketItem = {
      id: safeListing.id || `LX-${Math.floor(200 + Math.random() * 800)}`,
      title,
      material,
      grade,
      pricePerKg: Number.isFinite(pricePerKg) ? pricePerKg : 45,
      weightKg: Number.isFinite(weightKg) ? weightKg : 100,
      location:
        firstAvailable(
          safeListing.location,
          safeListing.city,
          scanResult?.location,
          scanResult?.city
        ) || 'Delhi NCR',
      seller:
        firstAvailable(
          safeListing.seller,
          safeListing.sellerName,
          safeListing.userName,
          profile?.name,
          user?.displayName,
          user?.email
        ) || 'Verified Seller',
      rating: 0,
      verified: false,
      status: safeListing.status || 'open',
      showcase: safeListing.showcase === true,
      notes:
        firstAvailable(
          safeListing.notes,
          safeListing.description,
          safeListing.aiSummary,
          scanResult?.notes,
          scanResult?.description,
          scanResult?.aiSummary
        ) ||
        'AI-scanned and listed from Seller Dashboard. Pending on-site buyer inspection.',
      image:
        firstAvailable(
          safeListing.image,
          safeListing.imageUrl,
          scanResult?.image,
          scanResult?.imageUrl,
          scanResult?.imagePreview
        ) ||
        'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80',
    };

    setMarketListings((previous) => [
      newMarketItem,
      ...previous.filter((item) => item.id !== newMarketItem.id),
    ]);
    setScanResult(null);
    setStep(2);
    setMarketRole('seller');
    setMarketResetKey((prev) => prev + 1);
    setView('market');
  };

  const currentStepId = !user ? 1 : step;

  return (
    <div className="app-shell min-h-screen">
      <header className="app-topbar no-print border-b backdrop-blur sticky top-0 z-20">
        <div className="app-topbar-inner max-w-6xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setMarketRole(null);
              setView('market');
            }}
            className="app-brand flex items-center gap-2.5 text-left"
          >
            <div className="app-brand-mark w-9 h-9 rounded-xl bg-emerald-400 text-emerald-950 flex items-center justify-center shadow">
              <Recycle className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-lg text-white leading-tight">CircuLoop</p>
              <p className="text-xs text-[#B7E4CC] leading-tight">
                by Team LoopX · From Waste to Value
              </p>
            </div>
          </button>

          <div className="app-nav flex flex-wrap items-center gap-2">
            {user && (
              <div className="account-tokens flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold text-amber-200">
                <Coins className="w-4 h-4 text-amber-300" />
                <span>{profile?.tokens ?? 0} Tokens</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setView('market')}
              className={`app-nav-button ${view === 'market' ? 'is-active' : ''} px-3 py-1.5 rounded-lg text-sm font-semibold border transition ${
                view === 'market'
                  ? 'bg-emerald-400 text-emerald-950 border-emerald-300'
                  : 'bg-emerald-900/70 text-[#E2F7EC] border-emerald-700 hover:bg-emerald-800'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Store className="w-4 h-4" />
                B2B Market
              </span>
            </button>

            {profile?.role !== 'buyer' && (
            <button
              type="button"
              onClick={() => setView('flow')}
              className={`app-nav-button ${view === 'flow' ? 'is-active' : ''} px-3 py-1.5 rounded-lg text-sm font-medium border transition ${
                view === 'flow'
                  ? 'bg-emerald-400 text-emerald-950 border-emerald-300'
                  : 'bg-emerald-900/70 text-[#E2F7EC] border-emerald-700 hover:bg-emerald-800'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <ScanLine className="w-4 h-4" />
                {user ? 'Sell (AI Scan)' : 'Sign Up / Sell'}
              </span>
            </button>
            )}

            {user && (
              <>
                <button
                  type="button"
                  onClick={handleOpenHistory}
                  className={`app-nav-button ${view === 'history' ? 'is-active' : ''} px-3 py-1.5 rounded-lg text-sm font-medium border transition ${
                    view === 'history'
                      ? 'bg-emerald-400 text-emerald-950 border-emerald-300'
                      : 'bg-emerald-900/70 text-[#E2F7EC] border-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    Certificates
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="app-icon-button p-2 rounded-lg border border-emerald-700 bg-emerald-900/60 text-[#E2F7EC] hover:bg-emerald-800 transition"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className={`app-main space-y-8 ${view === 'market' ? 'app-main-market' : ''}`}>
        {certificateError && (
          <div
            role="alert"
            className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100"
          >
            <span>{certificateError}</span>
          </div>
        )}
        {!authReady ? (
          <div className="text-center py-20 text-[#E2F7EC]">Loading CircuLoop…</div>
        ) : view === 'market' ? (
          <MarketplaceTab
            listings={marketListings}
            setListings={setMarketListings}
            role={marketRole}
            setRole={setMarketRole}
            marketResetKey={marketResetKey}
            accountRole={privilegedRole || profile?.role}
            currentUserId={user?.uid}
            certificateSaving={certificateSaving}
            onRefreshListings={refreshMarketplaceListings}
            onOpenSellerFlow={() => {
              if (profile?.role === 'buyer') {
                setCertificateError('Buyer accounts cannot open the seller scan flow.');
                return;
              }
              setView('flow');
            }}
            onIssueCertificate={handleIssueCertificate}
          />
        ) : (
          <>
            {view === 'flow' && (
              <nav className="no-print grid grid-cols-3 gap-2">
                {SELLER_STEPS.map((s) => {
                  const done = s.id < currentStepId || (user && s.id === 1);
                  const active = s.id === currentStepId;
                  return (
                    <div
                      key={s.id}
                      className={`flow-progress-step rounded-xl px-2 py-2.5 text-center border text-xs sm:text-sm font-medium transition ${
                        active
                          ? 'bg-emerald-400 text-emerald-950 border-emerald-300 shadow'
                          : done
                          ? 'bg-emerald-800/80 text-[#E2F7EC] border-emerald-600/70'
                          : 'bg-emerald-950/60 text-[#B7E4CC]/70 border-emerald-800/60'
                      }`}
                    >
                      <span className="inline-flex items-center justify-center gap-1">
                        {done && <CheckCircle2 className="w-3.5 h-3.5 hidden sm:inline" />}
                        <span>
                          {s.id}. {s.label}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </nav>
            )}

            {!user && step !== 5 ? (
              <AuthCard />
            ) : view === 'history' ? (
              <HistoryView
                certificates={certificates}
                loading={loadingHistory}
                onBack={() => setView('flow')}
                onSelectCert={(cert) => {
                  setActiveCert(cert);
                  setView('flow');
                  setStep(5);
                }}
              />
            ) : (
              <>
                {step === 2 && (
                  <ScanStep
                    onScanned={(result) => {
                      setScanResult(result);
                      setStep(3);
                    }}
                  />
                )}
                {step === 3 && (
                  <ListStep
                    scanResult={scanResult}
                    onBack={() => setStep(2)}
                    onCreated={handleSellerListed}
                  />
                )}
                {step === 5 && (
                  <CertificateStep
                    cert={activeCert}
                    saving={certificateSaving}
                    onRestart={handleRestart}
                  />
                )}
              </>
            )}

            <section className="no-print grid sm:grid-cols-2 gap-4 pt-4 border-t border-emerald-800/60">
              <div className="app-panel rounded-xl border border-emerald-700/50 bg-emerald-900/30 p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#B7E4CC]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Future Scope
                </div>
                <p className="font-semibold text-white">AI Pricing & ESG Dashboard</p>
                <p className="text-sm text-[#E2F7EC]">
                  Dynamic ₹/kg scrap benchmarks and automated Scope 3 landfill-diversion reporting for enterprise buyers.
                </p>
              </div>
              <div className="app-panel rounded-xl border border-emerald-700/50 bg-emerald-900/30 p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#B7E4CC]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Future Scope
                </div>
                <p className="font-semibold text-white">Blockchain Traceability</p>
                <p className="text-sm text-[#E2F7EC]">
                  Anchoring issued Impact Certificate hashes on-chain for immutable third-party sustainability audits.
                </p>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}