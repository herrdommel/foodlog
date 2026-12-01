import { useState } from 'react';
import { IconTrash } from '@tabler/icons-react';
import { Trans, useTranslation } from 'react-i18next';
import type { TemplateDto } from '@foodlog/shared';
import { useDeleteTemplate } from '../api/hooks.ts';
import { Button, ErrorMessage } from './ui.tsx';

const COLLAPSED_COUNT = 6;

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

export function TemplateChips({
  templates,
  query,
  onUse,
}: {
  templates: TemplateDto[];
  query: string;
  onUse: (template: TemplateDto) => void;
}) {
  const { t } = useTranslation();
  const remove = useDeleteTemplate();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [managing, setManaging] = useState(false);

  const needle = plain(query.trim());
  const matching = needle
    ? templates.filter((template) =>
        plain(`${template.name} ${template.title ?? ''}`).includes(needle),
      )
    : templates;
  const collapsible = !needle && matching.length > COLLAPSED_COUNT;
  const visible = collapsible && !expanded ? matching.slice(0, COLLAPSED_COUNT) : matching;
  if (matching.length === 0) return null;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{t('tracking.templates')}</p>
        <button
          type="button"
          aria-pressed={managing}
          onClick={() => {
            setManaging(!managing);
            setConfirming(null);
          }}
          className="text-sm font-medium text-accent hover:underline"
        >
          {managing ? t('tracking.doneManagingTemplates') : t('tracking.manageTemplates')}
        </button>
      </div>
      <ErrorMessage error={remove.error} />
      <ul className="flex flex-wrap gap-2">
        {visible.map((template) =>
          confirming === template.id ? (
            <li
              key={template.id}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-fg/20 px-3 py-1.5 text-sm"
            >
              <span>
                <Trans
                  i18nKey="tracking.confirmDeleteTemplate"
                  components={{ name: <strong>{template.name}</strong> }}
                />
              </span>
              <Button
                type="button"
                disabled={remove.isPending}
                className="px-3 py-1"
                onClick={() => remove.mutate(template.id, { onSettled: () => setConfirming(null) })}
              >
                {t('tracking.delete')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="px-3 py-1"
                onClick={() => setConfirming(null)}
              >
                {t('tracking.cancel')}
              </Button>
            </li>
          ) : (
            <li
              key={template.id}
              className="flex max-w-full items-center rounded-full border border-fg/20 text-sm"
            >
              <button
                type="button"
                aria-label={t('tracking.useTemplate', { name: template.name })}
                onClick={() => onUse(template)}
                className={`min-w-0 truncate py-1.5 hover:bg-fg/5 ${managing ? 'rounded-l-full pl-3 pr-2' : 'rounded-full px-3'}`}
              >
                {template.name}
              </button>
              {managing && (
                <button
                  type="button"
                  aria-label={t('tracking.deleteTemplate', { name: template.name })}
                  onClick={() => setConfirming(template.id)}
                  className="rounded-r-full border-l border-fg/20 py-1.5 pl-2 pr-3 hover:bg-fg/5"
                >
                  <IconTrash size={14} aria-hidden="true" />
                </button>
              )}
            </li>
          ),
        )}
      </ul>
      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="text-sm font-medium text-accent hover:underline"
        >
          {expanded
            ? t('tracking.showFewerTemplates')
            : t('tracking.showAllTemplates', { count: matching.length })}
        </button>
      )}
    </div>
  );
}
