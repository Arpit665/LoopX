import { AlertCircle, CheckCircle2, FileCheck2, Server } from 'lucide-react';

const DECK_CHECKS = [
  'Replace "EcoLoop-Chain" with CircuLoop and "Team Kira\'s Logic" with LoopX.',
  'Update Architecture slide: remove paid Cloud Functions, show Node.js / Express + Gemini.',
  'Slide 5 subtitle: change "From Wate to value" to "From Waste to Value" and confirm "Transparent Flow" vs "Transport Flow".',
  'Slides 4 & 5 readability: use #FFFFFF headings, #E2F7EC body copy, and #B7E4CC labels on dark green.',
  'Keep AI Pricing & ESG Dashboard and Blockchain Traceability labelled as Future Scope.',
];

export default function DeckGuideTab() {
  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-emerald-700/70 bg-emerald-900/45 p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-white font-bold text-xl">
          <Server className="w-5 h-5 text-emerald-300" />
          Updated Architecture (No Cloud Functions)
        </div>
        <pre className="rounded-xl bg-emerald-950 border border-emerald-700/70 p-4 text-xs sm:text-sm text-[#E2F7EC] overflow-x-auto leading-relaxed">
{`[React + Vite + Tailwind Frontend]
   ├── Auth & Data ──► [Firebase Auth + Cloud Firestore]
   │                     (users, listings, buyers, certificates, tokens)
   └── AI Grading  ──► [Node.js / Express Server] ──► [Gemini API]
                         (POST /api/grade-material — key stays server-side)`}
        </pre>
      </div>

      <div className="rounded-2xl border border-amber-400/50 bg-amber-950/35 p-5 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
        <div className="space-y-1 text-sm">
          <p className="font-bold text-white">Open decision before pitching</p>
          <p className="text-[#E2F7EC]">
            Slides 4, 6, and 9 mix <strong className="text-white">IGMS</strong> and{' '}
            <strong className="text-white">IMGS</strong>. Confirm the exact spelling once and update all three slides.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-emerald-700/70 bg-emerald-900/45 p-6 space-y-4">
        <div className="flex items-center gap-2 text-white font-bold text-lg">
          <FileCheck2 className="w-5 h-5 text-emerald-300" />
          Deck Alignment Checklist
        </div>
        <ul className="space-y-2.5 text-sm text-[#E2F7EC]">
          {DECK_CHECKS.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}