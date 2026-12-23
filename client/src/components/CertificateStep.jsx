import { QRCodeSVG } from 'qrcode.react';
import { Award, Coins, Printer, RefreshCw } from 'lucide-react';

export default function CertificateStep({ cert, onRestart }) {
  if (!cert) return null;

  const issuedDate =
    cert.issuedDateDisplay ||
    (cert.issuedAt?.seconds
      ? new Date(cert.issuedAt.seconds * 1000).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }));

  const qrPayload = JSON.stringify({
    platform: 'CircuLoop',
    team: 'LoopX',
    certCode: cert.certCode,
    material: cert.material,
    grade: cert.grade,
    weightKg: cert.estimatedWeightKg,
    buyer: cert.buyerName,
    valueInr: cert.estimatedValueInr,
    tokens: cert.tokensAwarded,
    issuedDate,
  });

  return (
    <section className="space-y-6">
      <div className="rounded-3xl border-2 border-emerald-400/70 bg-gradient-to-br from-emerald-900 via-teal-900 to-emerald-950 p-6 sm:p-10 shadow-2xl space-y-6 print:bg-white print:border-emerald-800 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-emerald-600/60 pb-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#B7E4CC] print:text-emerald-800">
              <Award className="w-4 h-4" />
              Verified Impact Certificate
            </div>
            <h2 className="text-3xl font-extrabold text-white print:text-emerald-950">
              CircuLoop
            </h2>
            <p className="text-sm text-[#E2F7EC] print:text-emerald-800">
              Issued by Team LoopX · Transparent Circular Exchange
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-[#B7E4CC] print:text-emerald-700">Certificate ID</p>
            <p className="font-mono text-lg font-bold text-white print:text-emerald-950">
              {cert.certCode}
            </p>
            <p className="text-xs text-[#E2F7EC] print:text-emerald-700">{issuedDate}</p>
          </div>
        </div>

        <div className="grid md:grid-cols-[1fr_auto] gap-6 items-center">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-[#B7E4CC] print:text-emerald-700">Generator</p>
              <p className="font-semibold text-white print:text-emerald-950">
                {cert.generatorName}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#B7E4CC] print:text-emerald-700">Matched Buyer</p>
              <p className="font-semibold text-white print:text-emerald-950">
                {cert.buyerName} ({cert.buyerCity})
              </p>
            </div>
            <div>
              <p className="text-xs text-[#B7E4CC] print:text-emerald-700">Material & Grade</p>
              <p className="font-semibold text-white print:text-emerald-950">
                {cert.material} · Grade {cert.grade}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#B7E4CC] print:text-emerald-700">Diverted Weight</p>
              <p className="font-semibold text-white print:text-emerald-950">
                {cert.estimatedWeightKg} kg
              </p>
            </div>
            <div>
              <p className="text-xs text-[#B7E4CC] print:text-emerald-700">Estimated Deal Value</p>
              <p className="font-bold text-lg text-white print:text-emerald-950">
                ₹{Number(cert.estimatedValueInr || 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#B7E4CC] print:text-emerald-700">Tokens Credited</p>
              <p className="inline-flex items-center gap-1.5 font-bold text-lg text-amber-200 print:text-emerald-900">
                <Coins className="w-4 h-4 text-amber-300" />+{cert.tokensAwarded} Tokens
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-3 flex flex-col items-center gap-1.5 w-fit mx-auto shadow">
            <QRCodeSVG value={qrPayload} size={136} level="M" />
            <span className="text-[10px] font-mono text-emerald-950">{cert.certCode}</span>
          </div>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-400 text-emerald-950 font-bold hover:bg-emerald-300 transition"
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