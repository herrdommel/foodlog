import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { type Allergen } from '@foodlog/shared';
import { useAiSettings, useDetectAllergens, useMe } from '../api/hooks.ts';
import { Button, ErrorMessage, Notice } from './ui.tsx';

export function DetectAllergens({
  name,
  value,
  onChange,
}: {
  name: string;
  value: Allergen[];
  onChange: (allergens: Allergen[]) => void;
}) {
  const { t } = useTranslation();
  const me = useMe();
  const enabled = Boolean(me.data?.features.ai_analysis && me.data.features.ai_allergens);
  const settings = useAiSettings(enabled);
  const detect = useDetectAllergens();
  const [missing, setMissing] = useState(false);
  const [found, setFound] = useState<Allergen[] | null>(null);

  if (!enabled) return null;

  const data = settings.data;
  const ready = Boolean(data?.provider && data.model && data.allergensConsent.given);
  const trimmed = name.trim();

  const run = () => {
    if (!ready) {
      setMissing(true);
      return;
    }
    setMissing(false);
    detect.mutate(trimmed, {
      onSuccess: (result) => {
        setFound(result.allergens);
        onChange([...new Set([...value, ...result.allergens])]);
      },
    });
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        disabled={trimmed.length < 2 || detect.isPending}
        onClick={run}
        className="w-full sm:w-auto"
      >
        {detect.isPending ? t('detectAllergens.working') : t('detectAllergens.button')}
      </Button>
      {data && ready && (
        <p className="text-sm text-fg/75">
          {t('detectAllergens.sendNote', {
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
      {found && !detect.isPending && (
        <p role="status" className="text-sm text-fg/75">
          {found.length > 0 ? t('detectAllergens.guess') : t('detectAllergens.none')}
        </p>
      )}
    </div>
  );
}
