import { REMINDER_MAX_STREAK, type Locale } from '@foodlog/shared';
import type { MailMessage } from './mail.ts';

type TemplateKey =
  | 'verifyEmail'
  | 'resetPassword'
  | 'changeEmail'
  | 'approveEmailChange'
  | 'accountExists'
  | 'invite'
  | 'reminder';

interface Params {
  name?: string;
  url: string;
  newEmail?: string;
  settingsUrl?: string;
  last?: boolean;
}

const templates: Record<
  Locale,
  Record<TemplateKey, (params: Params) => { subject: string; text: string }>
> = {
  de: {
    verifyEmail: ({ name, url }) => ({
      subject: 'Foodlog I/O: E-Mail-Adresse bestätigen',
      text: `Hallo ${name},\n\nbitte bestätige deine E-Mail-Adresse:\n${url}\n\nDer Link ist 24 Stunden gültig. Wenn du dich nicht registriert hast, kannst du diese Nachricht ignorieren.`,
    }),
    resetPassword: ({ name, url }) => ({
      subject: 'Foodlog I/O: Passwort zurücksetzen',
      text: `Hallo ${name},\n\nüber diesen Link kannst du ein neues Passwort setzen:\n${url}\n\nDer Link ist 1 Stunde gültig. Wenn du das nicht angefordert hast, kannst du diese Nachricht ignorieren.`,
    }),
    changeEmail: ({ name, url }) => ({
      subject: 'Foodlog I/O: Neue E-Mail-Adresse bestätigen',
      text: `Hallo ${name},\n\nbitte bestätige deine neue E-Mail-Adresse:\n${url}\n\nDer Link ist 24 Stunden gültig. Wenn du das nicht angefordert hast, kannst du diese Nachricht ignorieren.`,
    }),
    approveEmailChange: ({ name, url, newEmail }) => ({
      subject: 'Foodlog I/O: Änderung der E-Mail-Adresse bestätigen',
      text: `Hallo ${name},\n\njemand möchte die E-Mail-Adresse deines Kontos auf ${newEmail} ändern. Wenn du das warst, bestätige es hier:\n${url}\n\nDer Link ist 24 Stunden gültig. Wenn du das nicht warst, ignoriere diese Nachricht und melde dich ab allen Geräten ab, indem du dein Passwort zurücksetzt.`,
    }),
    accountExists: ({ name, url }) => ({
      subject: 'Foodlog I/O: Du hast bereits ein Konto',
      text: `Hallo ${name},\n\nfür diese E-Mail-Adresse existiert bereits ein Konto. Falls du dein Passwort vergessen hast, kannst du es hier zurücksetzen:\n${url}`,
    }),
    invite: ({ url }) => ({
      subject: 'Foodlog I/O: Einladung',
      text: `Du wurdest zu Foodlog I/O eingeladen. Hier kannst du dich registrieren:\n${url}`,
    }),
    reminder: ({ name, url, settingsUrl, last }) => ({
      subject: 'Foodlog I/O: Erinnerung an deinen Eintrag',
      text: `Hallo ${name},\n\nfür heute fehlt noch ein Eintrag in deinem Foodlog:\n${url}\n\n${
        last
          ? `Das war die letzte Erinnerung. Du hast ${REMINDER_MAX_STREAK} Mal in Folge keinen Eintrag gemacht, deshalb haben wir die Erinnerung ausgeschaltet. Du kannst sie in deinem Profil wieder einschalten:`
          : 'Diese Erinnerung kannst du jederzeit in deinem Profil ausschalten:'
      }\n${settingsUrl}`,
    }),
  },
  en: {
    verifyEmail: ({ name, url }) => ({
      subject: 'Foodlog I/O: confirm your email address',
      text: `Hi ${name},\n\nplease confirm your email address:\n${url}\n\nThe link is valid for 24 hours. If you did not sign up, you can ignore this message.`,
    }),
    resetPassword: ({ name, url }) => ({
      subject: 'Foodlog I/O: reset your password',
      text: `Hi ${name},\n\nuse this link to set a new password:\n${url}\n\nThe link is valid for 1 hour. If you did not request this, you can ignore this message.`,
    }),
    changeEmail: ({ name, url }) => ({
      subject: 'Foodlog I/O: confirm your new email address',
      text: `Hi ${name},\n\nplease confirm your new email address:\n${url}\n\nThe link is valid for 24 hours. If you did not request this, you can ignore this message.`,
    }),
    approveEmailChange: ({ name, url, newEmail }) => ({
      subject: 'Foodlog I/O: approve the change of your email address',
      text: `Hi ${name},\n\nsomeone wants to change the email address of your account to ${newEmail}. If that was you, approve it here:\n${url}\n\nThe link is valid for 24 hours. If it was not you, ignore this message and sign out everywhere by resetting your password.`,
    }),
    accountExists: ({ name, url }) => ({
      subject: 'Foodlog I/O: you already have an account',
      text: `Hi ${name},\n\nan account already exists for this email address. If you forgot your password, you can reset it here:\n${url}`,
    }),
    invite: ({ url }) => ({
      subject: 'Foodlog I/O: invitation',
      text: `You have been invited to Foodlog I/O. Register here:\n${url}`,
    }),
    reminder: ({ name, url, settingsUrl, last }) => ({
      subject: 'Foodlog I/O: reminder to log your day',
      text: `Hi ${name},\n\nyour Foodlog has no entry for today yet:\n${url}\n\n${
        last
          ? `This was the last reminder. You have not logged anything for ${REMINDER_MAX_STREAK} reminders in a row, so we turned the reminder off. You can turn it back on in your profile:`
          : 'You can turn this reminder off in your profile at any time:'
      }\n${settingsUrl}`,
    }),
  },
};

export function renderMail(
  key: TemplateKey,
  locale: Locale,
  to: string,
  params: Params,
): MailMessage {
  return { to, ...templates[locale][key](params) };
}
