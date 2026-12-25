import { Award } from 'lucide-react';

export default function HistoryView({ certificates, loading, onBack, onSelectCert }) {
  return (
    <section className="history-view space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-emerald-300" />
          Issued Impact Certificates
        </h2>
        <button
          type="button"
          onClick={onBack}
          className="app-primary-button px-3.5 py-1.5 rounded-lg font-semibold text-sm transition"
        >
          Back to Seller Flow
        </button>
      </div>

      {loading ? (
        <p className="text-[#E2F7EC]">Loading certificate records…</p>
      ) : certificates.length === 0 ? (
        <div className="app-panel rounded-2xl border p-8 text-center text-[#E2F7EC]">
          No certificates issued yet. Complete a scan-to-match flow to issue your first one.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {certificates.map((cert) => (
            <button
              key={cert.id}
              type="button"
              onClick={() => onSelectCert(cert)}
              className="history-card text-left rounded-2xl border p-5 transition space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#B7E4CC]">{cert.certCode}</span>
                {(cert.demoVerification === true || cert.simulation === true) && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-200">
                    Showcase verification
                  </span>
                )}
                {Number(cert.tokensAwarded) > 0 && (
                  <span className="text-xs font-semibold text-amber-200">
                    +{cert.tokensAwarded} Tokens
                  </span>
                )}
              </div>
              <p className="text-lg font-bold text-white">
                {cert.material} · Grade {cert.grade}
              </p>
              <p className="text-sm text-[#E2F7EC]">
                {cert.weightKg ?? cert.estimatedWeightKg} kg matched with {cert.buyerName}
              </p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}