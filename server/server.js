import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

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

function parseGeminiJson(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('Empty response text from Gemini.');
  }

  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Could not extract valid JSON from Gemini output.');
  }
}

async function fetchGeminiWithRetry(endpoint, payload, maxRetries = 3) {
  let lastResponse;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    lastResponse = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (lastResponse.ok) return lastResponse;

    const retryable = lastResponse.status === 503 || lastResponse.status === 429;
    if (!retryable || attempt === maxRetries) return lastResponse;

    const errText = await lastResponse.text();
    const delayMs = 1500 * attempt;
    console.warn(
      `Gemini returned ${lastResponse.status} (attempt ${attempt}/${maxRetries}). Retrying in ${delayMs}ms...`,
      errText.slice(0, 160)
    );
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  return lastResponse;
}

app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(',') : true,
  })
);
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'CircuLoop Gemini Grading API (LoopX)' });
});

app.post('/api/grade-material', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body || {};
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const primaryModel = (process.env.GEMINI_MODEL || '').trim().replace(/^models\//, '');
    const fallbackModel = (process.env.GEMINI_FALLBACK_MODEL || '')
      .trim()
      .replace(/^models\//, '');

    if (!apiKey || !primaryModel) {
      return res.status(500).json({
        error: 'Set GEMINI_API_KEY and GEMINI_MODEL in server/.env before scanning.',
      });
    }
    if (!imageBase64) {
      return res.status(400).json({ error: 'imageBase64 is required.' });
    }

    const cleanBase64 = imageBase64.includes(',')
      ? imageBase64.split(',')[1]
      : imageBase64;

    const prompt = `You are an industrial waste grading assistant for CircuLoop.
Inspect the image and return valid JSON with these exact fields:
- material: one of ${JSON.stringify(ALLOWED_MATERIALS)}
- grade: "A" (clean, sorted, high recyclability), "B" (moderate contamination/mixed), or "C" (dirty, damaged, low-grade)
- confidence: integer from 0 to 100
- estimatedWeightKg: positive number estimating visible lot weight in kg (use 5 to 50 if unclear)
- notes: one short sentence on purity and resale readiness with no double quotes or line breaks`;

    const payload = {
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
          ],
        },
      ],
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

    const modelsToTry =
      fallbackModel && fallbackModel !== primaryModel
        ? [primaryModel, fallbackModel]
        : [primaryModel];

    let response;
    for (let i = 0; i < modelsToTry.length; i++) {
      const model = modelsToTry[i];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      response = await fetchGeminiWithRetry(endpoint, payload, 3);
      if (response.ok) break;

      const canTryFallback =
        (response.status === 503 || response.status === 429) &&
        i < modelsToTry.length - 1;
      if (!canTryFallback) break;

      await response.text();
      console.warn(`Switching from ${model} to fallback model ${modelsToTry[i + 1]}...`);
    }

    if (!response.ok) {
      const errBody = await response.text();
      console.error('Gemini API error:', response.status, errBody.slice(0, 400));
      return res.status(response.status).json({
        error: `Gemini API request failed (${response.status}).`,
        details: errBody.slice(0, 400),
      });
    }

    const data = await response.json();
    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const rawText = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();

    console.log('Gemini finishReason:', candidate?.finishReason);
    console.log('Gemini raw output:', rawText);

    if (!rawText) {
      return res.status(502).json({
        error: 'Gemini returned an empty response.',
        details: `finishReason: ${candidate?.finishReason || 'UNKNOWN'}`,
      });
    }

    const parsed = parseGeminiJson(rawText);

    const normalizedMaterial =
      ALLOWED_MATERIALS.find(
        (m) => m.toLowerCase() === String(parsed.material || '').trim().toLowerCase()
      ) || 'Other';
    const normalizedGrade = ALLOWED_GRADES.includes(
      String(parsed.grade || '').trim().toUpperCase()
    )
      ? String(parsed.grade).trim().toUpperCase()
      : 'B';
    const confidence = Math.min(
      100,
      Math.max(0, Math.round(Number(parsed.confidence) || 75))
    );
    const estimatedWeightKg = Math.max(
      0.5,
      Math.round((Number(parsed.estimatedWeightKg) || 10) * 10) / 10
    );

    return res.json({
      material: normalizedMaterial,
      grade: normalizedGrade,
      confidence,
      estimatedWeightKg,
      notes: String(
        parsed.notes || 'Material graded successfully. Verify weight before listing.'
      )
        .replace(/\s+/g, ' ')
        .trim(),
    });
  } catch (err) {
    console.error('Scan grading error:', err);
    return res.status(500).json({
      error: 'Failed to parse grading result from Gemini.',
      details: err.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`CircuLoop backend running at http://localhost:${PORT}`);
});