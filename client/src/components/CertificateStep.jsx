import { QRCodeSVG } from 'qrcode.react';
import { Award, Printer, RefreshCw } from 'lucide-react';

export default function CertificateStep({ cert, saving = false, onRestart }) {
  if (!cert) return null;
  const demoVerification = cert.demoVerification === true || cert.simulation === true;

  const issuedAt = cert.issuedAt?.seconds
    ? new Date(cert.issuedAt.seconds * 1000)
    : cert.issuedAt
    ? new Date(cert.issuedAt)
    : new Date();
  const issuedDate =
    cert.issuedDateDisplay ||
    issuedAt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  const weightKg = cert.weightKg ?? cert.estimatedWeightKg;
  const totalAmount = Number(cert.totalAmount ?? cert.estimatedValueInr ?? 0);
  const buyer = cert.buyer || cert.buyerName || 'Buyer identity unavailable';
  const seller = cert.seller || cert.generatorName || 'Verified Seller';
  const co2Saved =
    cert.co2SavedKg === undefined || cert.co2SavedKg === null
      ? 'Not calculated'
      : `${Number(cert.co2SavedKg).toLocaleString('en-IN')} kg CO₂e`;

  const details = [
    { label: 'Batch', value: cert.title || 'Certified Recycled Material' },
    { label: 'Generator / Seller', value: seller },
    {
      label: 'Buyer',
      value: cert.buyerCity ? `${buyer} · ${cert.buyerCity}` : buyer,
    },
    { label: 'Material & Grade', value: `${cert.material} · Grade ${cert.grade}` },
    { label: demoVerification ? 'Showcase checked weight' : 'Verified Weight', value: `${weightKg} kg` },
    {
      label: cert.buyerDecision === 'declined' ? 'Quoted Value' : 'Deal Value',
      value: `₹${totalAmount.toLocaleString('en-IN')}`,
    },
    {
      label: demoVerification ? 'Showcase inspector' : 'Field Inspector',
      value: [
        cert.inspectorName || 'Not recorded',
        cert.inspectorArea,
        cert.inspectorCity,
        cert.inspectorDistanceKm == null ? null : `Approx. ${cert.inspectorDistanceKm} km from pickup`,
      ].filter(Boolean).join(' · '),
    },
    { label: 'Pickup Location', value: cert.location || 'Not specified' },
    { label: 'CO₂ Impact', value: co2Saved },
  ];

  if (Number(cert.tokensAwarded) > 0) {
    details.push({ label: 'Tokens Credited', value: `+${cert.tokensAwarded} Tokens` });
  }
  if (cert.notes) {
    details.push({ label: 'Audit Notes', value: cert.notes });
  }

  const qrPayload = JSON.stringify({
    platform: 'CircuLoop',
    team: 'LoopX',
    certificateId: cert.certificateId || cert.certCode,
    title: cert.title,
    material: cert.material,
    grade: cert.grade,
    weightKg,
    seller,
    buyer,
    inspector: cert.inspectorName,
    inspectorId: cert.inspectorId,
    showcaseVerification: demoVerification,
    buyerDecision: cert.buyerDecision || null,
    location: cert.location,
    co2SavedKg: cert.co2SavedKg ?? 'Not calculated',
    totalAmount,
    issuedDate,
  });

  return (
    <section className="certificate-step space-y-6">
      {demoVerification && (
        <div className="rounded-xl border border-amber-400/50 bg-amber-950/40 p-4 text-sm text-amber-100 print:bg-amber-100 print:text-amber-900">
          Automated showcase verification; no physical site visit occurred.
        </div>
      )}
      <div className="certificate-panel rounded-3xl border-2 border-emerald-400/70 p-6 sm:p-10 shadow-2xl space-y-6 print:bg-white print:border-emerald-800 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-emerald-600/60 pb-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#B7E4CC] print:text-emerald-800">
              <Award className="w-4 h-4" />
              {demoVerification ? 'Automated Showcase Inspection Certificate' : 'Verified Impact Certificate'}
            </div>
            <h2 className="text-3xl font-extrabold text-white print:text-emerald-950">
              CircuLoop
            </h2>
            <p className="text-sm text-[#E2F7EC] print:text-emerald-800">
              {cert.title || 'Issued by Team LoopX · Transparent Circular Exchange'}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-[#B7E4CC] print:text-emerald-700">Certificate ID</p>
            <p className="font-mono text-lg font-bold text-white print:text-emerald-950">
              {cert.certificateId || cert.certCode}
            </p>
            <p className="text-xs text-[#E2F7EC] print:text-emerald-700">{issuedDate}</p>
          </div>
        </div>

        <div className="grid md:grid-cols-[1fr_auto] gap-6 items-center">
          <div className="grid sm:grid-cols-2 gap-4">
            {details.map(({ label, value }) => (
              <div className="certificate-detail" key={label}>
                <p className="text-xs text-[#B7E4CC] print:text-emerald-700">{label}</p>
                <p className="font-semibold text-white print:text-emerald-950">{value}</p>
              </div>
            ))}
          </div>

          <div className="certificate-qr-panel bg-white rounded-2xl p-3 flex flex-col items-center gap-1.5 w-fit mx-auto shadow">
            <QRCodeSVG value={qrPayload} size={136} level="M" />
            <span className="text-[10px] font-mono text-emerald-950">
              {cert.certificateId || cert.certCode}
            </span>
          </div>
        </div>
      </div>

      {saving && (
        <p role="status" className="no-print text-sm text-emerald-300">
          Saving certificate to your account…
        </p>
      )}

      <div className="no-print flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="app-primary-button inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold transition"
        >
          <Printer className="w-4 h-4" />
          Print / Save PDF
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-emerald-600 text-[#E2F7EC] font-semibold hover:bg-emerald-800/70 transition"
        >
          <RefreshCw className="w-4 h-4" />
          Scan Another Lot
        </button>
      </div>
    </section>
  );
}