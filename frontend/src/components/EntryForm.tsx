import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MAX_SLEEP_MINUTES,
  SYMPTOM_TYPES,
  type EntryDto,
  type EntryInput,
  type EntryType,
  type IngredientDto,
  type SymptomType,
  type TemplateDto,
  utcToWallTime,
} from '@foodlog/shared';
import {
  useCreateEntry,
  useMe,
  useCreateTemplate,
  useTemplates,
  useUpdateEntry,
} from '../api/hooks.ts';
import { ApiError } from '../api/client.ts';
import { BarcodeLookup } from './BarcodeLookup.tsx';
import { IngredientPicker } from './IngredientPicker.tsx';
import { DescribeMeal } from './DescribeMeal.tsx';
import { PhotoRecognition } from './PhotoRecognition.tsx';
import { Select } from './Select.tsx';
import { TemplateChips } from './TemplateChips.tsx';
import { TemplateNameClash } from './TemplateNameClash.tsx';
import { ActionRow, Button, Card, ErrorMessage, Field } from './ui.tsx';

const TEMPLATE_TYPES: EntryType[] = ['meal', 'drink', 'medication'];

export function EntryForm({
  initial,
  copy = false,
  type,
  defaultTime,
  timeZone,
  onDone,
}: {
  initial?: EntryDto;
  copy?: boolean;
  type: EntryType;
  defaultTime: string;
  timeZone: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const create = useCreateEntry();
  const update = useUpdateEntry();
  const createTemplate = useCreateTemplate();
  const templates = useTemplates();
  const me = useMe();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    formRef.current?.scrollIntoView?.({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, []);

  const [time, setTime] = useState(
    initial && !copy ? utcToWallTime(new Date(initial.occurredAt), timeZone) : defaultTime,
  );
  const [title, setTitle] = useState(initial?.title ?? '');
  const [ingredients, setIngredients] = useState<IngredientDto[]>(initial?.ingredients ?? []);
  const [symptomType, setSymptomType] = useState<SymptomType>(initial?.symptomType ?? 'bloating');
  const [severity, setSeverity] = useState(initial?.severity ?? 3);
  const [bristol, setBristol] = useState(initial?.bristol ?? 4);
  const [sleepHours, setSleepHours] = useState(
    initial?.sleepMinutes ? String(initial.sleepMinutes / 60) : '7.5',
  );
  const [rating, setRating] = useState<number | null>(initial ? initial.rating : null);
  const [note, setNote] = useState(initial?.note ?? '');
  const [adding, setAdding] = useState(false);
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateQuery, setTemplateQuery] = useState('');
  const [createdId, setCreatedId] = useState<string | null>(null);

  const existingId = copy ? undefined : initial?.id;
  const mutation = existingId || createdId ? update : create;
  const canTemplate = TEMPLATE_TYPES.includes(type);
  const isFood = type === 'meal' || type === 'drink';
  const canScan = isFood && Boolean(me.data?.features.barcode_scan);
  const canPhoto = isFood && Boolean(me.data?.features.ai_analysis && me.data.features.ai_photo);

  const canDescribe =
    isFood && Boolean(me.data?.features.ai_analysis && me.data.features.ai_describe);

  const buildInput = (): EntryInput => {
    const base = { occurredAt: time, note: note.trim() || null };
    switch (type) {
      case 'meal':
      case 'drink':
        return {
          ...base,
          type,
          title: title.trim() || null,
          ingredientIds: ingredients.map((ingredient) => ingredient.id),
        };
      case 'symptom':
        return { ...base, type, symptomType, severity };
      case 'stool':
        return { ...base, type, bristol };
      case 'medication':
        return { ...base, type, title: title.trim() };
      case 'sleep':
        return {
          ...base,
          type,
          sleepMinutes: Math.min(MAX_SLEEP_MINUTES, Math.round(Number(sleepHours) * 60)),
          rating,
        };
      case 'stress':
        return { ...base, type, rating: rating ?? 3 };
    }
  };

  const wantsTemplate = saveTemplate && canTemplate && templateName.trim() !== '';
  const templateBody = () => ({
    name: templateName.trim(),
    type: type as TemplateDto['type'],
    title: title.trim() || null,
    ingredientIds: ingredients.map((ingredient) => ingredient.id),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (adding) return;
    const body = buildInput();
    try {
      const entryId = existingId ?? createdId;
      if (entryId) await update.mutateAsync({ id: entryId, body });
      else setCreatedId((await create.mutateAsync(body)).id);
      if (wantsTemplate) await createTemplate.mutateAsync(templateBody());
      onDone();
    } catch {
      return;
    }
  };

  const overwriteTemplate = async () => {
    try {
      await createTemplate.mutateAsync({ ...templateBody(), overwrite: true });
      onDone();
    } catch {
      return;
    }
  };

  const applyTemplate = (template: TemplateDto) => {
    setTitle(template.title ?? '');
    setTemplateQuery('');
    setIngredients(template.ingredients);
  };

  const matchingTemplates = (templates.data ?? []).filter((template) => template.type === type);
  const nameClash =
    createTemplate.error instanceof ApiError && createTemplate.error.code === 'template_exists';
  const error = mutation.error ?? (nameClash ? null : createTemplate.error);

  return (
    <Card>
      <form
        ref={formRef}
        onSubmit={submit}
        className="scroll-mt-4 space-y-4"
        aria-label={t('tracking.addEntry')}
      >
        <ErrorMessage error={error} />
        {nameClash && (
          <TemplateNameClash
            name={createTemplate.variables?.name ?? templateName.trim()}
            pending={createTemplate.isPending}
            onOverwrite={() => void overwriteTemplate()}
            onDismiss={() => createTemplate.reset()}
          />
        )}
        <Field
          label={type === 'sleep' ? t('tracking.wakeTime') : t('tracking.time')}
          type="datetime-local"
          required
          value={time}
          onChange={(event) => setTime(event.target.value)}
        />

        {canTemplate && matchingTemplates.length > 0 && (
          <TemplateChips
            templates={matchingTemplates}
            query={templateQuery}
            onUse={applyTemplate}
          />
        )}

        {(isFood || type === 'medication') && (
          <Field
            label={
              type === 'medication' ? t('tracking.medicationName') : t('tracking.titleOptional')
            }
            required={type === 'medication'}
            maxLength={120}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setTemplateQuery(event.target.value);
            }}
          />
        )}

        {(canScan || canPhoto || canDescribe) && (
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
            {canScan && (
              <BarcodeLookup
                onBusyChange={setAdding}
                onAdd={(added, productName) => {
                  const known = new Set(ingredients.map((ingredient) => ingredient.id));
                  setIngredients([...ingredients, ...added.filter((item) => !known.has(item.id))]);
                  if (!title.trim() && productName) setTitle(productName.slice(0, 120));
                }}
              />
            )}
            {canPhoto && (
              <PhotoRecognition
                onBusyChange={setAdding}
                onAdd={(added) => {
                  const known = new Set(ingredients.map((ingredient) => ingredient.id));
                  setIngredients([...ingredients, ...added.filter((item) => !known.has(item.id))]);
                }}
              />
            )}
            {canDescribe && (
              <DescribeMeal
                onBusyChange={setAdding}
                onAdd={(added) => {
                  const known = new Set(ingredients.map((ingredient) => ingredient.id));
                  setIngredients([...ingredients, ...added.filter((item) => !known.has(item.id))]);
                }}
              />
            )}
          </div>
        )}

        {isFood && <IngredientPicker selected={ingredients} onChange={setIngredients} />}

        {type === 'symptom' && (
          <>
            <Select
              label={t('tracking.symptomType')}
              value={symptomType}
              onChange={setSymptomType}
              options={SYMPTOM_TYPES.map((value) => ({
                value,
                label: t(`tracking.symptoms.${value}`),
              }))}
            />
            <div className="space-y-1">
              <label htmlFor="severity" className="block text-sm font-medium">
                {t('tracking.severity')}
              </label>
              <input
                id="severity"
                type="range"
                min={0}
                max={10}
                step={1}
                value={severity}
                aria-valuetext={t('tracking.severityValue', { value: severity })}
                onChange={(event) => setSeverity(Number(event.target.value))}
                className="w-full accent-brand"
              />
              <p className="text-sm text-fg/75">
                {t('tracking.severityValue', { value: severity })}
              </p>
            </div>
          </>
        )}

        {type === 'stool' && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t('tracking.bristol')}</legend>
            {[1, 2, 3, 4, 5, 6, 7].map((value) => (
              <label
                key={value}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-fg/10 px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-accent/10"
              >
                <input
                  type="radio"
                  name="bristol"
                  value={value}
                  checked={bristol === value}
                  onChange={() => setBristol(value)}
                  className="mt-1"
                />
                <span className="text-sm">
                  <span className="font-medium">{t('tracking.bristolType', { value })}</span>
                  {': '}
                  {t(`tracking.bristolDescriptions.${value}`)}
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {type === 'sleep' && (
          <Field
            label={t('tracking.sleepHours')}
            type="number"
            required
            min={0.25}
            max={MAX_SLEEP_MINUTES / 60}
            step={0.25}
            value={sleepHours}
            onChange={(event) => setSleepHours(event.target.value)}
          />
        )}

        {(type === 'sleep' || type === 'stress') && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              {type === 'sleep' ? t('tracking.sleepQuality') : t('tracking.stressLevel')}
            </legend>
            {type === 'sleep' && (
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-fg/10 px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-accent/10">
                <input
                  type="radio"
                  name="rating"
                  checked={rating === null}
                  onChange={() => setRating(null)}
                />
                <span className="text-sm">{t('tracking.notRated')}</span>
              </label>
            )}
            {[1, 2, 3, 4, 5].map((value) => (
              <label
                key={value}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-fg/10 px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-accent/10"
              >
                <input
                  type="radio"
                  name="rating"
                  value={value}
                  checked={(rating ?? (type === 'stress' ? 3 : null)) === value}
                  onChange={() => setRating(value)}
                />
                <span className="text-sm">
                  <span className="font-medium">{value}</span>
                  {': '}
                  {t(`tracking.ratings.${type}.${value}`)}
                </span>
              </label>
            ))}
          </fieldset>
        )}

        <label className="block space-y-1">
          <span className="text-sm font-medium">{t('tracking.note')}</span>
          <textarea
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="w-full rounded-lg border border-fg/20 bg-raised px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
          />
        </label>

        {canTemplate && (
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={saveTemplate}
                onChange={(event) => setSaveTemplate(event.target.checked)}
              />
              {t('tracking.saveAsTemplate')}
            </label>
            {saveTemplate && (
              <Field
                label={t('tracking.templateName')}
                required
                maxLength={80}
                value={templateName}
                onChange={(event) => setTemplateName(event.target.value)}
              />
            )}
          </div>
        )}

        <ActionRow columns={2}>
          <Button type="submit" disabled={mutation.isPending || adding}>
            {t('tracking.save')}
          </Button>
          <Button type="button" variant="secondary" onClick={onDone}>
            {t('tracking.cancel')}
          </Button>
        </ActionRow>
      </form>
    </Card>
  );
}
