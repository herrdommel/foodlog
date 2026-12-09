import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { MEAL_DESCRIPTION_MAX, type IngredientDto } from '@foodlog/shared';
import { useAiSettings, useDescribeMeal } from '../api/hooks.ts';
import { IngredientSuggestions } from './IngredientSuggestions.tsx';
import { Button, ErrorMessage, Notice } from './ui.tsx';

export function DescribeMeal({
  onAdd,
  onBusyChange,
}: {
  onAdd: (ingredients: IngredientDto[]) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { t } = useTranslation();
  const settings = useAiSettings();
  const describe = useDescribeMeal();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  const reset = () => {
    setOpen(false);
    setText('');
    describe.reset();
  };

  if (!open) {
    return (
      <Button
        type="button"
        variant="secondary"
        onClick={() => setOpen(true)}
        className="w-full sm:w-auto"
      >
        {t('describe.open')}
      </Button>
    );
  }

  const data = settings.data;
  const ready = Boolean(data?.provider && data.model && data.describeConsent.given);
  const canSend = text.trim().length >= 3 && !describe.isPending;

  return (
    <section
      aria-label={t('describe.title')}
      className="w-full space-y-3 rounded-lg border border-fg/15 p-3"
    >
      <h3 className="text-sm font-semibold">{t('describe.title')}</h3>
      <ErrorMessage error={settings.error} />
      {data && !ready && (
        <Notice>
          {t('describe.notReady')}{' '}
          <Link to="/ai" className="underline">
            {t('describe.setup')}
          </Link>
        </Notice>
      )}
      {data && ready && !describe.data && (
        <div className="space-y-2">
          <label className="block space-y-1">
            <span className="text-sm font-medium">{t('describe.label')}</span>
            <textarea
              rows={3}
              maxLength={MEAL_DESCRIPTION_MAX}
              value={text}
              placeholder={t('describe.placeholder')}
              onChange={(event) => setText(event.target.value)}
              className="w-full rounded-lg border border-fg/20 bg-raised px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
          </label>
          <p className="text-sm text-fg/75">
            {t('describe.sendNote', {
              provider: t(`ai.provider.${data.provider}`),
              model: data.model,
            })}
          </p>
          <ErrorMessage error={describe.error} />
          <Button type="button" disabled={!canSend} onClick={() => describe.mutate(text.trim())}>
            {describe.isPending ? t('describe.working') : t('describe.analyse')}
          </Button>
        </div>
      )}
      {describe.data && (
        <>
          <p className="text-sm text-fg/75">{t('describe.guess')}</p>
          <IngredientSuggestions
            suggestions={describe.data.suggestions}
            onAdd={(ingredients) => {
              onAdd(ingredients);
              reset();
            }}
            onCancel={reset}
            onBusyChange={onBusyChange}
          />
        </>
      )}
      {!describe.data && (
        <Button type="button" variant="secondary" onClick={reset} className="w-full sm:w-auto">
          {t('tracking.cancel')}
        </Button>
      )}
    </section>
  );
}
