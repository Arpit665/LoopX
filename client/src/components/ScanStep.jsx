import { useState } from 'react';
import { AlertCircle, ArrowRight, Camera, Upload, Zap } from 'lucide-react';
import { SCAN_PRESETS } from '../constants';
import { apiRequest } from '../api';

export default function ScanStep({ onScanned }) {
  const [preview, setPreview] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setResult(null);
    setSelectedFile(file);
    setMimeType(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleScan = async () => {
    if (!preview) return;
    setLoading(true);
    setError('');

    try {
      const data = await apiRequest('/api/grade-material', {
        method: 'POST',
        body: JSON.stringify({ imageBase64: preview, mimeType }),
      });
      setResult(data);
    } catch (err) {
      setError(
        err.message ||
          'Could not reach the Node server. Start the API server on port 5001.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePreset = (preset) => {
    setError('');
    setPreview('');
    setSelectedFile(null);
    const { label, ...scanData } = preset;
    setResult(scanData);
  };

  return (
    <section className="scan-step app-panel rounded-2xl border p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-white">2. AI Material Scan</h2>
        <p className="text-sm text-[#E2F7EC]">
          Upload or snap a waste photo. Our Node.js server sends it to Gemini to classify the material and assign a recycling grade.
        </p>
      </div>

      <label className="scan-upload-panel block cursor-pointer rounded-2xl border-2 border-dashed hover:border-emerald-300 transition p-6 text-center">
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFile}
          className="hidden"
        />
        {preview ? (
          <img
            src={preview}
            alt="Waste sample preview"
            className="mx-auto max-h-64 rounded-xl object-contain"
          />
        ) : (
          <div className="space-y-2 py-6">
            <div className="mx-auto w-12 h-12 rounded-full bg-emerald-800 flex items-center justify-center text-[#E2F7EC]">
              <Camera className="w-6 h-6" />
            </div>
            <p className="font-semibold text-white">Click to upload or snap a photo</p>
            <p className="text-xs text-[#B7E4CC]">
              Supports plastic, metal, paper, e-waste, textile, glass, or organic waste
            </p>
          </div>
        )}
      </label>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleScan}
          disabled={!preview || loading}
          className="app-primary-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold disabled:opacity-50 transition"
        >
          <Upload className="w-4 h-4" />
          {loading ? 'Grading with Gemini…' : 'Grade Material with AI'}
        </button>
        {preview && (
          <label           className="cursor-pointer px-4 py-2.5 rounded-xl border border-emerald-600 text-[#E2F7EC] text-sm font-medium hover:bg-emerald-800/70 transition">
            Choose another image
            <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
          </label>
        )}
      </div>

      <div className="space-y-2 pt-3 border-t border-emerald-800/60">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B7E4CC]">
          <Zap className="w-3.5 h-3.5 text-amber-300" />
          Quick sample presets (for testing the flow without calling Gemini):
        </p>
        <div className="flex flex-wrap gap-2">
          {SCAN_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handlePreset(preset)}
              className="px-3 py-1.5 rounded-lg border border-emerald-700 bg-emerald-950/70 text-xs text-[#E2F7EC] hover:border-emerald-400 hover:text-white transition"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {result && (
        <div className="scan-result-panel rounded-2xl border border-emerald-400/50 p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="scan-result-metric rounded-xl p-3">
              <p className="text-xs text-[#B7E4CC]">Material</p>
              <p className="text-lg font-bold text-white">{result.material}</p>
            </div>
            <div className="scan-result-metric rounded-xl p-3">
              <p className="text-xs text-[#B7E4CC]">Grade</p>
              <p className="text-lg font-bold text-emerald-300">Grade {result.grade}</p>
            </div>
            <div className="scan-result-metric rounded-xl p-3">
              <p className="text-xs text-[#B7E4CC]">Confidence</p>
              <p className="text-lg font-bold text-white">{result.confidence}%</p>
            </div>
            <div className="scan-result-metric rounded-xl p-3">
              <p className="text-xs text-[#B7E4CC]">Est. Weight</p>
              <p className="text-lg font-bold text-white">{result.estimatedWeightKg} kg</p>
            </div>
          </div>

          <p className="text-sm text-[#E2F7EC]">{result.notes}</p>
          <p className="text-xs text-amber-200">
            {result.estimateWarning ||
              'Image-based weight and grade are estimates only. Confirm them with a physical inspection.'}
          </p>

          <button
            type="button"
            onClick={() =>
              onScanned({ ...result, imageFile: selectedFile, imagePreview: preview })
            }
            className="app-primary-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition"
          >
            Continue to Listing
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
}