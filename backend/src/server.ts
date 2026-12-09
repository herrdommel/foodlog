import { buildApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createDb } from './db/client.ts';
import { createSmtpMailer } from './services/mail.ts';
import { runReminders } from './services/reminders.ts';
import { runRetention } from './services/retention.ts';
import { startJob } from './lib/job.ts';
import { HOUR } from './lib/time.ts';

const config = loadConfig();
const { db, pool } = createDb(config.DATABASE_URL);
const mailer = createSmtpMailer(config);
const app = await buildApp({ config, db, mailer });

const stopRetention = startJob({
  run: async () => {
    const result = await runRetention(db);
    app.log.info({ retention: result }, 'retention run finished');
  },
  onError: (error) => app.log.error(error, 'retention run failed'),
});

const stopReminders = startJob({
  run: async () => {
    const result = await runReminders({ db, mailer, config, log: app.log });
    app.log.info({ reminders: result }, 'reminder run finished');
  },
  onError: (error) => app.log.error(error, 'reminder run failed'),
  startDelayMs: 2 * 60_000,
  intervalMs: HOUR,
});

const shutdown = async () => {
  stopRetention();
  stopReminders();
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

await app.listen({ port: config.PORT, host: config.HOST });
