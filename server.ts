import 'dotenv/config';
import { installLedger } from './database';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,

});

const SCAN_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    serialNumber: {
      type: 'integer',
      description: 'Customer serial number only, e.g. 3463. Omit if not visible.',
    },
    name: {
      type: 'string',
      description: 'Customer name if visible on the page, otherwise empty string.',
    },
    phone: {
      type: 'string',
      description: 'Customer phone/mobile number digits if visible on the page, otherwise empty string.',
    },
    garmentType: {
      type: 'string',
      description: 'Garment description such as Suit / Salwar Kameez, Kurti & Pant, Blouse, Lehenga / Choli, Sharara / Gharara, Anarkali / Gown, Alteration, or empty string.',
    },
    notes: {
      type: 'string',
      description: 'Any extra fitting notes, neck design notes, piping/lining instructions, or delivery notes.',
    },
    measurements: {
      type: 'object',
      properties: {
        topLength: { type: 'string', description: 'Top / Kurti / Kameez length in inches (e.g. "42" or "42.5").' },
        chest: { type: 'string', description: 'Chest / Bust / Chhati measurement in inches.' },
        upperChest: { type: 'string', description: 'Upper chest measurement in inches.' },
        waist: { type: 'string', description: 'Waist / Kamar measurement in inches.' },
        hip: { type: 'string', description: 'Hip / Seat measurement in inches.' },
        shoulder: { type: 'string', description: 'Shoulder / Teera measurement in inches.' },
        armhole: { type: 'string', description: 'Armhole / Mudda measurement in inches.' },
        sleeveLength: { type: 'string', description: 'Sleeve / Baju / Astin length in inches.' },
        sleeveRound: { type: 'string', description: 'Sleeve round / Mori / Mohri measurement in inches.' },
        frontNeck: { type: 'string', description: 'Front neck / Gala depth in inches.' },
        backNeck: { type: 'string', description: 'Back neck depth in inches.' },
        slitLength: { type: 'string', description: 'Chak / Slit / Chaak length in inches.' },
        bottomLength: { type: 'string', description: 'Salwar / Pant / Plazo / Lehenga length in inches.' },
        bottomWaist: { type: 'string', description: 'Bottom belt / waist measurement in inches.' },
        thigh: { type: 'string', description: 'Thigh / Jangh measurement in inches.' },
        knee: { type: 'string', description: 'Knee / Ghutna measurement in inches.' },
        ankle: { type: 'string', description: 'Bottom mori / ankle / paincha opening in inches.' },
        blouseLength: { type: 'string', description: 'Blouse length in inches (if blouse entry).' },
        apexPoint: { type: 'string', description: 'Apex / dart / tucks point in inches.' },
        blouseWaist: { type: 'string', description: 'Blouse waist / lower band in inches.' },
      },

    },
    confidenceNote: {
      type: 'string',
      description: 'Short plain-English warning about any blurry or uncertain handwritten digit the user should double-check.',
    },
    rawText: {
      type: 'string',
      description: 'Brief transcription of the main handwritten lines seen on the page.',
    },
  },
  required: ['measurements'],
};

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  installLedger(app);

  app.post('/api/scan', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.trim() === 'MY_GEMINI_API_KEY') {
        return res.status(503).json({
          error: 'Camera scan needs a Gemini API key configured in .env.',
        });
      }

      const { imageBase64, mimeType } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
        return res.status(400).json({ error: 'Please capture or choose a clear photo of the page.' });
      }

      const normalizedMime =
        typeof mimeType === 'string' && ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())
          ? mimeType.toLowerCase() === 'image/jpg'
            ? 'image/jpeg'
            : mimeType.toLowerCase()
          : 'image/jpeg';

      // Strip data URL prefix if accidentally included
      const base64Data = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

      const systemInstruction = `You are an expert assistant for an Indian women's attire & tailoring boutique.
Your job is to carefully read handwritten pages from a physical measurement sheet (often in English, Hinglish, or Hindi abbreviations).
Common Indian tailoring shorthand on register pages:
- L / Len / Lambai = topLength (or blouseLength if it is clearly a blouse entry)
- Ch / C / Chest / Bust / Chhati = chest
- UC / Upper = upperChest
- W / Waist / Kamar = waist (or blouseWaist if blouse)
- H / Hip = hip
- Sh / T / Teera = shoulder
- Ah / Mudda = armhole
- Sl / Baju / Astin = sleeveLength (often written as "17 / 11" meaning sleeveLength 17, sleeveRound 11)
- F / FN / Front Gala = frontNeck
- B / BN / Back Gala = backNeck
- Chak / Chaak / Slit = slitLength
- Salwar / Pant / Bottom / Plazo L = bottomLength
- Belt = bottomWaist
- Mori / Paincha = ankle (or sleeveRound if written next to sleeve)
- Apex / Dart / Point = apexPoint
Convert fractions like 38 1/2 to decimal "38.5", 38 1/4 to "38.25", 38 3/4 to "38.75".
Never use a page number as a customer serial number. Ignore crossed-out values. Mark overwritten digits for review in confidenceNote. Leave string fields as empty strings or omit them if they are genuinely not written on the page. NEVER invent or guess numbers that are not visible.`;

      const prompt = systemInstruction + '\nReturn only JSON with keys serialNumber (integer if visible), name, phone, garmentType, notes, confidenceNote, rawText and measurements (object with string values). Use only these measurement keys: ' +
        Object.keys(SCAN_RESPONSE_SCHEMA.properties.measurements.properties).join(', ');
      const scan = (model: string) => ai.interactions.create({
        model,
        input: [
          { type: 'text', text: prompt },
          { type: 'image', mime_type: normalizedMime, data: base64Data },
        ],
        store: false,
      });
      const primary = process.env.GEMINI_SCAN_MODEL?.trim() || 'gemini-3.1-flash-lite';
      const interaction = await scan(primary).catch((err) => {
        if (!process.env.GEMINI_SCAN_MODEL && (err.status === 404 ||
            (err.status === 400 && /model|unsupported|not supported/i.test(err.message))) &&
            !/key|region|location|billing|quota/i.test(err.message)) return scan('gemini-helium');
        throw err;
      });
      const rawOutput = interaction.output_text?.trim()
        .replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      if (!rawOutput) {
        return res.status(422).json({
          error: 'Could not read any text from this photo. Try taking a brighter, closer picture.',
        });
      }

      const parsed = JSON.parse(rawOutput);
      const m = parsed?.measurements;
      if (!m || typeof m !== 'object' || Array.isArray(m)) throw new SyntaxError();
      const measurements: Record<string, string> = {};
      for (const key of Object.keys(SCAN_RESPONSE_SCHEMA.properties.measurements.properties)) {
        if (typeof m[key] === 'string' || typeof m[key] === 'number') measurements[key] = String(m[key]);
      }
      const data: Record<string, unknown> = { measurements };
      for (const key of ['name','phone','notes','garmentType','confidenceNote','rawText']) {
        if (typeof parsed[key] === 'string' || typeof parsed[key] === 'number') data[key] = String(parsed[key]);
      }
      const serial = Number(parsed.serialNumber);
      if (Number.isSafeInteger(serial) && serial > 0) data.serialNumber = serial;
      return res.json({ data });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      const e = err as { status?: number; code?: string };
      const status = Number(e?.status || e?.code || message.match(/\b[45]\d\d\b/)?.[0]);
      const fail = (code: number, error: string) => {
        console.warn('Scan error:', code, 'provider status:', status || 'unknown', error);
        return res.status(code).json({error});
      };
      if (err instanceof SyntaxError) return fail(422, 'Gemini returned incomplete JSON. Try Read Again or paste text.');
      if ([401,403].includes(status) || /API_KEY_INVALID|PERMISSION_DENIED|API key not valid/i.test(message))
        return fail(401, 'Check GEMINI_API_KEY in .env and project permissions, then restart the server.');
      if (status === 429 || /RESOURCE_EXHAUSTED/.test(message)) return fail(429, 'Gemini quota reached. Check project limits or paste text.');
      if (status === 404 || /NOT_FOUND/.test(message)) return fail(404, 'Scan model unavailable. Check model access in AI Studio.');
      if (/fetch failed|ENOTFOUND|timeout|ECONN/i.test(message)) return fail(502, 'Cannot reach Gemini. Check the server internet connection.');
      if (/region|location|country/i.test(message)) return fail(400, 'Gemini reports a location restriction. Check availability for this project.');
      if (/billing|free tier/i.test(message)) return fail(400, 'Check free-tier eligibility for this model in AI Studio.');
      if (status === 400 || /INVALID_ARGUMENT/.test(message)) {
        const field = message.match(/api.key|model|mime.type|image|base64|input|store|project|permission|version|format|token/i)?.[0];
        const reason = message.match(/\b(?:API_KEY_[A-Z_]+|SERVICE_DISABLED|INVALID_ARGUMENT|FAILED_PRECONDITION)\b/)?.[0];
        return fail(400, 'Gemini 400: ' + (reason || 'request rejected') + (field ? ' (' + field + ')' : '') + '. Check the project in Google AI Studio.');
      }
      if (status >= 500) return fail(503, 'Gemini service unavailable. Try again later.');
      return fail(502, 'Scan failed. Check the server and installed @google/genai version.');
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, isProd ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`Amma's Naap server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
