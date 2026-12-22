export type WeightOption = { id: string; label: string; multiplier?: number };

// The API accepts multipliers above 0 and up to 99.
export const MAX_WEIGHT_MULTIPLIER = 99;

const KILO = "كيلوجرام|كيلوغرام|كيلو|كجم|كغم|كغ|كلغ|ك\\.?\\s?ج|kilograms?|kilos?|kgs?";
const GRAM = "جرام|غرام|جم|غم|grams?|gr|gm|g";
const FRACTIONS: [RegExp, number][] = [
  [/ثلاث(?:ة)?\s*[أا]رباع/, 0.75],
  [/نص(?:ف)?/, 0.5],
  [/ربع/, 0.25],
];

function normalize(label: string): string {
  return label
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/(\d)[,٬](?=\d{3}(?!\d))/g, "$1")
    .replace(/(\d)[,٫](?=\d)/g, "$1.")
    .toLowerCase()
    .trim();
}

function fractionIn(text: string): number {
  return FRACTIONS.find(([re]) => re.test(text))?.[1] ?? 0;
}

/** Weight in kilograms written in a label, or null when the label is not a weight. */
export function parseWeightMultiplier(label: string): number | null {
  const text = normalize(label);
  let kg: number | null = null;

  // The unit right after the number decides; kilo is tried first because "كجم" contains "جم".
  const numbered = text.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:(${KILO})|(${GRAM}))?`));
  if (numbered) {
    const value = Number(numbered[1]);
    const rest = text.slice((numbered.index ?? 0) + numbered[0].length);
    if (numbered[3]) kg = value / 1000;
    else if (numbered[2]) kg = value + (/^\s*و/.test(rest) ? fractionIn(rest) : 0);
    // A bare number is kilograms; a number counting something else is not a weight.
    else if (!rest.trim()) kg = value;
  } else if (new RegExp(KILO).test(text)) {
    const fraction = fractionIn(text);
    if (/كيلو\S*\s+و/.test(text)) kg = 1 + fraction;
    else kg = fraction || (/^(?:كيلو|كجم|kg|kilo)$/.test(text) ? 1 : null);
  } else if (/^(?:ثلاث(?:ة)?\s*[أا]رباع|نصف|نص|ربع)$/.test(text)) {
    kg = fractionIn(text);
  }

  if (kg === null || !Number.isFinite(kg)) return null;
  const rounded = Math.round(kg * 1000) / 1000;
  return rounded > 0 && rounded <= MAX_WEIGHT_MULTIPLIER ? rounded : null;
}

/** Keeps the multiplier already set for a label; only new labels are read from their text. */
export function resolveWeights(labels: string[], known: WeightOption[] = []): { label: string; multiplier: number }[] {
  return labels.map((label) => {
    const multiplier = known.find((w) => w.label === label)?.multiplier ?? parseWeightMultiplier(label);
    if (multiplier === null) throw new Error(`تعذر فهم الوزن «${label}». اكتبه مثل: 1.5 كجم أو 500 جم`);
    return { label, multiplier };
  });
}
