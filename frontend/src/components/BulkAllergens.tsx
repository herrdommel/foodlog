import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { Allergen, CustomIngredientDto } from '@foodlog/shared';
import { useAiSettings, useDetectAllergensBulk, useMe, useUpdateIngredient } from '../api/hooks.ts';
import { AllergenCheckboxes } from './AllergenCheckboxes.tsx';
import { Button, Card, ErrorMessage, Notice } from './ui.tsx';

const MAX_BATCHES = 10;

interface Proposal {
  id: string;
  name: string;
}

export function BulkAllergens({ pending }: { pending: CustomIngredientDto[] }) {
  const { t } = useTranslation();
  const me = useMe();
  const enabled = Boolean(me.data?.features.ai_analysis && me.data.features.ai_allergens);
  const settings = useAiSettings(enabled);
  const detect = useDetectAllergensBulk();
  const update = useUpdateIngredient();
  const [missing, setMissing] = useState(false);
  const [proposals, setProposals] = useState<Proposal[] | null>(null);
  const [selection, setSelection] = useState<Record<string, Allergen[]>>({});
  const [saveError, setSaveError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  if (!enabled || (pending.length === 0 && !proposals)) return null;

  const data = settings.data;
  const ready = Boolean(data?.provider && data.model && data.allergensConsent.given);

  const run = async () => {
    if (!ready) {
      setMissing(true);
      return;
    }
    setMissing(false);
    const found: Proposal[] = [];
    const chosen: Record<string, Allergen[]> = {};
    try {
      for (let batch = 0; batch < MAX_BATCHES; batch++) {
        const result = await detect.mutateAsync(found.map((item) => item.id));
        for (const item of result.items) {
          found.push({ id: item.id, name: item.name });
          chosen[item.id] = item.allergens;
        }
        if (result.items.length === 0 || result.remaining === 0) break;
      }
    } catch {
      // the error is shown from the mutation state, what was found so far stays reviewable
    }
    if (found.length > 0) {
      setProposals(found);
      setSelection(chosen);
    }
  };

  const saveAll = async () => {
    if (!proposals) return;
    setSaving(true);
    setSaveError(null);
    try {
      for (const item of proposals) {
        await update.mutateAsync({ id: item.id, body: { allergens: selection[item.id] ?? [] } });
      }
      setProposals(null);
      detect.reset();
    } catch (error) {
      setSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setProposals(null);
    setSaveError(null);
    detect.reset();
  };

  return (
    <Card title={t('bulkAllergens.title')}>
      {!proposals && (
        <>
          <p className="text-sm text-fg/75">
            {t('bulkAllergens.pending', { count: pending.length })}
          </p>
          {data && ready && (
            <p className="text-sm text-fg/75">
              {t('bulkAllergens.sendNote', {
                provider: t(`ai.provider.${data.provider}`),
                model: data.model,
              })}
            </p>
          )}
          {missing && (
            <Notice>
              {t('detectAllergens.notReady')}{' '}
              <Link to="/ai" className="underline">
                {t('detectAllergens.setup')}
              </Link>
            </Notice>
          )}
          <ErrorMessage error={detect.error} />
          <Button
            type="button"
            onClick={() => void run()}
            disabled={detect.isPending}
            className="w-full sm:w-auto"
          >
            {detect.isPending ? t('detectAllergens.working') : t('bulkAllergens.button')}
          </Button>
        </>
      )}
      {proposals && (
        <div className="space-y-4">
          <p className="text-sm text-fg/75">{t('bulkAllergens.review')}</p>
          <ErrorMessage error={detect.error ?? saveError} />
          <ul className="divide-y divide-fg/10">
            {proposals.map((item) => (
              <li key={item.id} className="py-3">
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">{item.name}</legend>
                  <AllergenCheckboxes
                    value={selection[item.id] ?? []}
                    onChange={(allergens) =>
                      setSelection((current) => ({ ...current, [item.id]: allergens }))
                    }
                  />
                </fieldset>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => void saveAll()} disabled={saving}>
              {t('bulkAllergens.save', { count: proposals.length })}
            </Button>
            <Button type="button" variant="secondary" onClick={discard} disabled={saving}>
              {t('bulkAllergens.discard')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
