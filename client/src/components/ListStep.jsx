import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react';
import { db } from '../firebase';
import { MATERIALS } from '../constants';

export default function ListStep({ user, profile, scanResult, onBack, onCreated }) {
  const [title, setTitle] = useState(
    `Grade ${scanResult?.grade || 'B'} ${scanResult?.material || 'Plastic'} Lot`
  );
  const [material, setMaterial] = useState(scanResult?.material || 'Plastic');
  const [grade, setGrade] = useState(scanResult?.grade || 'B');
  const [estimatedWeightKg, setEstimatedWeightKg] = useState(
    scanResult?.estimatedWeightKg || 20
  );
  const [city, setCity] = useState('Ghaziabad');
  const [aiSummary, setAiSummary] = useState(scanResult?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const weight = Math.max(0.5, Number(estimatedWeightKg) || 1);
      const payload = {
        userId: user.uid,
        userName: profile?.name || user.displayName || user.email?.split('@')[0] || 'Generator',
        title: title.trim() || `${material} Lot`,
        material,
        grade,
        estimatedWeightKg: weight,
        confidence: scanResult?.confidence ?? null,
        city: city.trim() || 'Delhi NCR',
        aiSummary: aiSummary.trim(),
        status: 'open',
        matchedBuyerId: null,
        matchedBuyerName: null,
        createdAt: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, 'listings'), payload);
      onCreated({ id: ref.id, ...payload });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-emerald-700/70 bg-emerald-900/45 p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-white">3. Confirm & Save Listing</h2>
        <p className="text-sm text-[#E2F7EC]">
          Review the scan output, adjust weight or location if needed, and save the lot to Firestore.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-sm text-[#E2F7EC] mb-1">Listing title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-[#E2F7EC] mb-1">Material</label>
            <select
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              {MATERIALS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm text-[#E2F7EC] mb-1">Grade</label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <option value="A">Grade A (High purity)</option>
              <option value="B">Grade B (Standard)</option>
              <option value="C">Grade C (Low / Mixed)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-[#E2F7EC] mb-1">Weight (kg)</label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              required
              value={estimatedWeightKg}
              onChange={(e) => setEstimatedWeightKg(e.target.value)}
              className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm text-[#E2F7EC] mb-1">Pickup city</label>
          <input
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        <div>
          <label className="block text-sm text-[#E2F7EC] mb-1">AI grading notes</label>
          <textarea
            rows={3}
            value={aiSummary}
            onChange={(e) => setAiSummary(e.target.value)}
            className="w-full rounded-xl bg-emerald-950 border border-emerald-700 px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-600 text-[#E2F7EC] hover:bg-emerald-800/70 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-400 text-emerald-950 font-bold hover:bg-emerald-300 disabled:opacity-50 transition"
          >
            {saving ? 'Saving to Firestore…' : 'Save Listing & Find Buyers'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </section>
  );
}