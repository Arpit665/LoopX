import { doc, setDoc } from 'firebase/firestore';

export const DEMO_BUYERS = [
  {
    id: 'buyer-greenplast',
    companyName: 'GreenPlast Recyclers Pvt. Ltd.',
    city: 'Ghaziabad',
    acceptedMaterials: ['Plastic', 'Other'],
    minGrade: 'C',
    pricePerKg: 28,
    turnaround: '48 hrs pickup',
  },
  {
    id: 'buyer-yamuna-polymers',
    companyName: 'Yamuna Polymers & Pellets',
    city: 'Noida',
    acceptedMaterials: ['Plastic'],
    minGrade: 'B',
    pricePerKg: 36,
    turnaround: '24 hrs pickup',
  },
  {
    id: 'buyer-ncr-metals',
    companyName: 'NCR Alloy & Scrap Corp',
    city: 'Faridabad',
    acceptedMaterials: ['Metal', 'E-Waste'],
    minGrade: 'B',
    pricePerKg: 68,
    turnaround: '24 hrs pickup',
  },
  {
    id: 'buyer-voltcycle',
    companyName: 'VoltCycle E-Waste Solutions',
    city: 'Gurugram',
    acceptedMaterials: ['E-Waste', 'Metal'],
    minGrade: 'C',
    pricePerKg: 115,
    turnaround: '48 hrs pickup',
  },
  {
    id: 'buyer-kraftloop',
    companyName: 'KraftLoop Paper Mills',
    city: 'New Delhi',
    acceptedMaterials: ['Paper', 'Textile'],
    minGrade: 'C',
    pricePerKg: 16,
    turnaround: '48 hrs pickup',
  },
  {
    id: 'buyer-loomrevive',
    companyName: 'LoomRevive Fibre Works',
    city: 'Greater Noida',
    acceptedMaterials: ['Textile', 'Paper'],
    minGrade: 'B',
    pricePerKg: 24,
    turnaround: '72 hrs pickup',
  },
  {
    id: 'buyer-clearcullet',
    companyName: 'ClearCullet Glass Industries',
    city: 'Ghaziabad',
    acceptedMaterials: ['Glass'],
    minGrade: 'C',
    pricePerKg: 12,
    turnaround: '48 hrs pickup',
  },
  {
    id: 'buyer-bioterra',
    companyName: 'BioTerra Compost & Biogas',
    city: 'Noida',
    acceptedMaterials: ['Organic', 'Other'],
    minGrade: 'C',
    pricePerKg: 8,
    turnaround: '24 hrs pickup',
  },
];

export async function seedDemoBuyers(db) {
  await Promise.all(
    DEMO_BUYERS.map(({ id, ...buyer }) => setDoc(doc(db, 'buyers', id), buyer))
  );
}