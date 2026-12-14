// Saves a program so it can be re-opened from an emailed link, and loads it back.
// Storage: private Vercel Blob store connected to this project (OIDC or BLOB_READ_WRITE_TOKEN).
// POST { plan, A, name, email, session_id? }  -> { id, email }
//   with session_id: payment is verified with Stripe first; the saved copy is marked paid.
//   without:        saved as a free preview (kept 60 days).
// GET ?id=...                                  -> { plan, A, name, paid }
const crypto = require('crypto');
const { put, get, head } = require('@vercel/blob');

const ID_RE = /^[pv]_[A-Za-z0-9_-]{20,60}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const SID_RE = /^cs_(live|test)_[A-Za-z0-9]{10,200}$/;
const hits = new Map();

function limited(ip) {
  const now = Date.now();
  const a = (hits.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return a.length > 12;
}

async function verifyPaid(sid) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('config');
  const r = await fetch('https://api.stripe.com/v1/checkout/sessions/' + sid, {
    headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(10000),
  });
  const s = await r.json();
  if (!r.ok) return { paid: false };
  const live = key.startsWith('sk_live_') || key.startsWith('rk_live_');
  const paid = (live ? s.livemode === true : s.livemode === false) && s.mode === 'payment' && s.status === 'complete' &&
    (s.payment_status === 'paid' || s.payment_status === 'no_payment_required');
  return { paid, email: (s.customer_details && s.customer_details.email) || s.customer_email || '' };
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  return {};
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const id = String((req.query && req.query.id) || '');
      if (!ID_RE.test(id)) return res.status(400).json({ error: 'Invalid link' });
      const r = await get('programs/' + id + '.json', { access: 'private' });
      if (!r || r.statusCode !== 200 || !r.stream) return res.status(404).json({ error: 'This program link has expired or does not exist.' });
      const rec = JSON.parse(await new Response(r.stream).text());
      return res.status(200).json({ plan: rec.plan, A: rec.A || {}, name: rec.name || '', paid: !!rec.paid });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const b = await readBody(req);
    const plan = typeof b.plan === 'string' ? b.plan : '';
    if (plan.length < 100 || plan.length > 600000) return res.status(400).json({ error: 'Missing program' });
    let A = b.A && typeof b.A === 'object' && !Array.isArray(b.A) ? b.A : {};
    if (JSON.stringify(A).length > 12000) A = {};
    const name = String(b.name || '').trim().slice(0, 60);
    let email = String(b.email || '').trim().slice(0, 254);
    const sid = String(b.session_id || '');

    let id, paid = false, ttlDays;
    if (sid) {
      if (!SID_RE.test(sid)) return res.status(400).json({ error: 'Invalid session' });
      const v = await verifyPaid(sid);
      if (!v.paid) return res.status(402).json({ error: 'Payment not confirmed' });
      paid = true; ttlDays = 365;
      if (!EMAIL_RE.test(email) && EMAIL_RE.test(v.email || '')) email = v.email;
      id = 'p_' + crypto.createHash('sha256').update('mt-program:' + sid).digest('base64url').slice(0, 32);
      const existing = await head('programs/' + id + '.json', { access: 'private' }).catch(() => null);
      if (existing) return res.status(200).json({ id, email, existed: true });
    } else {
      if (limited(ip)) return res.status(429).json({ error: 'Too many requests. Please try again in a few minutes.' });
      if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
      id = 'v_' + crypto.randomBytes(24).toString('base64url');
      ttlDays = 60;
    }

    const rec = { plan, A, name, email, paid, session_id: sid || undefined, created: new Date().toISOString() };
    await put('programs/' + id + '.json', JSON.stringify(rec), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: paid, ttlDays,
    });
    return res.status(200).json({ id, email });
  } catch (e) {
    console.error('program store error:', e && e.name);
    return res.status(500).json({ error: 'Could not save your program right now.' });
  }
};
