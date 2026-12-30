const crypto = require('crypto');

const ALLOWED_STATUSES = new Set([
  'Order Received',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled'
]);

function getConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const adminSecret = process.env.ADMIN_SECRET || '';
  if (!url || !key || !adminSecret) return null;
  return { url, key, adminSecret };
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

async function createSignedUrl(cfg, filePath) {
  if (!filePath) return null;
  try {
    const res = await fetch(`${cfg.url}/storage/v1/object/sign/payment-proofs/${filePath}`, {
      method: 'POST',
      headers: supabaseHeaders(cfg.key, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: 3600 })
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.signedURL) return null;
    return data.signedURL.startsWith('http')
      ? data.signedURL
      : `${cfg.url}/storage/v1${data.signedURL}`;
  } catch (_) {
    return null;
  }
}

module.exports = async function handler(req, res) {
  const cfg = getConfig();
  if (!cfg) {
    return res.status(500).json({
      ok: false,
      error: 'Missing environment variables. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and ADMIN_SECRET in Vercel.'
    });
  }

  const provided = req.headers['x-admin-secret'] || '';
  if (!safeEqual(provided, cfg.adminSecret)) {
    return res.status(401).json({ ok: false, error: 'Invalid admin password.' });
  }

  // GET /api/admin/orders?status=all
  if (req.method === 'GET') {
    try {
      const statusFilter = String(req.query.status || 'all').trim();
      const qs = new URLSearchParams({
        select: '*',
        order: 'created_at.desc',
        limit: '150'
      });
      if (statusFilter && statusFilter !== 'all' && ALLOWED_STATUSES.has(statusFilter)) {
        qs.set('status', `eq.${statusFilter}`);
      }
      const dbRes = await fetch(`${cfg.url}/rest/v1/orders?${qs.toString()}`, {
        headers: supabaseHeaders(cfg.key)
      });
      if (!dbRes.ok) {
        const errText = await dbRes.text();
        return res.status(502).json({ ok: false, error: `Database query failed: ${errText.slice(0, 120)}` });
      }
      const rows = await dbRes.json();

      // Generate temporary 1-hour viewing links for private payment screenshots
      const orders = await Promise.all(rows.map(async (row) => ({
        orderCode: row.order_code,
        trackingToken: row.tracking_token,
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        orderType: row.order_type,
        tableNumber: row.table_number,
        deliveryAddress: row.delivery_address,
        mapsUrl: row.maps_url,
        locationAccuracy: row.location_accuracy,
        notes: row.notes,
        items: row.items || [],
        subtotal: row.subtotal,
        couponCode: row.coupon_code,
        discountPct: row.discount_pct,
        discountAmount: row.discount_amount,
        total: row.total,
        paymentMethod: row.payment_method,
        paymentProofUrl: await createSignedUrl(cfg, row.payment_proof_path),
        status: row.status,
        eta: row.eta,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      })));

      return res.status(200).json({ ok: true, orders });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Failed to load orders.' });
    }
  }

  // PATCH /api/admin/orders  { orderCode, status, eta }
  if (req.method === 'PATCH') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = null; }
    }
    const orderCode = String(body && body.orderCode || '').trim();
    const status = String(body && body.status || '').trim();
    const eta = body && typeof body.eta === 'string' ? body.eta.trim().slice(0, 60) : undefined;

    if (!orderCode) return res.status(400).json({ ok: false, error: 'Missing orderCode.' });
    if (!ALLOWED_STATUSES.has(status)) return res.status(400).json({ ok: false, error: 'Invalid status value.' });

    const patch = { status };
    if (eta !== undefined) patch.eta = eta;

    try {
      const qs = new URLSearchParams({ order_code: `eq.${orderCode}` });
      const dbRes = await fetch(`${cfg.url}/rest/v1/orders?${qs.toString()}`, {
        method: 'PATCH',
        headers: supabaseHeaders(cfg.key, {
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        }),
        body: JSON.stringify(patch)
      });
      if (!dbRes.ok) {
        return res.status(502).json({ ok: false, error: 'Could not update order.' });
      }
      const updated = await dbRes.json();
      if (!updated.length) {
        return res.status(404).json({ ok: false, error: `Order ${orderCode} not found.` });
      }
      return res.status(200).json({
        ok: true,
        order: {
          orderCode: updated[0].order_code,
          status: updated[0].status,
          eta: updated[0].eta,
          updatedAt: updated[0].updated_at
        }
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Failed to update order.' });
    }
  }

  // DELETE /api/admin/orders  { orderCode }
  if (req.method === 'DELETE') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = null; }
    }
    const orderCode = String((body && body.orderCode) || (req.query && req.query.orderCode) || '').trim();
    if (!orderCode) return res.status(400).json({ ok: false, error: 'Missing orderCode.' });

    try {
      const qs = new URLSearchParams({ order_code: `eq.${orderCode}`, select: 'order_code,payment_proof_path' });
      const findRes = await fetch(`${cfg.url}/rest/v1/orders?${qs.toString()}`, {
        headers: supabaseHeaders(cfg.key)
      });
      if (!findRes.ok) {
        return res.status(502).json({ ok: false, error: 'Could not look up order.' });
      }
      const found = await findRes.json();
      if (!found.length) {
        return res.status(404).json({ ok: false, error: `Order ${orderCode} not found.` });
      }
      const proofPath = found[0].payment_proof_path;

      const delQs = new URLSearchParams({ order_code: `eq.${orderCode}` });
      const delRes = await fetch(`${cfg.url}/rest/v1/orders?${delQs.toString()}`, {
        method: 'DELETE',
        headers: supabaseHeaders(cfg.key)
      });
      if (!delRes.ok) {
        return res.status(502).json({ ok: false, error: 'Could not delete order.' });
      }

      let proofDeleted = false;
      if (proofPath) {
        try {
          const storageRes = await fetch(`${cfg.url}/storage/v1/object/payment-proofs/${proofPath}`, {
            method: 'DELETE',
            headers: supabaseHeaders(cfg.key)
          });
          proofDeleted = storageRes.ok;
        } catch (_) {
          proofDeleted = false;
        }
      }

      return res.status(200).json({ ok: true, deletedOrderCode: orderCode, proofDeleted });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Failed to delete order.' });
    }
  }

  res.setHeader('Allow', 'GET, PATCH, DELETE');
  return res.status(405).json({ ok: false, error: 'Method not allowed.' });
};
