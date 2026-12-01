import { Trans, useTranslation } from 'react-i18next';
import { Button } from './ui.tsx';

export function TemplateNameClash({
  name,
  pending,
  onOverwrite,
  onDismiss,
}: {
  name: string;
  pending: boolean;
  onOverwrite: () => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="space-y-2 rounded-lg bg-coral/15 px-3 py-2 text-sm">
      <p>
        <Trans i18nKey="tracking.templateExists" components={{ name: <strong>{name}</strong> }} />
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={pending} onClick={onOverwrite} className="px-3 py-1">
          {t('tracking.overwriteTemplate')}
        </Button>
        <Button type="button" variant="secondary" onClick={onDismiss} className="px-3 py-1">
          {t('tracking.otherTemplateName')}
        </Button>
      </div>
    </div>
  );
}
