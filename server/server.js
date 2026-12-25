import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { randomInt, randomUUID } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const PORT = Number(process.env.PORT) || 5001;
const CLIENT_DIST_PATH = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'dist');
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_LISTING_IMAGE_BYTES = 600 * 1024;
const MAX_LISTING_IMAGE_DATA_URL_LENGTH = 850 * 1024;
const ALLOWED_MATERIALS = [
  'Plastic',
  'Metal',
  'Paper',
  'E-Waste',
  'Textile',
  'Glass',
  'Organic',
  'Other',
];
const ALLOWED_GRADES = ['A', 'B', 'C'];
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SHOWCASE_SELLER_UID = 'circuloop-showcase-seller';
const SHOWCASE_LISTINGS = [
  {
    id: 'LX-101',
    title: 'HDPE Industrial Regrind Flakes (Washed)',
    material: 'Plastic',
    grade: 'A',
    pricePerKg: 68,
    weightKg: 450,
    location: 'Noida Sector 63, UP',
    sellerName: 'Shree Polymer Works',
    rating: 4.8,
    notes: 'Clean, sorted blue & white HDPE flakes ready for extrusion.',
    image: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'LX-102',
    title: 'Clean Aluminium Extrusion Scrap (6063)',
    material: 'Metal',
    grade: 'A',
    pricePerKg: 185,
    weightKg: 300,
    location: 'Ghaziabad Industrial Area, UP',
    sellerName: 'Bharat Alloys Pvt Ltd',
    rating: 4.9,
    notes: 'Low impurity, un-anodized bright aluminium offcuts.',
    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'LX-103',
    title: 'Baled Corrugated Cardboard (OCC)',
    material: 'Paper',
    grade: 'B',
    pricePerKg: 14,
    weightKg: 1200,
    location: 'Okhla Phase II, New Delhi',
    sellerName: 'Metro Packaging Hub',
    rating: 4.5,
    notes: 'Compressed bales with minimal tape/moisture contamination.',
    image: 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'LX-104',
    title: 'Mixed PCB & Server Circuit Boards',
    material: 'E-Waste',
    grade: 'A',
    pricePerKg: 420,
    weightKg: 85,
    location: 'Gurugram Udyog Vihar, HR',
    sellerName: 'TechCycle Recyclers',
    rating: 4.7,
    notes: 'High-yield gold-finger server motherboards, dismantled.',
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'LX-105',
    title: 'Cotton Denim Cutting Waste (Mill Offcuts)',
    material: 'Textile',
    grade: 'B',
    pricePerKg: 32,
    weightKg: 600,
    location: 'Faridabad Sector 24, HR',
    sellerName: 'Kaveri Textile Mills',
    rating: 4.4,
    notes: '95% cotton denim clips, ideal for shoddy yarn or insulation.',
    image: 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'LX-106',
    title: 'Crushed Clear Flint Glass Cullet',
    material: 'Glass',
    grade: 'C',
    pricePerKg: 9,
    weightKg: 900,
    location: 'Sahibabad, Ghaziabad',
    sellerName: 'Hind Glass Depot',
    rating: 4.2,
    notes: 'Mixed clear glass cullet; requires magnetic sorting before smelting.',
    image: 'https://images.unsplash.com/photo-1595278069441-2cf29f8005a4?auto=format&fit=crop&w=600&q=80',
  },
];
const DEMO_PROGRESS_STEPS = [
  { status: 'order_placed', action: 'order_placed' },
  { status: 'inspector_assigned', action: 'inspector_assigned' },
  { status: 'on_the_way', action: 'inspector_on_the_way' },
  { status: 'inspecting', action: 'inspection_started' },
  { status: 'verified', action: 'inspection_verified' },
  { status: 'completed', action: 'order_completed' },
];
const DEMO_INSPECTORS = [
  { id: 'DEMO-001', name: 'Asha Verma', city: 'Noida', area: 'Sector 63', latitude: 28.627, longitude: 77.379 },
  { id: 'DEMO-002', name: 'Kabir Singh', city: 'New Delhi', area: 'Okhla Phase II', latitude: 28.535, longitude: 77.275 },
  { id: 'DEMO-003', name: 'Meera Joshi', city: 'Gurugram', area: 'Udyog Vihar', latitude: 28.508, longitude: 77.087 },
  { id: 'DEMO-004', name: 'Rohan Malik', city: 'Ghaziabad', area: 'Sahibabad', latitude: 28.674, longitude: 77.365 },
  { id: 'DEMO-005', name: 'Isha Khan', city: 'Faridabad', area: 'Sector 24', latitude: 28.390, longitude: 77.315 },
  { id: 'DEMO-006', name: 'Neel Shah', city: 'Jaipur', area: 'Sitapura', latitude: 26.791, longitude: 75.858 },
  { id: 'DEMO-007', name: 'Tara Rao', city: 'Mumbai', area: 'Andheri East', latitude: 19.117, longitude: 72.863 },
  { id: 'DEMO-008', name: 'Arjun Nair', city: 'Bengaluru', area: 'Peenya', latitude: 13.032, longitude: 77.519 },
  { id: 'DEMO-009', name: 'Diya Patel', city: 'Ahmedabad', area: 'Odhav', latitude: 22.999, longitude: 72.668 },
  { id: 'DEMO-010', name: 'Rehan Das', city: 'Kolkata', area: 'Howrah', latitude: 22.595, longitude: 88.263 },
  { id: 'DEMO-011', name: 'Nisha Kulkarni', city: 'Pune', area: 'Pimpri-Chinchwad', latitude: 18.629, longitude: 73.799 },
  { id: 'DEMO-012', name: 'Dev Menon', city: 'Hyderabad', area: 'Kukatpally', latitude: 17.484, longitude: 78.413 },
].map((inspector) => ({ ...inspector, available: true }));
const PICKUP_COORDINATES = [
  { aliases: ['noida'], latitude: 28.5355, longitude: 77.391 },
  { aliases: ['ghaziabad', 'sahibabad'], latitude: 28.6692, longitude: 77.4538 },
  { aliases: ['gurugram', 'gurgaon'], latitude: 28.4595, longitude: 77.0266 },
  { aliases: ['faridabad'], latitude: 28.4089, longitude: 77.3178 },
  { aliases: ['delhi', 'new delhi', 'okhla'], latitude: 28.6139, longitude: 77.209 },
  { aliases: ['jaipur'], latitude: 26.9124, longitude: 75.7873 },
  { aliases: ['lucknow'], latitude: 26.8467, longitude: 80.9462 },
  { aliases: ['mumbai', 'bombay'], latitude: 19.076, longitude: 72.8777 },
  { aliases: ['pune'], latitude: 18.5204, longitude: 73.8567 },
  { aliases: ['ahmedabad'], latitude: 23.0225, longitude: 72.5714 },
  { aliases: ['surat'], latitude: 21.1702, longitude: 72.8311 },
  { aliases: ['vadodara', 'baroda'], latitude: 22.3072, longitude: 73.1812 },
  { aliases: ['rajkot'], latitude: 22.3039, longitude: 70.8022 },
  { aliases: ['bengaluru', 'bangalore'], latitude: 12.9716, longitude: 77.5946 },
  { aliases: ['hyderabad'], latitude: 17.385, longitude: 78.4867 },
  { aliases: ['chennai', 'madras'], latitude: 13.0827, longitude: 80.2707 },
  { aliases: ['coimbatore'], latitude: 11.0168, longitude: 76.9558 },
  { aliases: ['kochi', 'cochin'], latitude: 9.9312, longitude: 76.2673 },
  { aliases: ['visakhapatnam', 'vizag'], latitude: 17.6868, longitude: 83.2185 },
  { aliases: ['vijayawada'], latitude: 16.5062, longitude: 80.648 },
  { aliases: ['kolkata', 'calcutta', 'howrah'], latitude: 22.5726, longitude: 88.3639 },
  { aliases: ['bhopal'], latitude: 23.2599, longitude: 77.4126 },
  { aliases: ['indore'], latitude: 22.7196, longitude: 75.8577 },
  { aliases: ['nagpur'], latitude: 21.1458, longitude: 79.0882 },
  { aliases: ['kanpur'], latitude: 26.4499, longitude: 80.3319 },
  { aliases: ['varanasi'], latitude: 25.3176, longitude: 82.9739 },
  { aliases: ['agra'], latitude: 27.1767, longitude: 78.0081 },
  { aliases: ['meerut'], latitude: 28.9845, longitude: 77.7064 },
  { aliases: ['ludhiana'], latitude: 30.901, longitude: 75.8573 },
  { aliases: ['chandigarh'], latitude: 30.7333, longitude: 76.7794 },
  { aliases: ['patna'], latitude: 25.5941, longitude: 85.1376 },
  { aliases: ['bhubaneswar'], latitude: 20.2961, longitude: 85.8245 },
  { aliases: ['guwahati'], latitude: 26.1445, longitude: 91.7362 },
];
const DEMO_NEARBY_RADIUS_KM = 75;
const DEMO_STEP_DELAY_MIN_MS = 10_000;
const DEMO_STEP_DELAY_MAX_MS = 20_000;

