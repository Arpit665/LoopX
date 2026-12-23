import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Award,
  CheckCircle2,
  Coins,
  Layers,
  LogOut,
  Recycle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { auth, db } from './firebase';
import { STEPS } from './constants';
import AuthCard from './components/AuthCard';
import ScanStep from './components/ScanStep';
import ListStep from './components/ListStep';
import MatchStep from './components/MatchStep';
import CertificateStep from './components/CertificateStep';
import HistoryView from './components/HistoryView';
import DeckGuideTab from './components/DeckGuideTab';

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [step, setStep] = useState(2);
  const [view, setView] = useState('flow'); // 'flow' | 'history' | 'deck'
  const [scanResult, setScanResult] = useState(null);
  const [activeListing, setActiveListing] = useState(null);
  const [activeCert, setActiveCert] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setStep(2);
      } else {
        setProfile(null);
        setScanResult(null);
        setActiveListing(null);
        setActiveCert(null);
        setView((prev) => (prev === 'deck' ? 'deck' : 'flow'));
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        setProfile(snap.data());
      }
    });
    return unsub;
  }, [user]);

  const loadCertificates = async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const q = query(collection(db, 'certificates'), where('userId', '==', user.uid));
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      rows.sort((a, b) => (b.issuedAt?.seconds || 0) - (a.issuedAt?.seconds || 0));
      setCertificates(rows);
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
    setActiveListing(null);
    setActiveCert(null);
    setView('flow');
    setStep(2);
  };

  const currentStepId = !user ? 1 : step;

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950 text-[#E2F7EC]">
      <header className="no-print border-b border-emerald-800/60 bg-emerald-950/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setView('flow')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-400 text-emerald-950 flex items-center justify-center shadow">
              <Recycle className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-lg text-white leading-tight">CircuLoop</p>
              <p className="text-xs text-[#B7E4CC] leading-tight">
                by Team LoopX · From Waste to Value
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <div className="flex items-center gap-1.5 rounded-full bg-emerald-900/90 border border-emerald-600/60 px-3 py-1.5 text-sm font-semibold text-amber-200">
                <Coins className="w-4 h-4 text-amber-300" />
                <span>{profile?.tokens ?? 0} Tokens</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setView('deck')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition ${
                view === 'deck'
                  ? 'bg-emerald-400 text-emerald-950 border-emerald-300'
                  : 'bg-emerald-900/70 text-[#E2F7EC] border-emerald-700 hover:bg-emerald-800'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-4 h-4" />
                Architecture & Deck
              </span>
            </button>

            {user && (
              <>
                <button
                  type="button"
                  onClick={handleOpenHistory}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition ${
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
                  className="p-2 rounded-lg border border-emerald-700 bg-emerald-900/60 text-[#E2F7EC] hover:bg-emerald-800 transition"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {!authReady ? (
          <div className="text-center py-20 text-[#E2F7EC]">Loading CircuLoop…</div>
        ) : view === 'deck' ? (
          <DeckGuideTab />
        ) : (
          <>
            {view === 'flow' && (
              <nav className="no-print grid grid-cols-5 gap-2">
                {STEPS.map((s) => {
                  const done = s.id < currentStepId || (user && s.id === 1);
                  const active = s.id === currentStepId;
                  return (
                    <div
                      key={s.id}
                      className={`rounded-xl px-2 py-2.5 text-center border text-xs sm:text-sm font-medium transition ${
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

            {!user ? (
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
                    user={user}
                    profile={profile}
                    scanResult={scanResult}
                    onBack={() => setStep(2)}
                    onCreated={(listing) => {
                      setActiveListing(listing);
                      setStep(4);
                    }}
                  />
                )}
                {step === 4 && (
                  <MatchStep
                    user={user}
                    profile={profile}
                    listing={activeListing}
                    onBack={() => setStep(3)}
                    onMatched={(cert) => {
                      setActiveCert(cert);
                      setStep(5);
                    }}
                  />
                )}
                {step === 5 && (
                  <CertificateStep cert={activeCert} onRestart={handleRestart} />
                )}
              </>
            )}

            <section className="no-print grid sm:grid-cols-2 gap-4 pt-4 border-t border-emerald-800/60">
              <div className="rounded-xl border border-emerald-700/50 bg-emerald-900/30 p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#B7E4CC]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Future Scope
                </div>
                <p className="font-semibold text-white">AI Pricing & ESG Dashboard</p>
                <p className="text-sm text-[#E2F7EC]">
                  Dynamic ₹/kg scrap benchmarks and automated Scope 3 landfill-diversion reporting for enterprise buyers.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-700/50 bg-emerald-900/30 p-4 space-y-1">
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