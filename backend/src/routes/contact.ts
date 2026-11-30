import type { FastifyInstance } from 'fastify';
import { contactSchema } from '@foodlog/shared';
import type { AppDeps } from '../app.ts';
import { AppError, parseBody } from '../lib/errors.ts';

const limited = { rateLimit: { max: 5, timeWindow: '10 minutes' } };

export async function contactRoutes(app: FastifyInstance, { config, mailer }: AppDeps) {
  app.post('/api/contact', { config: limited }, async (request, reply) => {
    if (!config.CONTACT_TO) {
      throw new AppError(404, 'contact_unavailable', 'The contact form is not available');
    }
    const body = parseBody(contactSchema, request.body);
    if (body.website) return reply.status(202).send({ status: 'ok' });
    try {
      await mailer.send({
        to: config.CONTACT_TO,
        replyTo: body.email,
        subject: 'Foodlog I/O: contact form',
        text: `Name: ${body.name}\nEmail: ${body.email}\n\n${body.message}`,
      });
    } catch (error) {
      request.log.error(error, 'failed to send contact mail');
      throw new AppError(502, 'mail_failed', 'The message could not be sent');
    }
    return reply.status(202).send({ status: 'ok' });
  });
}