const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  : null;
const projectId =
  process.env.FIREBASE_PROJECT_ID ||
  process.env.GOOGLE_CLOUD_PROJECT ||
  process.env.GCLOUD_PROJECT ||
  serviceAccount?.project_id;
if (!projectId) {
  throw new Error('Set FIREBASE_PROJECT_ID or GOOGLE_CLOUD_PROJECT in server/.env.');
}
const firebaseApp =
  getApps()[0] ||
  initializeApp({
    credential: serviceAccount ? cert(serviceAccount) : applicationDefault(),
    projectId,
  });
const firebaseAuth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

const app = express();
const allowedOrigins = [
  ...(process.env.ALLOWED_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim()),
  process.env.RENDER_EXTERNAL_HOSTNAME
    ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}`
    : '',
].filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin is not allowed by CORS.'));
    },
  })
);
app.use(express.json({ limit: '7mb', strict: true }));

const rateBuckets = new Map();
function rateLimit({ windowMs, maxRequests, key }) {
  return (req, res, next) => {
    const now = Date.now();
    if (rateBuckets.size > 5000) {
      for (const [storedKey, bucket] of rateBuckets) {
        if (bucket.resetAt <= now) rateBuckets.delete(storedKey);
      }
    }
    const bucketKey = key(req);
    const current = rateBuckets.get(bucketKey);
    if (!current || current.resetAt <= now) {
      rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (current.count >= maxRequests) {
      return res.status(429).json({ error: 'Request limit reached. Try again later.' });
    }
    current.count += 1;
    return next();
  };
}

async function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer ([^\s]+)$/);
  if (!match) {
    return res.status(401).json({ error: 'Sign in is required.' });
  }

  let claims;
  try {
    claims = await firebaseAuth.verifyIdToken(match[1]);
  } catch (error) {
    console.warn('Authentication rejected:', error.code || error.name);
    return res.status(401).json({ error: 'Your session is invalid or expired.' });
  }
  try {
    const userSnapshot = await db.collection('users').doc(claims.uid).get();
    if (!userSnapshot.exists) {
      return res.status(403).json({ error: 'Account profile is not available.' });
    }
    req.user = {
      uid: claims.uid,
      email: claims.email || '',
      name: userSnapshot.get('name') || claims.name || '',
      role: claims.admin === true ? 'admin' : claims.inspector === true
        ? 'inspector'
        : userSnapshot.get('role'),
    };
    return next();
  } catch (error) {
    console.error('Account authorization lookup failed:', error.message);
    return res.status(503).json({ error: 'Account authorization is temporarily unavailable.' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Your account is not permitted to do this.' });
    }
    return next();
  };
}

function cleanText(value, field, maxLength, { required = false } = {}) {
  if (typeof value !== 'string') {
    if (required) throw httpError(400, `${field} is required.`);
    return '';
  }
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (required && !cleaned) throw httpError(400, `${field} is required.`);
  if (cleaned.length > maxLength) throw httpError(400, `${field} is too long.`);
  return cleaned;
}

function positiveNumber(value, field, maxValue) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0 || number > maxValue) {
    throw httpError(400, `${field} must be a positive number no greater than ${maxValue}.`);
  }
  return Math.round(number * 100) / 100;
}

function getImageBuffer(imageBase64, mimeType) {
  if (typeof imageBase64 !== 'string' || !ALLOWED_IMAGE_TYPES.has(mimeType)) {
    throw new Error('Provide a JPEG, PNG, or WebP image.');
  }
  const dataUrlMatch = imageBase64.match(/^data:([^;,]+);base64,(.+)$/s);
  const encoded = dataUrlMatch ? dataUrlMatch[2] : imageBase64;
  if (dataUrlMatch && dataUrlMatch[1].toLowerCase() !== mimeType.toLowerCase()) {
    throw new Error('Image MIME type does not match the uploaded image.');
  }
  if (!encoded || encoded.length > Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 4) {
    throw new Error('Image must be 5 MB or smaller.');
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error('Image data is not valid Base64.');
  }

  const buffer = Buffer.from(encoded, 'base64');
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp =
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';
  const signatureMatches =
    (mimeType === 'image/jpeg' && isJpeg) ||
    (mimeType === 'image/png' && isPng) ||
    (mimeType === 'image/webp' && isWebp);
  if (!signatureMatches) {
    throw new Error('Image contents do not match the declared image type.');
  }
  return buffer;
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function serializeFirestoreValue(value) {
  if (value && typeof value.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (Array.isArray(value)) return value.map(serializeFirestoreValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        serializeFirestoreValue(nestedValue),
      ])
    );
  }
  return value;
}

function handleError(res, error) {
  if (error.status) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error('Request failed:', error.message);
  return res.status(500).json({ error: 'The request could not be completed.' });
}

function normalizeListing(snapshot) {
  const listing = snapshot.data();
  return {
    id: snapshot.id,
    title: listing.title,
    material: listing.material,
    grade: listing.grade,
    pricePerKg: listing.pricePerKg,
    weightKg: listing.availableWeightKg,
    location: listing.location,
    seller: listing.sellerName,
    notes: listing.notes,
    image: listing.image || '',
    status: listing.status,
    rating: Number(listing.rating) || 0,
    showcase: listing.showcase === true,
    aiEstimate: listing.aiEstimate === true,
  };
}

let showcaseListingSeedPromise;
async function ensureShowcaseListings() {
  if (!showcaseListingSeedPromise) {
    const sellerRef = db.collection('users').doc(SHOWCASE_SELLER_UID);
    const listingRefs = SHOWCASE_LISTINGS.map((listing) =>
      db.collection('listings').doc(listing.id)
    );
    showcaseListingSeedPromise = db.runTransaction(async (transaction) => {
      const snapshots = await Promise.all(
        [sellerRef, ...listingRefs].map((ref) => transaction.get(ref))
      );
      if (!snapshots[0].exists) {
        transaction.create(sellerRef, {
          name: 'CircuLoop Showcase Supplier',
          email: 'showcase-seller@circuloop.invalid',
          role: 'generator',
          systemAccount: true,
          tokens: 0,
          tokenVersion: 1,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      SHOWCASE_LISTINGS.forEach((listing, index) => {
        if (snapshots[index + 1].exists) return;
        transaction.create(listingRefs[index], {
          title: listing.title,
          material: listing.material,
          grade: listing.grade,
          pricePerKg: listing.pricePerKg,
          weightKg: listing.weightKg,
          availableWeightKg: listing.weightKg,
          location: listing.location,
          sellerUid: SHOWCASE_SELLER_UID,
          sellerName: listing.sellerName,
          notes: listing.notes,
          image: listing.image,
          rating: listing.rating,
          showcase: true,
          aiEstimate: false,
          status: 'open',
          createdAt: FieldValue.serverTimestamp(),
        });
      });
    }).catch((error) => {
      showcaseListingSeedPromise = null;
      throw error;
    });
  }
  await showcaseListingSeedPromise;
}

function certificateFromOrder(order, certificateId, tokensAwarded) {
  return {
    certificateId,
    certCode: certificateId,
    orderId: order.orderId,
    title: order.item.title,
    material: order.item.material,
    grade: order.verifiedGrade,
    listedGrade: order.item.grade,
    weightKg: order.verifiedWeightKg,
    estimatedWeightKg: order.verifiedWeightKg,
    seller: order.item.seller,
    generatorName: order.item.seller,
    buyer: order.buyerName,
    buyerName: order.buyerName,
    buyerCity: '',
    inspectorName: order.inspector?.name || 'Showcase inspector',
    inspectorId: order.inspector?.id || 'DEMO',
    inspectorArea: order.inspector?.area || '',
    inspectorCity: order.inspector?.city || '',
    inspectorDistanceKm: order.inspectorDistanceKm ?? null,
    location: order.item.location,
    totalAmount: order.totalAmount,
    estimatedValueInr: order.totalAmount,
    notes: order.moistureNote || 'Inspection completed.',
    buyerDecision: order.buyerDecision || null,
    tokensAwarded,
    ownerUids: [order.buyerUid, order.sellerUid],
    userId: order.buyerUid,
    issuedAt: FieldValue.serverTimestamp(),
    status: 'valid',
    revokedAt: null,
  };
}

function getPickupCoordinates(location) {
  const normalizedLocation = String(location || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const match = PICKUP_COORDINATES.find(({ aliases }) =>
    aliases.some((alias) => normalizedLocation.includes(alias))
  );
  return match ? { latitude: match.latitude, longitude: match.longitude } : null;
}

function getDistanceKm(first, second) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(first.latitude)) *
      Math.cos(radians(second.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function getDemoInspectorAssignment(location) {
  const pickupCoordinates = getPickupCoordinates(location);
  const availableInspectors = DEMO_INSPECTORS.filter((inspector) => inspector.available);
  const rankedInspectors = availableInspectors
    .map((inspector) => ({
      inspector,
      distanceKm: pickupCoordinates ? getDistanceKm(pickupCoordinates, inspector) : null,
    }))
    .sort((first, second) => {
      if (first.distanceKm === null) return second.distanceKm === null ? 0 : -1;
      if (second.distanceKm === null) return 1;
      return first.distanceKm - second.distanceKm;
    });
  const nearest = rankedInspectors[0];
  if (!nearest) throw new Error('No showcase inspectors are currently available.');
  return {
    inspector: {
      id: nearest.inspector.id,
      name: nearest.inspector.name,
      city: nearest.inspector.city,
      area: nearest.inspector.area,
      latitude: nearest.inspector.latitude,
      longitude: nearest.inspector.longitude,
    },
    distanceKm: nearest.distanceKm === null ? null : Math.round(nearest.distanceKm * 10) / 10,
    nearby: nearest.distanceKm !== null && nearest.distanceKm <= DEMO_NEARBY_RADIUS_KM,
    locationKnown: pickupCoordinates !== null,
  };
}

function nextDemoProgressAt() {
  return Timestamp.fromMillis(
    Date.now() + randomInt(DEMO_STEP_DELAY_MIN_MS, DEMO_STEP_DELAY_MAX_MS + 1)
  );
}

async function issueOrderCertificate(transaction, orderRef, order) {
  const certificateId = order.certificateId || `CERT-${randomUUID()}`;
  const certificateRef = db.collection('certificates').doc(certificateId);
  const sellerRef = db.collection('users').doc(order.sellerUid);
  const rewardRef = db.collection('tokenLedger').doc(orderRef.id);
  const [certificateSnapshot, sellerSnapshot, rewardSnapshot] = await Promise.all([
    transaction.get(certificateRef),
    transaction.get(sellerRef),
    transaction.get(rewardRef),
  ]);
  if (certificateSnapshot.exists && rewardSnapshot.exists) return certificateId;
  if (!sellerSnapshot.exists || certificateSnapshot.exists || rewardSnapshot.exists) {
    throw httpError(409, 'Verified transaction reward state is inconsistent.');
  }

  const gradeBonus = order.verifiedGrade === 'A' ? 15 : order.verifiedGrade === 'B' ? 10 : 5;
  const tokensAwarded = Math.max(
    10,
    Math.round(Number(order.verifiedWeightKg) * 2 + gradeBonus)
  );
  const demoVerification =
    order.demoVerification === true ||
    order.inspectionSimulation === true ||
    ['demo_inspector', 'database_simulated'].includes(order.inspectionMode);
  const certificate = certificateFromOrder(order, certificateId, tokensAwarded);
  if (demoVerification) {
    certificate.demoVerification = true;
    certificate.status = 'demo_verification';
  }
  transaction.create(certificateRef, certificate);
  transaction.create(rewardRef, {
    orderId: order.orderId,
    userId: order.sellerUid,
    amount: tokensAwarded,
    reason: 'verified_transaction',
    ...(demoVerification ? { demoVerification: true } : {}),
    createdAt: FieldValue.serverTimestamp(),
  });
  transaction.update(sellerRef, {
    tokens: FieldValue.increment(tokensAwarded),
    tokenVersion: 1,
  });
  return certificateId;
}

function createDeclinedInspectionCertificate(transaction, order) {
  const certificateId = `CERT-${randomUUID()}`;
  const certificate = certificateFromOrder(
    { ...order, buyerDecision: 'declined' },
    certificateId,
    0
  );
  certificate.demoVerification = true;
  certificate.status = 'demo_verification';
  transaction.create(db.collection('certificates').doc(certificateId), certificate);
  return certificateId;
}

function validateListingImageDataUrl(value) {
  if (value === undefined || value === null || value === '') return '';
  if (
    typeof value !== 'string' ||
    value.length > MAX_LISTING_IMAGE_DATA_URL_LENGTH
  ) {
    throw httpError(400, 'Listing image is too large to save.');
  }

  const match = value.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) {
    throw httpError(400, 'Listing image must be a compressed JPEG image.');
  }
  const imageBytes = Buffer.from(match[1], 'base64');
  if (
    imageBytes.length === 0 ||
    imageBytes.length > MAX_LISTING_IMAGE_BYTES ||
    imageBytes.toString('base64') !== match[1]
  ) {
    throw httpError(400, 'Listing image must be no larger than 600 KB.');
  }
  return value;
}

async function migrateLegacyDemoOrder(orderRef) {
  return db.runTransaction(async (transaction) => {
    const orderSnapshot = await transaction.get(orderRef);
    if (
      !orderSnapshot.exists ||
      orderSnapshot.get('status') !== 'awaiting_inspector' ||
      orderSnapshot.get('inspectionMode') !== 'database_simulated'
    ) {
      return null;
    }

    const order = orderSnapshot.data();
    if (!ALLOWED_GRADES.includes(order.item?.grade)) {
      throw httpError(409, 'The pending showcase order has no valid listed grade.');
    }
    const assignment = getDemoInspectorAssignment(order.item.location);
    const placedAt = order.stageTimestamps?.[0] || order.createdAt || FieldValue.serverTimestamp();
    const initialStage = assignment.nearby ? 1 : 0;
    const nextProgressAt = nextDemoProgressAt();
    const stageTimestamps = { 0: placedAt };
    if (initialStage === 1) stageTimestamps[1] = placedAt;
    transaction.update(orderRef, {
      stage: initialStage,
      status: DEMO_PROGRESS_STEPS[initialStage].status,
      inspectionMode: 'demo_inspector',
      demoVerification: true,
      inspectionSimulation: true,
      inspector: assignment.inspector,
      inspectorDistanceKm: assignment.distanceKm,
      inspectorLocationKnown: assignment.locationKnown,
      inspectorAssignmentStatus: assignment.nearby ? 'assigned' : 'assigning',
      estimatedWeightKg: positiveNumber(order.quantityKg, 'Estimated weight', 1_000_000),
      estimatedGrade: order.item.grade,
      nextProgressAt,
      stageTimestamps,
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (initialStage === 1) {
      transaction.create(orderRef.collection('inspectionEvents').doc(), {
        actorUid: 'system',
        action: 'inspector_assigned',
        inspectorId: assignment.inspector.id,
        demoVerification: true,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    return { nextProgressAt };
  });
}

async function advanceDemoOrder(orderRef) {
  return db.runTransaction(async (transaction) => {
    const orderSnapshot = await transaction.get(orderRef);
    if (!orderSnapshot.exists) return null;
    const order = orderSnapshot.data();
    if (
      order.inspectionMode !== 'demo_inspector' ||
      order.stage >= 5 ||
      (order.buyerDecisionRequired === true && order.stage >= 4)
    ) {
      return null;
    }

    const dueAt = order.nextProgressAt?.toMillis?.() || 0;
    if (dueAt > Date.now()) {
      return { nextProgressAt: order.nextProgressAt, completed: false };
    }

    const nextStage = order.stage + 1;
    const nextStep = DEMO_PROGRESS_STEPS[nextStage];
    if (!nextStep) return null;
    const updatedAt = FieldValue.serverTimestamp();
    const waitingForBuyer = order.buyerDecisionRequired === true && nextStage === 4;
    const nextAt = nextStage < 5 && !waitingForBuyer ? nextDemoProgressAt() : null;
    const updates = {
      stage: nextStage,
      status: waitingForBuyer ? 'awaiting_buyer_decision' : nextStep.status,
      inspectorAssignmentStatus: nextStage >= 1 ? 'assigned' : order.inspectorAssignmentStatus,
      nextProgressAt: nextAt,
      updatedAt,
      [`stageTimestamps.${nextStage}`]: updatedAt,
    };

    if (nextStage === 4) {
      const verifiedWeightKg = positiveNumber(
        order.estimatedWeightKg ?? order.quantityKg,
        'Checked weight',
        Number(order.quantityKg)
      );
      const verifiedGrade = order.estimatedGrade || order.item.grade;
      if (!ALLOWED_GRADES.includes(verifiedGrade)) {
        throw httpError(409, 'The showcase inspection has no valid grade to verify.');
      }
      const inspectionReport = {
        estimateSource: order.estimateSource || 'Listing estimate',
        estimatedWeightKg: Number(order.estimatedWeightKg ?? order.quantityKg),
        estimatedGrade: order.estimatedGrade || order.item.grade,
        checkedWeightKg: verifiedWeightKg,
        checkedGrade: verifiedGrade,
        note: 'Showcase inspector review matches the estimate. A real order requires an on-site inspection.',
      };
      Object.assign(updates, {
        verifiedWeightKg,
        verifiedGrade,
        inspectionReport,
        moistureNote: inspectionReport.note,
        inspectionCompletedAt: updatedAt,
      });
      if (!waitingForBuyer) {
        updates.certificateId = await issueOrderCertificate(transaction, orderRef, {
          ...order,
          ...updates,
          demoVerification: true,
        });
      }
    }

    transaction.update(orderRef, updates);
    transaction.create(orderRef.collection('inspectionEvents').doc(), {
      actorUid: 'system',
      action: nextStep.action,
      stage: nextStage,
      demoVerification: true,
      createdAt: updatedAt,
    });
    return {
      nextProgressAt: nextAt,
      completed: nextStage === 5 || waitingForBuyer,
    };
  });
}

const scheduledDemoOrders = new Map();
function scheduleDemoOrder(orderRef, targetTime) {
  const existingTimer = scheduledDemoOrders.get(orderRef.id);
  if (existingTimer) clearTimeout(existingTimer);
  const targetMs = targetTime?.toMillis
    ? targetTime.toMillis()
    : Number(targetTime) || Date.now();
  const timer = setTimeout(async () => {
    scheduledDemoOrders.delete(orderRef.id);
    try {
      const result = await advanceDemoOrder(orderRef);
      if (result && !result.completed && result.nextProgressAt) {
        scheduleDemoOrder(orderRef, result.nextProgressAt);
      }
    } catch (error) {
      console.error(`Demo order ${orderRef.id} could not advance:`, error.message);
      scheduleDemoOrder(orderRef, Date.now() + 5_000);
    }
  }, Math.max(0, targetMs - Date.now()));
  scheduledDemoOrders.set(orderRef.id, timer);
}

async function resumeDemoOrders() {
  for (const inspectionMode of ['demo_inspector', 'database_simulated']) {
    let cursor = null;
    let snapshot;
    do {
      let query = db.collection('orders').where('inspectionMode', '==', inspectionMode).limit(100);
      if (cursor) query = query.startAfter(cursor);
      snapshot = await query.get();
      for (const orderSnapshot of snapshot.docs) {
        const orderRef = orderSnapshot.ref;
        try {
          if (inspectionMode === 'database_simulated') {
            const migrated = await migrateLegacyDemoOrder(orderRef);
            if (migrated) scheduleDemoOrder(orderRef, migrated.nextProgressAt);
          } else if (
            orderSnapshot.get('stage') <
            (orderSnapshot.get('buyerDecisionRequired') === true ? 4 : 5)
          ) {
            scheduleDemoOrder(orderRef, orderSnapshot.get('nextProgressAt'));
          }
        } catch (error) {
          console.error(`Demo order ${orderRef.id} could not be resumed:`, error.message);
        }
      }
      cursor = snapshot.docs[snapshot.docs.length - 1] || null;
    } while (snapshot.size === 100);
  }
}

app.get('/api/health', async (_req, res) => {
  try {
    await db.collection('users').limit(1).get();
    return res.json({ ok: true, service: 'CircuLoop API' });
  } catch (error) {
    console.error('Health check failed:', error.message);
    return res.status(503).json({ ok: false, error: 'Database is unavailable.' });
  }
});

app.get('/api/listings', async (_req, res) => {
  try {
    await ensureShowcaseListings();
    const snapshot = await db
      .collection('listings')
      .where('status', '==', 'open')
      .limit(100)
      .get();
    return res.json({
      listings: snapshot.docs
        .filter((document) => {
          const listing = document.data();
          return typeof listing.sellerUid === 'string' &&
            typeof listing.title === 'string' &&
            ALLOWED_MATERIALS.includes(listing.material) &&
            ALLOWED_GRADES.includes(listing.grade) &&
            Number.isFinite(Number(listing.pricePerKg)) &&
            Number.isFinite(Number(listing.availableWeightKg)) &&
            Number(listing.availableWeightKg) > 0;
        })
        .map((document) => serializeFirestoreValue(normalizeListing(document))),
    });
  } catch (error) {
    return handleError(res, error);
  }
});

app.get('/api/certificates', authenticate, async (req, res) => {
  try {
    const snapshot = await db.collection('certificates')
      .where('ownerUids', 'array-contains', req.user.uid)
      .limit(100)
      .get();
    const certificates = snapshot.docs.map((document) =>
      serializeFirestoreValue({ id: document.id, ...document.data() })
    );
    return res.json({
      certificates: certificates.sort(
        (a, b) => Date.parse(b.issuedAt || '') - Date.parse(a.issuedAt || '')
      ),
    });
  } catch (error) {
    return handleError(res, error);
  }
});

app.post('/api/grade-material', rateLimit({
  windowMs: 10 * 60 * 1000,
  maxRequests: 30,
  key: (req) => `grade-ip:${req.ip}`,
}), authenticate, rateLimit({
  windowMs: 10 * 60 * 1000,
  maxRequests: 10,
  key: (req) => `grade:${req.user.uid}`,
}), async (req, res) => {
  try {
    const mimeType = req.body?.mimeType;
    const imageBuffer = getImageBuffer(req.body?.imageBase64, mimeType);
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const primaryModel = (process.env.GEMINI_MODEL || '').trim().replace(/^models\//, '');
    const fallbackModel = (process.env.GEMINI_FALLBACK_MODEL || '')
      .trim()
      .replace(/^models\//, '');
    if (!apiKey || !primaryModel) {
      return res.status(503).json({ error: 'AI material grading is not configured.' });
    }

    const prompt = `You are an industrial waste grading assistant for CircuLoop.
