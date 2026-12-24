import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const SCAN_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    serialNumber: {
      type: ['integer', 'null'],
      description: 'Page or serial number written on the register page, e.g. 3463. Null if not visible.',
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
      required: [],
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

  app.post('/api/scan', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'Camera scan needs a Gemini API key configured in Settings > Secrets.',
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
Your job is to carefully read handwritten pages from a physical measurement register book (often in English, Hinglish, or Hindi abbreviations).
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
Leave fields as empty strings or omit them if they are genuinely not written on the page. NEVER invent or guess numbers that are not visible.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: [
          {
            type: 'image',
            mime_type: normalizedMime,
            data: base64Data,
          },
          {
            type: 'text',
            text: 'Read this tailoring register book page and extract the serial number, customer name, phone number, garment type, notes, and every visible measurement in inches as JSON. Mention any uncertain handwritten digits in confidenceNote.',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SCAN_RESPONSE_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        return res.status(422).json({
          error: 'Could not read any text from this photo. Try taking a brighter, closer picture.',
        });
      }

      const parsed = JSON.parse(rawOutput);
      return res.json({ data: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected scan error';
      console.error('Scan error:', message);

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        return res.status(401).json({
          error: 'The Gemini API key could not be verified. Please check Settings > Secrets.',
        });
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        return res.status(429).json({
          error: 'Scan quota limit reached right now. Please try again shortly or type the measurements manually.',
        });
      }

      return res.status(500).json({
        error: 'Unable to scan this photo right now. Please try a clearer image or enter manually.',
      });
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Amma's Naap server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
