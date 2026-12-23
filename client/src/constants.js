export const MATERIALS = [
  'Plastic',
  'Metal',
  'Paper',
  'E-Waste',
  'Textile',
  'Glass',
  'Organic',
  'Other',
];

export const GRADE_RANK = { A: 3, B: 2, C: 1 };

export const STEPS = [
  { id: 1, label: 'Sign up' },
  { id: 2, label: 'Scan' },
  { id: 3, label: 'List' },
  { id: 4, label: 'Match' },
  { id: 5, label: 'Certificate' },
];

// Demo-only fallback presets so you can rehearse Steps 3–5 even without a photo
export const SCAN_PRESETS = [
  {
    label: 'HDPE Plastic Drums (Grade A)',
    material: 'Plastic',
    grade: 'A',
    confidence: 94,
    estimatedWeightKg: 45,
    notes: 'Sample preset: Clean, colour-sorted HDPE drums with minimal residue—ready for pelletising.',
  },
  {
    label: 'Mixed PCB Scrap (Grade B)',
    material: 'E-Waste',
    grade: 'B',
    confidence: 88,
    estimatedWeightKg: 18,
    notes: 'Sample preset: Assorted circuit boards with light dust; metal recovery grade intact.',
  },
  {
    label: 'Corrugated Cartons (Grade A)',
    material: 'Paper',
    grade: 'A',
    confidence: 92,
    estimatedWeightKg: 60,
    notes: 'Sample preset: Dry baled cardboard cartons free from oil stains or plastic film.',
  },
];