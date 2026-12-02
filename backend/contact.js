const ALERT_RECIPIENTS = ['abhinav@syncqtech.com', 'ayush@syncqtech.com'];

function reply(body, status) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname !== '/api/contact') return reply({}, 404);
    if (request.method !== 'POST') return reply({ error: 'POST required' }, 405);
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
      return reply({ error: 'Send JSON' }, 415);
    }
    if (Number(request.headers.get('Content-Length')) > 16384) return reply({}, 413);
    try {
      const [, admitted] = await env.DB.batch([
        env.DB.prepare('DELETE FROM contact_attempts WHERE created_at <= unixepoch() - 3600'),
        env.DB.prepare(`
          INSERT INTO contact_attempts (created_at)
          SELECT unixepoch() WHERE (SELECT COUNT(*) FROM contact_attempts) < 30
        `)
      ]);
      if (!admitted.meta.changes) {
        return Response.json({ error: 'Too many submissions. Please try again later.' }, {
          status: 429, headers: { 'Cache-Control': 'no-store' }
        });
      }
    } catch {
      return reply({ error: 'Could not process inquiry' }, 503);
    }
    let data;
    try {
      data = await request.json();
    } catch {
      return reply({ error: 'Invalid JSON' }, 400);
    }
    const contact = typeof data?.contact === 'string' ? data.contact.trim() : '';
    if (contact.length > 254) return reply({ error: 'Contact details are too long.' }, 400);
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    const phone = /^\+?[\d ()-]+$/.test(contact) && /^\d{7,15}$/.test(contact.replace(/\D/g, ''));
    if (!email && !phone) return reply({ error: 'Enter a valid email address or phone number.' }, 400);
    try {
      const normalized = email ? contact.toLowerCase() : contact.replace(/[^+0-9]/g, '');
      const saved = await env.DB.prepare(`
        INSERT INTO organizer_inquiries (organizer, event, contact)
        SELECT '', '', ?1
        WHERE NOT EXISTS (
          SELECT 1 FROM organizer_inquiries WHERE contact = ?1 COLLATE NOCASE
        )
      `).bind(normalized).run();
      if (saved.meta.changes) {
        ctx.waitUntil(env.CONTACT_ALERTS.send({
          from: env.CONTACT_ALERT_FROM,
          to: ALERT_RECIPIENTS,
          subject: 'New SyncQ Events inquiry',
          text: 'Someone submitted the SyncQ Events contact form.\n\nEmail or phone: ' + contact
        }).catch((error) => {
          console.error('Contact alert delivery failed', saved.meta.last_row_id, error.code ?? error.name);
        }));
      }
    } catch {
      return reply({ error: 'Could not save inquiry' }, 503);
    }
    return reply({ ok: true }, 201);
  }
};
