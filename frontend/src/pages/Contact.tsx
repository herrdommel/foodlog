import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useSendContact } from '../api/hooks.ts';
import { PublicLayout } from '../components/Layout.tsx';
import { Button, ErrorMessage, Field, Notice } from '../components/ui.tsx';

export function ContactPage() {
  const { t } = useTranslation();
  const send = useSendContact();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send.mutate({ name, email, message, website });
  };

  return (
    <PublicLayout>
      <h1 className="mb-2 text-2xl font-bold">{t('contact.title')}</h1>
      <p className="mb-6 text-sm text-fg/75">{t('contact.intro')}</p>
      {send.isSuccess ? (
        <Notice>{t('contact.sent')}</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <ErrorMessage error={send.error} />
          <Field
            label={t('common.name')}
            autoComplete="name"
            required
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Field
            label={t('common.email')}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <label className="block space-y-1">
            <span className="text-sm font-medium">{t('contact.message')}</span>
            <textarea
              rows={6}
              required
              minLength={10}
              maxLength={5000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              className="w-full rounded-lg border border-fg/20 bg-raised px-3 py-2 outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
          </label>
          <div aria-hidden="true" className="absolute -left-[10000px]">
            <Field
              label={t('contact.website')}
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>
          <p className="text-xs text-fg/75">{t('contact.privacy')}</p>
          <Button type="submit" disabled={send.isPending} className="w-full">
            {t('contact.send')}
          </Button>
        </form>
      )}
    </PublicLayout>
  );
}
