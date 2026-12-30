const crypto = require('crypto');

const ALLOWED_DELIVERY_STATUSES = new Set(['Out for Delivery', 'Delivered']);

function getConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const deliverySecret = process.env.DELIVERY_SECRET || process.env.ADMIN_SECRET || '';
  if (!url || !key || !deliverySecret) return null;
  return { url, key, deliverySecret };
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function supabaseHeaders(key, extra = {}) {
  return {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    ...extra
  };
}

function extractRiderName(notes) {
  if (!notes) return '';
  const match = String(notes).match(/\[Rider:\s*([^\]]+)\]/i);
  return match ? match[1].trim() : '';
}

function attachRiderTag(notes, riderName) {
  const cleanName = String(riderName || '').trim().slice(0, 40);
  const base = String(notes || '').replace(/\s*\[Rider:\s*[^\]]+\]/gi, '').trim();
  if (!cleanName) return base;
  return base ? `${base} [Rider: ${cleanName}]` : `[Rider: ${cleanName}]`;
}

module.exports = async function handler(req, res) {
  const cfg = getConfig();
  if (!cfg) {
    return res.status(500).json({
      ok: false,
      error: 'Missing environment variables. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and DELIVERY_SECRET (or ADMIN_SECRET) in Vercel.'
    });
  }

  const provided = req.headers['x-delivery-secret'] || '';
  if (!safeEqual(provided, cfg.deliverySecret)) {
    return res.status(401).json({ ok: false, error: 'Invalid rider password.' });
  }

  // GET /api/delivery/orders
  if (req.method === 'GET') {
    try {
      const qs = new URLSearchParams({
        select: 'order_code,customer_name,customer_phone,delivery_address,maps_url,notes,items,total,payment_method,status,eta,created_at,updated_at',
        order_type: 'eq.delivery',
        status: 'in.(Order Received,Preparing,Ready for Pickup,Out for Delivery,Delivered)',
        order: 'created_at.desc',
        limit: '50'
      });

      const dbRes = await fetch(`${cfg.url}/rest/v1/orders?${qs.toString()}`, {
        headers: supabaseHeaders(cfg.key)
      });
      if (!dbRes.ok) {
        const errText = await dbRes.text();
        return res.status(502).json({ ok: false, error: `Database query failed: ${errText.slice(0, 120)}` });
      }
      const rows = await dbRes.json();

      const orders = rows.map(row => ({
        orderCode: row.order_code,
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        deliveryAddress: row.delivery_address,
        mapsUrl: row.maps_url,
        notes: row.notes,
        riderName: extractRiderName(row.notes),
        items: row.items || [],
        total: row.total,
        paymentMethod: row.payment_method,
        status: row.status,
        eta: row.eta,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));

      return res.status(200).json({ ok: true, orders });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Failed to load delivery orders.' });
    }
  }

  // PATCH /api/delivery/orders  { orderCode, status, riderName }
  if (req.method === 'PATCH') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = null; }
    }
    const orderCode = String((body && body.orderCode) || '').trim();
    const status = String((body && body.status) || '').trim();
    const riderName = String((body && body.riderName) || '').trim().slice(0, 40);

    if (!orderCode) return res.status(400).json({ ok: false, error: 'Missing orderCode.' });
    if (!ALLOWED_DELIVERY_STATUSES.has(status)) {
      return res.status(400).json({ ok: false, error: 'Riders can only set Out for Delivery or Delivered.' });
    }

    try {
      const findQs = new URLSearchParams({
        order_code: `eq.${orderCode}`,
        order_type: 'eq.delivery',
        select: 'order_code,notes'
      });
      const findRes = await fetch(`${cfg.url}/rest/v1/orders?${findQs.toString()}`, {
        headers: supabaseHeaders(cfg.key)
      });
      if (!findRes.ok) {
        return res.status(502).json({ ok: false, error: 'Could not look up delivery order.' });
      }
      const found = await findRes.json();
      if (!found.length) {
        return res.status(404).json({ ok: false, error: `Delivery order ${orderCode} not found.` });
      }

      const patch = {
        status,
        notes: attachRiderTag(found[0].notes, riderName)
      };

      const patchQs = new URLSearchParams({ order_code: `eq.${orderCode}` });
      const dbRes = await fetch(`${cfg.url}/rest/v1/orders?${patchQs.toString()}`, {
        method: 'PATCH',
        headers: supabaseHeaders(cfg.key, {
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        }),
        body: JSON.stringify(patch)
      });
      if (!dbRes.ok) {
        return res.status(502).json({ ok: false, error: 'Could not update delivery order.' });
      }
      const updated = await dbRes.json();
      return res.status(200).json({
        ok: true,
        order: {
          orderCode: updated[0].order_code,
          status: updated[0].status,
          riderName: extractRiderName(updated[0].notes),
          updatedAt: updated[0].updated_at
        }
      });
    } catch (_) {
      return res.status(500).json({ ok: false, error: 'Failed to update delivery order.' });
    }
  }

  res.setHeader('Allow', 'GET, PATCH');
  return res.status(405).json({ ok: false, error: 'Method not allowed.' });
};
