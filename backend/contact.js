function reply(body, status) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/contact') return reply({}, 404);
    if (request.method !== 'POST') return reply({ error: 'POST required' }, 405);
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
      return reply({ error: 'Send JSON' }, 415);
    }
    const { success } = await env.CONTACT_LIMIT.limit({ key: 'contact-submissions' });
    if (!success) {
      return Response.json({ error: 'Too many submissions. Please try again in a minute.' }, {
        status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' }
      });
    }
    if (Number(request.headers.get('Content-Length')) > 16384) return reply({}, 413);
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
      await env.DB.prepare(`
        INSERT INTO organizer_inquiries (organizer, event, contact)
        SELECT '', '', ?1
        WHERE NOT EXISTS (
          SELECT 1 FROM organizer_inquiries WHERE contact = ?1 COLLATE NOCASE
        )
      `).bind(normalized).run();
    } catch {
      return reply({ error: 'Could not save inquiry' }, 503);
    }
    return reply({ ok: true }, 201);
  }
};
