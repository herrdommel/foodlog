import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { templateTypeSchema, type EntryDto } from '@foodlog/shared';
import { ApiError } from '../api/client.ts';
import { useCreateTemplate, useDeleteEntry } from '../api/hooks.ts';
import { formatTime, ingredientName } from '../lib/format.ts';
import { AllergenChips } from './AllergenChips.tsx';
import { TemplateNameClash } from './TemplateNameClash.tsx';
import { Button, ErrorMessage, Field } from './ui.tsx';

const typeColors: Record<EntryDto['type'], string> = {
  meal: 'bg-brand text-cream',
  drink: 'bg-accent/30 text-fg',
  symptom: 'bg-coral text-ink',
  stool: 'bg-ink text-cream dark:bg-cream dark:text-ink',
  medication: 'bg-fg/15 text-fg',
  sleep: 'bg-accent/30 text-fg',
  stress: 'bg-coral/40 text-fg',
};

export function EntryCard({
  entry,
  timeZone,
  onEdit,
  onDuplicate,
}: {
  entry: EntryDto;
  timeZone: string;
  onEdit: () => void;
  onDuplicate: () => void;
}) {
  const { t, i18n } = useTranslation();
  const remove = useDeleteEntry();
  const createTemplate = useCreateTemplate();
  const [confirming, setConfirming] = useState(false);
  const [naming, setNaming] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [saved, setSaved] = useState(false);

  const templateType = templateTypeSchema.safeParse(entry.type).data;
  const canTemplate = templateType && (entry.title || entry.ingredients.length > 0);

  const startNaming = () => {
    setTemplateName((entry.title ?? '').slice(0, 80));
    setSaved(false);
    createTemplate.reset();
    setNaming(true);
  };

  const saveTemplate = async (overwrite: boolean) => {
    if (!templateType || !templateName.trim()) return;
    try {
      await createTemplate.mutateAsync({
        name: templateName.trim(),
        type: templateType,
        title: entry.title,
        ingredientIds: entry.ingredients.map((ingredient) => ingredient.id),
        overwrite: overwrite || undefined,
      });
      setNaming(false);
      setSaved(true);
    } catch {
      return;
    }
  };

  const nameClash =
    createTemplate.error instanceof ApiError && createTemplate.error.code === 'template_exists';

  const allergens = [...new Set(entry.ingredients.flatMap((ingredient) => ingredient.allergens))];

  return (
    <li id={`entry-${entry.id}`} className="space-y-2 rounded-2xl bg-raised p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <time dateTime={entry.occurredAt} className="font-mono text-sm tabular-nums">
          {formatTime(entry.occurredAt, timeZone, i18n.language)}
        </time>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${typeColors[entry.type]}`}
        >
          {t(`tracking.types.${entry.type}`)}
        </span>
        {entry.title && <span className="font-medium">{entry.title}</span>}
        {entry.type === 'symptom' && entry.symptomType && (
          <span className="font-medium">
            {t(`tracking.symptoms.${entry.symptomType}`)}
            <span className="ml-2 font-normal text-fg/75">
              {t('tracking.severityValue', { value: entry.severity })}
            </span>
          </span>
        )}
        {entry.type === 'stool' && entry.bristol && (
          <span className="font-medium">
            {t('tracking.bristolType', { value: entry.bristol })}
            <span className="ml-2 font-normal text-fg/75">
              {t(`tracking.bristolDescriptions.${entry.bristol}`)}
            </span>
          </span>
        )}
        {entry.type === 'sleep' && entry.sleepMinutes && (
          <span className="font-medium">
            {t('tracking.sleepDuration', {
              hours: Math.floor(entry.sleepMinutes / 60),
              minutes: entry.sleepMinutes % 60,
            })}
            {entry.rating && (
              <span className="ml-2 font-normal text-fg/75">
                {t(`tracking.ratings.sleep.${entry.rating}`)}
              </span>
            )}
          </span>
        )}
        {entry.type === 'stress' && entry.rating && (
          <span className="font-medium">
            {t(`tracking.ratings.stress.${entry.rating}`)}
            <span className="ml-2 font-normal text-fg/75">
              {t('tracking.ratingValue', { value: entry.rating })}
            </span>
          </span>
        )}
      </div>

      {entry.ingredients.length > 0 && (
        <p className="text-sm text-fg/75">
          {entry.ingredients
            .map((ingredient) => ingredientName(ingredient, i18n.language))
            .sort((a, b) => a.localeCompare(b, i18n.language))
            .join(', ')}
        </p>
      )}
      {allergens.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <AllergenChips allergens={allergens} />
        </div>
      )}
      {entry.note && <p className="text-sm italic text-fg/75">{entry.note}</p>}

      <ErrorMessage error={remove.error} />
      {saved && (
        <p role="status" className="text-sm text-fg/75">
          {t('tracking.templateSaved')}
        </p>
      )}
      {naming ? (
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void saveTemplate(false);
          }}
          className="space-y-2 pt-1"
        >
          <ErrorMessage error={nameClash ? null : createTemplate.error} />
          {nameClash && (
            <TemplateNameClash
              name={createTemplate.variables?.name ?? templateName.trim()}
              pending={createTemplate.isPending}
              onOverwrite={() => void saveTemplate(true)}
              onDismiss={() => createTemplate.reset()}
            />
          )}
          <Field
            label={t('tracking.templateName')}
            required
            maxLength={80}
            value={templateName}
            onChange={(event) => setTemplateName(event.target.value)}
          />
          <div className="flex items-center gap-3 text-sm">
            <Button type="submit" disabled={createTemplate.isPending} className="px-3 py-1">
              {t('tracking.save')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setNaming(false)}
              className="px-3 py-1"
            >
              {t('tracking.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-3 pt-1 text-sm">
          {confirming ? (
            <>
              <span>{t('tracking.confirmDelete')}</span>
              <Button
                type="button"
                onClick={() => remove.mutate(entry.id)}
                disabled={remove.isPending}
                className="px-3 py-1"
              >
                {t('tracking.delete')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirming(false)}
                className="px-3 py-1"
              >
                {t('tracking.cancel')}
              </Button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onEdit}
                className="font-medium text-accent hover:underline"
              >
                {t('tracking.edit')}
              </button>
              {(entry.type === 'meal' || entry.type === 'drink') && (
                <button
                  type="button"
                  onClick={onDuplicate}
                  className="font-medium text-accent hover:underline"
                >
                  {t('tracking.duplicate')}
                </button>
              )}
              {canTemplate && (
                <button
                  type="button"
                  onClick={startNaming}
                  className="font-medium text-accent hover:underline"
                >
                  {t('tracking.saveAsTemplate')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="font-medium text-accent hover:underline"
              >
                {t('tracking.delete')}
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}
