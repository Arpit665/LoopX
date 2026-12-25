import { useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react';
import { MATERIALS } from '../constants';
import { apiRequest } from '../api';
import { compressListingImage } from '../listingImage';

export default function ListStep({ scanResult, onBack, onCreated }) {
  const [title, setTitle] = useState(
    `Grade ${scanResult?.grade || 'B'} ${scanResult?.material || 'Plastic'} Lot`
  );
  const [material, setMaterial] = useState(scanResult?.material || 'Plastic');
  const [grade, setGrade] = useState(scanResult?.grade || 'B');
  const [estimatedWeightKg, setEstimatedWeightKg] = useState(
    scanResult?.estimatedWeightKg || 20
  );
  const [pricePerKg, setPricePerKg] = useState('');
  const [city, setCity] = useState('Ghaziabad');
  const [aiSummary, setAiSummary] = useState(scanResult?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const imageDataUrl = scanResult?.imageFile
        ? await compressListingImage(scanResult.imageFile)
        : '';
      const payload = {
        title: title.trim() || `${material} Lot`,
        material,
        grade,
        weightKg: Number(estimatedWeightKg),
        pricePerKg: Number(pricePerKg),
        location: city.trim(),
        notes: aiSummary.trim(),
        aiEstimate: Boolean(scanResult),
        imageDataUrl,
      };
      const { listing } = await apiRequest('/api/listings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onCreated(listing);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="list-step app-panel rounded-2xl border p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-white">3. Confirm & Save Listing</h2>
        <p className="text-sm text-[#E2F7EC]">
          Review the scan estimate, enter your asking price, then publish the lot to the shared marketplace.
        </p>
      </div>

      {scanResult?.imagePreview && (
        <img
          src={scanResult.imagePreview}
          alt="Uploaded material lot"
          className="max-h-64 rounded-xl object-contain"
        />
      )}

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
            className="app-field w-full px-3.5 py-2.5 focus:outline-none"
          />
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm text-[#E2F7EC] mb-1">Material</label>
            <select
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              className="app-field w-full px-3.5 py-2.5 focus:outline-none"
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
              className="app-field w-full px-3.5 py-2.5 focus:outline-none"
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
              className="app-field w-full px-3.5 py-2.5 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm text-[#E2F7EC] mb-1">Asking price (₹/kg)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={pricePerKg}
              onChange={(e) => setPricePerKg(e.target.value)}
              className="app-field w-full px-3.5 py-2.5 focus:outline-none"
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
            className="app-primary-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold disabled:opacity-50 transition"
          >
            {saving ? 'Publishing listing…' : 'Publish Listing'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </section>
  );
}