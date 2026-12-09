import { z } from 'zod';
import { CATALOG } from '../../catalog/ingredients.ts';
import { CATALOG_NAMES } from '../../catalog/names.ts';
import { AppError } from '../../lib/errors.ts';
import { allergensFromName, cleanName, type Candidate } from '../suggestions.ts';

export const MAX_ITEMS = 20;
const CATALOG_KEYS = new Set(CATALOG.map(([key]) => key));

export const catalogList = CATALOG.map(([key]) => `${key}: ${CATALOG_NAMES.en?.[key]}`).join('\n');

const answerSchema = z.object({
  items: z
    .array(z.object({ key: z.string().nullable().optional(), name: z.string().optional() }))
    .max(100),
});

// The answer is untrusted text: only a catalog key or a short clean name survives.
export function parseIngredientAnswer(text: string): Candidate[] {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new AppError(502, 'ai_failed', 'The AI request failed');
  let parsed: z.infer<typeof answerSchema>;
  try {
    parsed = answerSchema.parse(JSON.parse(text.slice(start, end + 1)));
  } catch {
    throw new AppError(502, 'ai_failed', 'The AI request failed');
  }
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  for (const item of parsed.items) {
    const key = item.key && CATALOG_KEYS.has(item.key) ? item.key : null;
    const name = cleanName(item.name ?? '') ?? (key ? (item.name ?? key) : null);
    const label = key ?? name?.toLowerCase();
    if (!label || !name || seen.has(label)) continue;
    seen.add(label);
    candidates.push({ catalogKey: key, name, allergens: key ? [] : allergensFromName(name) });
    if (candidates.length >= MAX_ITEMS) break;
  }
  return candidates;
}
