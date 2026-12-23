import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AlertCircle, ArrowLeft, Building2, CheckCircle2, Database } from 'lucide-react';
import { db } from '../firebase';
import { seedDemoBuyers } from '../seedBuyers';
import { GRADE_RANK } from '../constants';

export default function MatchStep({ user, profile, listing, onBack, onMatched }) {
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [matchingId, setMatchingId] = useState('');
  const [error, setError] = useState('');

  const fetchBuyers = async () => {
    setLoading(true);
    setError('');
    try {
      const q = query(
        collection(db, 'buyers'),
        where('acceptedMaterials', 'array-contains', listing.material)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => {
        const aOk = (GRADE_RANK[listing.grade] || 1) >= (GRADE_RANK[a.minGrade] || 1);
        const bOk = (GRADE_RANK[listing.grade] || 1) >= (GRADE_RANK[b.minGrade] || 1);
        if (aOk !== bOk) return aOk ? -1 : 1;
        return (b.pricePerKg || 0) - (a.pricePerKg || 0);
      });
      setBuyers(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (listing?.material) {
      fetchBuyers();
    }
  }, [listing?.material, listing?.grade]);

  const handleSeed = async () => {
    setSeeding(true);
    setError('');
    try {
      await seedDemoBuyers(db);
      await fetchBuyers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSeeding(false);
    }
  };

  const handleConfirmMatch = async (buyer) => {
    setMatchingId(buyer.id);
    setError('');
    try {
      const weight = Number(listing.estimatedWeightKg) || 1;
      const estimatedValueInr = Math.round(weight * (Number(buyer.pricePerKg) || 0));
      const gradeBonus = listing.grade === 'A' ? 15 : listing.grade === 'B' ? 10 : 5;
      const tokensAwarded = Math.max(10, Math.round(weight * 2 + gradeBonus));

      const certRef = doc(collection(db, 'certificates'));
      const certCode = `CLX-${certRef.id.slice(0, 8).toUpperCase()}`;

      const certData = {
        certCode,
        listingId: listing.id,
        userId: user.uid,
        generatorName:
          profile?.name || user.displayName || user.email?.split('@')[0] || 'Generator',
        buyerId: buyer.id,
        buyerName: buyer.companyName,
        buyerCity: buyer.city,
        material: listing.material,
        grade: listing.grade,
        estimatedWeightKg: weight,
        pricePerKg: buyer.pricePerKg,
        estimatedValueInr,
        tokensAwarded,
        issuedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.update(doc(db, 'listings', listing.id), {
        status: 'completed',
        matchedBuyerId: buyer.id,
        matchedBuyerName: buyer.companyName,
        estimatedValueInr,
        completedAt: serverTimestamp(),
      });
      batch.set(certRef, certData);
      batch.update(doc(db, 'users', user.uid), {
        tokens: increment(tokensAwarded),
      });

      await batch.commit();
      onMatched({
        id: certRef.id,
        ...certData,
        issuedDateDisplay: new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setMatchingId('');
    }
  };

  if (!listing) return null;

  return (
    <section className="rounded-2xl border border-emerald-700/70 bg-emerald-900/45 p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-white">4. B2B Buyer Matchmaking</h2>
        <p className="text-sm text-[#E2F7EC]">
          Live Firestore matches for{' '}
          <span className="font-semibold text-white">
            {listing.estimatedWeightKg} kg of Grade {listing.grade} {listing.material}
          </span>{' '}
          from {listing.city}.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <p className="text-[#E2F7EC] py-8 text-center">Querying Firestore buyers…</p>
      ) : buyers.length === 0 ? (
        <div className="rounded-2xl border border-emerald-600/60 bg-emerald-950/70 p-6 text-center space-y-4">
          <Database className="w-8 h-8 text-emerald-300 mx-auto" />
          <div className="space-y-1">
            <p className="font-semibold text-white">No buyers found for {listing.material}</p>
            <p className="text-sm text-[#E2F7EC]">
              Populate 8 Delhi NCR demo buyers into your Firestore{' '}
              <code className="text-emerald-300">buyers</code> collection to test matchmaking.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="px-5 py-2.5 rounded-xl bg-emerald-400 text-emerald-950 font-bold hover:bg-emerald-300 disabled:opacity-50 transition"
          >
            {seeding ? 'Seeding buyers…' : 'Seed 8 Demo Buyers'}
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {buyers.map((buyer) => {
            const meetsGrade =
              (GRADE_RANK[listing.grade] || 1) >= (GRADE_RANK[buyer.minGrade] || 1);
            const payout = Math.round(
              (Number(listing.estimatedWeightKg) || 1) * (Number(buyer.pricePerKg) || 0)
            );
            return (
              <div
                key={buyer.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                  meetsGrade
                    ? 'border-emerald-500/70 bg-emerald-950/75'
                    : 'border-emerald-800 bg-emerald-950/40 opacity-85'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-emerald-300 shrink-0" />
                      <h3 className="font-bold text-white leading-snug">
                        {buyer.companyName}
                      </h3>
                    </div>
                    {meetsGrade && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 border border-emerald-400/50 px-2 py-0.5 text-xs font-semibold text-[#E2F7EC] shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        Best fit
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#B7E4CC]">
                    {buyer.city} · Min Grade {buyer.minGrade} · {buyer.turnaround}
                  </p>
                  <div className="flex items-baseline justify-between pt-2 border-t border-emerald-800/80">
                    <span className="text-sm text-[#E2F7EC]">
                      ₹{Number(buyer.pricePerKg).toLocaleString('en-IN')}/kg
                    </span>
                    <span className="text-lg font-bold text-white">
                      Est. ₹{payout.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleConfirmMatch(buyer)}
                  disabled={Boolean(matchingId)}
                  className="w-full py-2.5 rounded-xl bg-emerald-400 text-emerald-950 font-bold text-sm hover:bg-emerald-300 disabled:opacity-50 transition"
                >
                  {matchingId === buyer.id
                    ? 'Issuing certificate…'
                    : 'Match & Issue Certificate'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-600 text-[#E2F7EC] hover:bg-emerald-800/70 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Listing
        </button>
      </div>
    </section>
  );
}