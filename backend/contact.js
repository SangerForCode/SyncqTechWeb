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
    if (Number(request.headers.get('Content-Length')) > 16384) return reply({}, 413);
    let data;
    try {
      data = await request.json();
    } catch {
      return reply({ error: 'Invalid JSON' }, 400);
    }
    const details = {};
    for (const [key, limit] of Object.entries({ organizer: 120, event: 160, contact: 254, message: 1500 })) {
      const value = data?.[key] ?? (key === 'message' ? '' : null);
      if (typeof value !== 'string' || value.length > limit || (key !== 'message' && !value.trim())) {
        return reply({ error: 'Enter your name, event name and contact details within the field limits.' }, 400);
      }
      details[key] = value.trim();
    }
    const { organizer, event, contact, message } = details;
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    const phone = /^\+?[\d ()-]+$/.test(contact) && /^\d{7,15}$/.test(contact.replace(/\D/g, ''));
    if (!email && !phone) return reply({ error: 'Enter a valid email address or phone number.' }, 400);
    try {
      await env.DB.prepare(
        'INSERT INTO organizer_inquiries (organizer, event, contact, message) VALUES (?1, ?2, ?3, ?4)'
      ).bind(organizer, event, contact, message).run();
    } catch {
      return reply({ error: 'Could not save inquiry' }, 503);
    }
    return reply({ ok: true }, 201);
  }
};