Inspect the image and return valid JSON with these exact fields:
- material: one of ${JSON.stringify(ALLOWED_MATERIALS)}
- grade: "A" (clean, sorted, high recyclability), "B" (moderate contamination/mixed), or "C" (dirty, damaged, low-grade)
- confidence: integer from 0 to 100
- estimatedWeightKg: positive number estimating visible lot weight in kg (use 5 to 50 if unclear)
- notes: one short sentence on purity and resale readiness with no double quotes or line breaks`;
    const payload = {
      contents: [{
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: imageBuffer.toString('base64'),
            },
          },
        ],
      }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            material: { type: 'STRING', enum: ALLOWED_MATERIALS },
            grade: { type: 'STRING', enum: ALLOWED_GRADES },
            confidence: { type: 'NUMBER' },
            estimatedWeightKg: { type: 'NUMBER' },
            notes: { type: 'STRING' },
          },
          required: ['material', 'grade', 'confidence', 'estimatedWeightKg', 'notes'],
        },
      },
    };

    const models = fallbackModel && fallbackModel !== primaryModel
      ? [primaryModel, fallbackModel]
      : [primaryModel];
    let response;
    for (const model of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(60_000),
      });
      if (response.ok || ![429, 503].includes(response.status)) break;
    }
    if (!response.ok) {
      console.error('Gemini API returned status:', response.status);
      return res.status(502).json({ error: 'AI material grading is temporarily unavailable.' });
    }

    const providerData = await response.json();
    const rawText = (providerData?.candidates?.[0]?.content?.parts || [])
      .filter((part) => !part.thought && typeof part.text === 'string')
      .map((part) => part.text)
      .join('')
      .trim();
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start < 0 || end <= start) throw new Error('Invalid AI response.');
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    }

    const material = ALLOWED_MATERIALS.find(
      (item) => item.toLowerCase() === String(parsed.material || '').trim().toLowerCase()
    ) || 'Other';
    const grade = ALLOWED_GRADES.includes(String(parsed.grade || '').trim().toUpperCase())
      ? String(parsed.grade).trim().toUpperCase()
      : 'B';
    const confidence = Math.max(0, Math.min(100, Math.round(Number(parsed.confidence) || 0)));
    const estimatedWeightKg = Math.max(
      0.5,
      Math.round((Number(parsed.estimatedWeightKg) || 10) * 10) / 10
    );
    return res.json({
      material,
      grade,
      confidence,
      estimatedWeightKg,
      notes: String(parsed.notes || 'Verify material and weight before listing.')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 500),
      estimateWarning: 'AI image-based weight and grade are estimates; physical verification is required.',
    });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      return res.status(504).json({ error: 'AI grading timed out. Please try again.' });
    }
    if (error.status === 413) {
      return res.status(413).json({ error: 'Image must be 5 MB or smaller.' });
    }
    if (/image|base64/i.test(error.message)) {
      return res.status(400).json({ error: error.message });
    }
    console.error('Material grading failed:', error.message);
    return res.status(502).json({ error: 'AI material grading failed. Please try again.' });
  }
});

app.post('/api/listings', authenticate, requireRole('generator'), async (req, res) => {
  try {
    const body = req.body || {};
    const material = ALLOWED_MATERIALS.includes(body.material) ? body.material : null;
    const grade = ALLOWED_GRADES.includes(body.grade) ? body.grade : null;
    if (!material || !grade) throw httpError(400, 'Choose a valid material and grade.');
    const title = cleanText(body.title, 'Title', 120, { required: true });
    const location = cleanText(body.location, 'Location', 120, { required: true });
    const notes = cleanText(body.notes, 'Notes', 500);
    const pricePerKg = positiveNumber(body.pricePerKg, 'Price per kg', 1_000_000);
    const weightKg = positiveNumber(body.weightKg, 'Weight', 1_000_000);
    const listingRef = db.collection('listings').doc();
    const listing = {
      title,
      material,
      grade,
      pricePerKg,
      weightKg,
      availableWeightKg: weightKg,
      location,
      sellerUid: req.user.uid,
      sellerName: cleanText(req.user.name || req.user.email, 'Seller name', 120, { required: true }),
      notes,
      aiEstimate: body.aiEstimate === true,
      image: validateListingImageDataUrl(body.imageDataUrl),
      status: 'open',
      createdAt: FieldValue.serverTimestamp(),
    };
    await listingRef.create(listing);
    const createdListing = await listingRef.get();
    return res.status(201).json({
      listing: serializeFirestoreValue({ id: createdListing.id, ...createdListing.data() }),
    });
  } catch (error) {
    return handleError(res, error);
  }
});

app.post('/api/orders', authenticate, requireRole('buyer'), async (req, res) => {
  try {
    const listingId = cleanText(req.body?.listingId, 'Listing ID', 128, { required: true });
    const quantityKg = positiveNumber(req.body?.quantityKg, 'Quantity', 1_000_000);
    const orderRef = db.collection('orders').doc();
    const listingRef = db.collection('listings').doc(listingId);

    await db.runTransaction(async (transaction) => {
      const listingSnapshot = await transaction.get(listingRef);
      if (!listingSnapshot.exists || listingSnapshot.get('status') !== 'open') {
        throw httpError(404, 'This listing is no longer available.');
      }
      const listing = listingSnapshot.data();
      if (listing.showcase === true) {
        throw httpError(403, 'Showcase listings are not available for purchase.');
      }
      if (listing.sellerUid === req.user.uid) {
        throw httpError(403, 'You cannot order your own listing.');
      }
      const availableWeightKg = Number(listing.availableWeightKg);
      const pricePerKg = Number(listing.pricePerKg);
      if (
        typeof listing.sellerUid !== 'string' ||
        typeof listing.title !== 'string' ||
        !Number.isFinite(availableWeightKg) ||
        availableWeightKg <= 0 ||
        !Number.isFinite(pricePerKg) ||
        pricePerKg <= 0
      ) {
        throw httpError(409, 'This listing is incomplete and cannot be ordered.');
      }
      if (quantityKg > availableWeightKg) {
        throw httpError(409, 'Requested quantity exceeds the available weight.');
      }
      if (Math.abs(quantityKg - availableWeightKg) > 0.001) {
        throw httpError(400, 'This listing is sold as one lot; order the full available quantity.');
      }
      const totalAmount = Math.round(quantityKg * pricePerKg * 100) / 100;
      const assignment = getDemoInspectorAssignment(listing.location);
      const placedAt = FieldValue.serverTimestamp();
      const initialStage = assignment.nearby ? 1 : 0;
      const stageTimestamps = { 0: placedAt };
      if (initialStage === 1) stageTimestamps[1] = placedAt;
      const created = {
        orderId: `ORD-${orderRef.id}`,
        buyerUid: req.user.uid,
        buyerName: req.user.name || req.user.email,
        sellerUid: listing.sellerUid,
        sellerName: listing.sellerName,
        listingId,
        item: {
          title: listing.title,
          material: listing.material,
          grade: listing.grade,
          pricePerKg: listing.pricePerKg,
          weightKg: quantityKg,
          location: listing.location,
          seller: listing.sellerName,
          notes: listing.notes,
          aiEstimate: listing.aiEstimate === true,
        },
        quantityKg,
        totalAmount,
        stage: initialStage,
        status: DEMO_PROGRESS_STEPS[initialStage].status,
        inspectionMode: 'demo_inspector',
        demoVerification: true,
        inspectionSimulation: true,
        buyerDecisionRequired: true,
        paymentStatus: 'not_integrated',
        paymentNotice: 'No payment or escrow provider is connected; no funds have been collected or held.',
        assignedInspectorUid: null,
        inspector: assignment.inspector,
        inspectorDistanceKm: assignment.distanceKm,
        inspectorLocationKnown: assignment.locationKnown,
        inspectorAssignmentStatus: assignment.nearby ? 'assigned' : 'assigning',
        estimatedWeightKg: quantityKg,
        estimatedGrade: listing.grade,
        estimateSource: listing.aiEstimate === true ? 'AI scan estimate' : 'Seller listing estimate',
        stageTimestamps,
        nextProgressAt: nextDemoProgressAt(),
        createdAt: placedAt,
        updatedAt: placedAt,
      };
      transaction.update(listingRef, {
        availableWeightKg: 0,
        status: 'reserved',
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.create(orderRef, created);
      transaction.create(orderRef.collection('inspectionEvents').doc(), {
        actorUid: 'system',
        action: 'order_placed',
        demoVerification: true,
        createdAt: FieldValue.serverTimestamp(),
      });
      if (initialStage === 1) {
        transaction.create(orderRef.collection('inspectionEvents').doc(), {
          actorUid: 'system',
          action: 'inspector_assigned',
          inspectorId: assignment.inspector.id,
          demoVerification: true,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
    });
    const createdOrder = await orderRef.get();
    scheduleDemoOrder(orderRef, createdOrder.get('nextProgressAt'));
    return res.status(201).json({
      order: serializeFirestoreValue({ id: createdOrder.id, ...createdOrder.data() }),
    });
  } catch (error) {
    return handleError(res, error);
  }
});

app.get('/api/orders', authenticate, async (req, res) => {
  try {
    let query = db.collection('orders');
    if (req.user.role === 'buyer') query = query.where('buyerUid', '==', req.user.uid);
    else if (req.user.role === 'generator') query = query.where('sellerUid', '==', req.user.uid);
    else if (req.user.role === 'inspector') {
      query = query.where('assignedInspectorUid', '==', req.user.uid);
    } else if (req.user.role !== 'admin') {
      throw httpError(403, 'Your account cannot view orders.');
    }
    const snapshot = await query.limit(100).get();
    const orders = snapshot.docs
      .map((document) =>
        serializeFirestoreValue({ id: document.id, ...document.data() })
      )
      .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''));
    return res.json({ orders });
  } catch (error) {
    return handleError(res, error);
  }
});

app.post('/api/orders/:orderId/decision', authenticate, requireRole('buyer'), async (req, res) => {
  try {
    const decision = req.body?.decision;
    if (!['accept', 'decline'].includes(decision)) {
      throw httpError(400, 'Choose whether to accept or decline the verified lot.');
    }

    const orderRef = db.collection('orders').doc(req.params.orderId);
    await db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) throw httpError(404, 'Order not found.');
      const order = orderSnapshot.data();
      if (order.buyerUid !== req.user.uid) {
        throw httpError(403, 'Only the buyer who requested this inspection can decide.');
      }
      if (order.inspectionMode !== 'demo_inspector' || order.buyerDecisionRequired !== true) {
        throw httpError(409, 'This order does not support a post-inspection buyer decision.');
      }
      if (order.buyerDecision === decision && order.certificateId) return;
      if (
        order.status !== 'awaiting_buyer_decision' ||
        order.stage !== 4 ||
        !order.inspectionCompletedAt ||
        !order.verifiedGrade ||
        !Number.isFinite(Number(order.verifiedWeightKg))
      ) {
        throw httpError(409, 'The verified inspection report is not ready for a buyer decision.');
      }

      const decisionAt = FieldValue.serverTimestamp();
      if (decision === 'accept') {
        const certificateId = await issueOrderCertificate(transaction, orderRef, {
          ...order,
          buyerDecision: 'accepted',
        });
        transaction.update(orderRef, {
          buyerDecision: 'accepted',
          buyerDecisionAt: decisionAt,
          status: 'completed',
          stage: 5,
          nextProgressAt: null,
          certificateId,
          updatedAt: decisionAt,
          'stageTimestamps.5': decisionAt,
        });
        transaction.create(orderRef.collection('inspectionEvents').doc(), {
          actorUid: req.user.uid,
          action: 'order_completed',
          buyerDecision: 'accepted',
          stage: 5,
          createdAt: decisionAt,
        });
        return;
      }

      if (typeof order.listingId !== 'string' || !order.listingId) {
        throw httpError(409, 'The reserved listing could not be identified.');
      }
      const listingRef = db.collection('listings').doc(order.listingId);
      const listingSnapshot = await transaction.get(listingRef);
      if (
        !listingSnapshot.exists ||
        listingSnapshot.get('status') !== 'reserved' ||
        listingSnapshot.get('sellerUid') !== order.sellerUid
      ) {
        throw httpError(409, 'The reserved listing changed and cannot be released safely.');
      }
      const certificateId = createDeclinedInspectionCertificate(transaction, order);
      transaction.update(orderRef, {
        buyerDecision: 'declined',
        buyerDecisionAt: decisionAt,
        status: 'buyer_declined',
        nextProgressAt: null,
        certificateId,
        updatedAt: decisionAt,
      });
      transaction.update(listingRef, {
        availableWeightKg: order.quantityKg,
        status: 'open',
        updatedAt: decisionAt,
      });
      transaction.create(orderRef.collection('inspectionEvents').doc(), {
        actorUid: req.user.uid,
        action: 'buyer_declined',
        stage: 4,
        createdAt: decisionAt,
      });
    });

    const updatedOrder = await orderRef.get();
    return res.json({
      order: serializeFirestoreValue({ id: updatedOrder.id, ...updatedOrder.data() }),
    });
  } catch (error) {
    return handleError(res, error);
  }
});

app.patch('/api/orders/:orderId/assign-inspector', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const inspectorUid = cleanText(req.body?.inspectorUid, 'Inspector ID', 128, { required: true });
    const inspectorSnapshot = await db.collection('users').doc(inspectorUid).get();
    const customClaims = await firebaseAuth.getUser(inspectorUid);
    if (!inspectorSnapshot.exists || customClaims.customClaims?.inspector !== true) {
      throw httpError(400, 'The selected account is not an authorized inspector.');
    }
    const orderRef = db.collection('orders').doc(req.params.orderId);
    const inspector = {
      name: inspectorSnapshot.get('name') || customClaims.displayName || 'Field Inspector',
      id: inspectorUid,
    };
    await db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists || orderSnapshot.get('status') !== 'awaiting_inspector') {
        throw httpError(409, 'This order is not awaiting inspector assignment.');
      }
      transaction.update(orderRef, {
        assignedInspectorUid: inspectorUid,
        inspector,
        stage: 1,
        status: 'inspector_assigned',
        inspectionMode: 'physical',
        updatedAt: FieldValue.serverTimestamp(),
        'stageTimestamps.1': FieldValue.serverTimestamp(),
      });
      transaction.create(orderRef.collection('inspectionEvents').doc(), {
        actorUid: req.user.uid,
        action: 'inspector_assigned',
        inspectorUid,
        createdAt: FieldValue.serverTimestamp(),
      });
    });
    return res.json({ ok: true });
  } catch (error) {
    return handleError(res, error);
  }
});

app.patch('/api/orders/:orderId/stage', authenticate, requireRole('inspector'), async (req, res) => {
  try {
    const stage = Number(req.body?.stage);
    if (![2, 3].includes(stage)) throw httpError(400, 'Unsupported inspection stage.');
    const orderRef = db.collection('orders').doc(req.params.orderId);
    await db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) throw httpError(404, 'Order not found.');
      const order = orderSnapshot.data();
      if (order.assignedInspectorUid !== req.user.uid) {
        throw httpError(403, 'This order is not assigned to you.');
      }
      if (stage !== order.stage + 1) throw httpError(409, 'Inspection stages must be completed in order.');
      const updates = {
        stage,
        status: stage === 2 ? 'inspection_in_progress' : 'certified',
        updatedAt: FieldValue.serverTimestamp(),
        [`stageTimestamps.${stage}`]: FieldValue.serverTimestamp(),
      };
      if (stage === 3) {
        const pricePerKg = Number(order.item.pricePerKg);
        if (!Number.isFinite(pricePerKg) || pricePerKg <= 0) {
          throw httpError(409, 'This order does not have a valid recorded price.');
        }
        const verifiedWeightKg = positiveNumber(
          req.body?.verifiedWeightKg,
          'Verified weight',
          Number(order.quantityKg)
        );
        if (verifiedWeightKg > Number(order.quantityKg)) {
          throw httpError(400, 'Verified weight cannot exceed the ordered quantity.');
        }
        const verifiedGrade = req.body?.verifiedGrade;
        if (!ALLOWED_GRADES.includes(verifiedGrade)) {
          throw httpError(400, 'Choose a valid verified grade.');
        }
        updates.verifiedWeightKg = verifiedWeightKg;
        updates.verifiedGrade = verifiedGrade;
        updates.moistureNote = cleanText(req.body?.moistureNote, 'Inspection note', 500);
        updates.totalAmount = Math.round(verifiedWeightKg * pricePerKg * 100) / 100;
        updates.inspectionCompletedAt = FieldValue.serverTimestamp();
        updates.status = 'completed';
        updates.certificateId = await issueOrderCertificate(transaction, orderRef, {
          ...order,
          ...updates,
          inspector: order.inspector,
        });
      }
      transaction.update(orderRef, updates);
      transaction.create(orderRef.collection('inspectionEvents').doc(), {
        actorUid: req.user.uid,
        action: stage === 2 ? 'inspection_started' : 'inspection_completed',
        ...(stage === 3
          ? {
              verifiedWeightKg: updates.verifiedWeightKg,
              verifiedGrade: updates.verifiedGrade,
              moistureNote: updates.moistureNote,
            }
          : {}),
        createdAt: FieldValue.serverTimestamp(),
      });
    });
    const updatedOrder = await orderRef.get();
    return res.json({
      order: serializeFirestoreValue({ id: updatedOrder.id, ...updatedOrder.data() }),
    });
  } catch (error) {
    return handleError(res, error);
  }
});

app.post('/api/orders/:orderId/certificate', authenticate, async (req, res) => {
  try {
    const orderRef = db.collection('orders').doc(req.params.orderId);
    let certificateId;
    await db.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) throw httpError(404, 'Order not found.');
      const order = orderSnapshot.data();
      if (![order.buyerUid, order.sellerUid].includes(req.user.uid)) {
        throw httpError(403, 'You are not a participant in this order.');
      }
      if (order.certificateId) {
        certificateId = order.certificateId;
        return;
      }
      if (
        (!['verified', 'certified'].includes(order.status) &&
          !(order.status === 'completed' && order.certificateId)) ||
        !order.inspectionCompletedAt
      ) {
        throw httpError(409, 'A certificate is available after the order is verified.');
      }
      certificateId = await issueOrderCertificate(transaction, orderRef, order);
      if (order.inspectionMode !== 'demo_inspector' &&
        (order.status !== 'completed' || !order.certificateId)) {
        transaction.update(orderRef, {
          certificateId,
          status: 'completed',
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    });
    const certificateSnapshot = await db.collection('certificates').doc(certificateId).get();
    return res.status(200).json({
      certificate: serializeFirestoreValue({
        id: certificateSnapshot.id,
        ...certificateSnapshot.data(),
      }),
    });
  } catch (error) {
    return handleError(res, error);
  }
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(CLIENT_DIST_PATH));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API route not found.' });
    }
    return res.sendFile(resolve(CLIENT_DIST_PATH, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}

app.use((error, _req, res, _next) => {
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }
  if (error instanceof SyntaxError && Object.prototype.hasOwnProperty.call(error, 'body')) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  if (error.message === 'Origin is not allowed by CORS.') {
    return res.status(403).json({ error: 'Origin is not allowed.' });
  }
  console.error('Unhandled API middleware error:', error.message);
  return res.status(500).json({ error: 'The request could not be completed.' });
});

app.listen(PORT, () => {
  console.log(`CircuLoop API listening on port ${PORT}`);
  ensureShowcaseListings().then(resumeDemoOrders).catch((error) => {
    console.error('Showcase listings or unfinished inspections could not be initialized:', error.message);
  });
});
