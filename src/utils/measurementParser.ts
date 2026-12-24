import type { Measurements, ScanExtractedData } from '../types/ledger';
import { MEASUREMENT_FIELDS, fullLabel, matchGarmentType, parseMeasurementValue } from './ledgerMath';

const NUMBER_PATTERN = '(\\d+(?:\\.\\d+)?(?:\\s+\\d+\\/\\d+)?)';

interface FieldRule {
  key: keyof Measurements;
  patterns: RegExp[];
}

const FIELD_RULES: FieldRule[] = [
  {
    key: 'blouseLength',
    patterns: [new RegExp(`\\b(?:blouse\\s*(?:l|len|length)|bl\\.?\\s*l)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'blouseWaist',
    patterns: [new RegExp(`\\b(?:blouse\\s*(?:w|waist)|bl\\.?\\s*w)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'apexPoint',
    patterns: [new RegExp(`\\b(?:apex|dart|tucks?|point|pt)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'upperChest',
    patterns: [new RegExp(`\\b(?:upper\\s*chest|up\\.?\\s*ch|u\\.?\\s*c\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'chest',
    patterns: [new RegExp(`\\b(?:chest|bust|chhati|ch\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'bottomWaist',
    patterns: [new RegExp(`\\b(?:belt|bottom\\s*waist|b\\.?\\s*waist)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'waist',
    patterns: [new RegExp(`\\b(?:waist|kamar|w\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'hip',
    patterns: [new RegExp(`\\b(?:hip|hips|seat|h\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'shoulder',
    patterns: [new RegExp(`\\b(?:shoulder|teera|tira|sh\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'armhole',
    patterns: [new RegExp(`\\b(?:arm\\s*hole|armhole|mudda|ah\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'sleeveRound',
    patterns: [new RegExp(`\\b(?:sleeve\\s*(?:round|mori|mohri|opening)|sl\\.?\\s*r|baju\\s*mori)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'sleeveLength',
    patterns: [new RegExp(`\\b(?:sleeve\\s*(?:l|len|length)?|baju|astin|sl\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'frontNeck',
    patterns: [new RegExp(`\\b(?:front\\s*(?:neck|gala)|f\\.?\\s*n\\.?|f\\.?\\s*gala)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'backNeck',
    patterns: [new RegExp(`\\b(?:back\\s*(?:neck|gala)|b\\.?\\s*n\\.?|b\\.?\\s*gala)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'slitLength',
    patterns: [new RegExp(`\\b(?:chak|chaak|slit)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'bottomLength',
    patterns: [new RegExp(`\\b(?:bottom\\s*(?:l|len|length)?|salwar\\s*(?:l|len|length)?|pant\\s*(?:l|len|length)?|plazo|palazzo|lehenga\\s*l|bot\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'thigh',
    patterns: [new RegExp(`\\b(?:thigh|jangh)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'knee',
    patterns: [new RegExp(`\\b(?:knee|ghutna)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'ankle',
    patterns: [new RegExp(`\\b(?:ankle|paincha|mori|mohri)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
  {
    key: 'topLength',
    patterns: [new RegExp(`\\b(?:top\\s*(?:l|len|length)?|kurti\\s*(?:l|len|length)?|kameez\\s*(?:l|len|length)?|lambai|length|len\\.?|l\\.?)\\s*[:=\\-]?\\s*${NUMBER_PATTERN}`, 'i')],
  },
];

/**
 * Lightweight offline parser for OCR text copied from phone Live Text,
 * Google Lens, or typed notes (supports Hinglish tailoring abbreviations).
 */
export function parseMeasurementText(rawText: string): ScanExtractedData {
  let normalized = rawText.replace(/["”″]/g, '').replace(/\r/g, '\n');
  const measurements: Partial<Record<keyof Measurements, string>> = {};

  // Handle the printed register before generic rules such as "length" and "waist".
  let section = '';
  const remaining: string[] = [];
  const clean = (s:string) => s.toLowerCase().replace(/palazzo|palazo|plazzo/g,'plazo')
    .replace(/[^a-z]/g,'').replace('mohri','moohri');
  for (const line of normalized.split(/[\n,]/)) {
    const group = clean(line);
    if (['shirt','salwar','plazo'].includes(group) && !/\d/.test(line)) {
      section = group;
      continue;
    }
    const pair = line.trim().match(/^([a-z ().]+?)\s*[:=-]?\s*(\d+(?:\.\d+)?(?:\s+\d+\/\d+)?|yes|no|front|back|side)$/i);
    if (pair) {
      const label = clean(pair[1]);
      const match = MEASUREMENT_FIELDS.find(f => f.group !== 'Earlier measurements' &&
        (clean(fullLabel(f)) === label || (section === f.group.toLowerCase() && clean(f.label) === label)));
      if (match && (section || !['chest','waist','hip','teera'].includes(label))) {
        measurements[match.key] = parseMeasurementValue(pair[2]);
        if (label.startsWith('salwar')) section='salwar';
        if (label.startsWith('plazo')) section='plazo';
        continue;
      }
    }
    remaining.push(line);
  }
  normalized=remaining.join('\n');

  // Extract slash sleeve pairs like "Sl 17/11" or "Baju 16.5 / 11"
  const sleevePairMatch = normalized.match(
    /\b(?:sleeve|baju|astin|sl\.?)\s*[:=\-]?\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/i,
  );
  if (sleevePairMatch) {
    measurements.sleeveLength = parseMeasurementValue(sleevePairMatch[1]);
    measurements.sleeveRound = parseMeasurementValue(sleevePairMatch[2]);
  }

  // Extract slash neck pairs like "Gala 6.5/8" or "Neck 6/9"
  const neckPairMatch = normalized.match(
    /\b(?:neck|gala)\s*[:=\-]?\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/i,
  );
  if (neckPairMatch) {
    measurements.frontNeck = parseMeasurementValue(neckPairMatch[1]);
    measurements.backNeck = parseMeasurementValue(neckPairMatch[2]);
  }

  // Match garment hint
  let garmentType = '';
  const garmentKeywords = ['sharara', 'gharara', 'lehenga', 'anarkali', 'gown', 'blouse', 'kurti', 'pant', 'suit', 'salwar', 'kameez', 'alteration'];
  const lowerAll = normalized.toLowerCase();
  if (garmentKeywords.some((kw) => lowerAll.includes(kw))) {
    garmentType = matchGarmentType(normalized);
  }

  // Match phone number (Indian 10-digit mobile with optional +91, spaces, hyphens)
  let phone = '';
  const phoneMatch = normalized.match(/(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}\b/);
  if (phoneMatch) {
    phone = phoneMatch[0].trim();
  }

  // Match serial number (#3463, No. 3463, S.No 3463, or standalone 3-5 digit number at start)
  let serialNumber: number | null = null;
  const serialMatch =
    normalized.match(/(?:#|s\.?\s*no\.?|serial|sr\.?|no\.?)\s*[:=\-]?\s*(\d{1,6})\b/i) ||
    normalized.match(/^\s*(\d{3,6})\b/);
  if (serialMatch) {
    const candidate = Number(serialMatch[1]);
    if (Number.isInteger(candidate) && candidate >= 1) {
      // Avoid confusing a 10-digit phone prefix if it matched phone
      if (!phone.replace(/\D/g, '').startsWith(serialMatch[1]) || serialMatch[1].length <= 6) {
        serialNumber = candidate;
      }
    }
  }

  // Try to extract customer name from a labeled line ("Name: ...") or first clean text line
  let name = '';
  const labeledName = normalized.match(/\bname\s*[:=\-]\s*([A-Za-z][A-Za-z\s.]{1,40})/i);
  if (labeledName) {
    name = labeledName[1].trim().split(/\n/)[0].trim();
  } else {
    const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      if (phone && line.includes(phone)) continue;
      if (/\b(?:chest|bust|waist|hip|shoulder|armhole|sleeve|length|top|bottom|salwar|pant|mori|chak|blouse|gala|neck|l\s*\d|ch\s*\d)\b/i.test(line)) {
        continue;
      }
      const cleaned = line.replace(/^[#\d\s.\-:]+/, '').trim();
      if (/^[A-Za-z][A-Za-z\s.]{2,35}$/.test(cleaned)) {
        name = cleaned;
        break;
      }
    }
  }

  // Match all individual measurement rules without overwriting already parsed blouse/sleeve pairs
  for (const rule of FIELD_RULES) {
    if (measurements[rule.key]) continue;
    for (const pattern of rule.patterns) {
      const match = normalized.match(pattern);
      if (match && match[1]) {
        const value = parseMeasurementValue(match[1]);
        const num = Number(value);
        if (Number.isFinite(num) && num >= 1 && num <= 99) {
          // If entry is clearly a blouse and rule is generic topLength/waist, map sensibly
          if (garmentType === 'Blouse' && rule.key === 'topLength' && !measurements.blouseLength) {
            measurements.blouseLength = value;
          } else if (garmentType === 'Blouse' && rule.key === 'waist' && !measurements.blouseWaist) {
            measurements.blouseWaist = value;
          } else {
            measurements[rule.key] = value;
          }
          break;
        }
      }
    }
  }

  return {
    serialNumber,
    name,
    phone,
    garmentType,
    measurements,
    rawText: rawText.trim(),
    confidenceNote:
      Object.keys(measurements).length > 0
        ? 'Parsed from text offline — please confirm every number before saving.'
        : 'No sizes detected. Try labels like "L 43, Ch 38.5, W 33, H 41".',
  };
}
