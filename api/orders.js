const crypto = require('crypto');

// Authoritative server-side menu catalog (prices cannot be tampered with by clients)
const MENU_CATALOG = {
  'wollo-special-burger': { nameEn: 'Wollo Special Burger', nameAm: 'ወሎ ስፔሻል በርገር', price: 450 },
  'beef-burger': { nameEn: 'Beef Burger', nameAm: 'የበሬ ስጋ በርገር', price: 350 },
  'cheese-burger': { nameEn: 'Cheese Burger', nameAm: 'ቺዝ በርገር', price: 390 },
  'crispy-chicken-wrap': { nameEn: 'Crispy Chicken Wrap', nameAm: 'የዶሮ ራፕ', price: 380 },
  'veggie-wrap': { nameEn: 'Veggie Wrap', nameAm: 'የአትክልት ራፕ', price: 330 },
  'chicken-fajita-wrap': { nameEn: 'Chicken Fajita Wrap', nameAm: 'ቺከን ፋጂታ ራፕ', price: 660 },
  'tuna-sandwich': { nameEn: 'Tuna Sandwich', nameAm: 'ቱና ሳንድዊች', price: 670 },
  'wollo-special-pizza': { nameEn: 'Wollo Special Pizza', nameAm: 'ወሎ ስፔሻል ፒዛ', price: 550 },
  'vegetable-pizza': { nameEn: 'Vegetable Pizza', nameAm: 'የአትክልት ፒዛ', price: 450 },
  'pasta-tomato': { nameEn: 'Pasta with Tomato Sauce', nameAm: 'ፓስታ በቲማቲም ሶስ', price: 380 },
  'pasta-veggie': { nameEn: 'Pasta with Vegetable Sauce', nameAm: 'ፓስታ በአትክልት ሶስ', price: 420 },
  'lasagna': { nameEn: 'Lasagna', nameAm: 'ላዛኛ', price: 520 },
  'lentil-salad': { nameEn: 'Lentil Salad', nameAm: 'የምስር ሰላጣ', price: 200 },
  'beetroot-salad': { nameEn: 'Beetroot Salad', nameAm: 'የቢትሩት ሰላጣ', price: 180 },
  'azifa': { nameEn: 'Azifa', nameAm: 'አዚፋ', price: 220 },
  'fossolia': { nameEn: 'Fossolia', nameAm: 'ፎሶሊያ', price: 250 },
  'atkilt-wat': { nameEn: 'Atkilt Wat', nameAm: 'አትክልት ወጥ', price: 250 },
  'gomen': { nameEn: 'Gomen', nameAm: 'ጎመን', price: 260 },
  'ethiopian-coffee': { nameEn: 'Ethiopian Coffee (Buna)', nameAm: 'የኢትዮጵያ ቡና', price: 90 },
  'macchiato': { nameEn: 'Macchiato', nameAm: 'ማኪያቶ', price: 90 },
  'tea': { nameEn: 'Tea', nameAm: 'ሻይ', price: 60 },
  'jebena-buna': { nameEn: 'Jebena Buna', nameAm: 'ጀበና ቡና', price: 170 },
  'mojito': { nameEn: 'Fresh Mint & Lime Mojito', nameAm: 'ሞጂቶ', price: 210 },
  'avocado-juice': { nameEn: 'Avocado Juice', nameAm: 'አቮካዶ ጁስ', price: 130 },
  'mango-juice': { nameEn: 'Mango Juice', nameAm: 'የማንጎ ጁስ', price: 130 },
  'papaya-juice': { nameEn: 'Papaya Juice', nameAm: 'የፓፓያ ጁስ', price: 130 },
  'spris': { nameEn: 'Spris', nameAm: 'ስፕሪስ', price: 160 },
  'sugarcane-juice': { nameEn: 'Sugarcane Juice', nameAm: 'የሸንኮራ አገዳ ጁስ', price: 30 },
  'iced-coffee': { nameEn: 'Iced Coffee', nameAm: 'አይስድ ኮፊ', price: 130 },
  'milkshake': { nameEn: 'Milkshake (Vanilla/Chocolate)', nameAm: 'ሚልክሼክ', price: 200 },
  'fudge-cake': { nameEn: 'Wollo Fudge Cake Slice', nameAm: 'ቸኮሌት ኬክ', price: 220 },
  'cheesecake': { nameEn: 'Cheesecake Slice', nameAm: 'ቺዝኬክ', price: 270 },
  'croissant': { nameEn: 'Croissant (plain)', nameAm: 'ክሮሶንት', price: 100 },
  'honey-cake': { nameEn: 'Honey Cake', nameAm: 'የማር ኬክ', price: 160 },
  'baklava': { nameEn: 'Baklava-style Pastry', nameAm: 'ባክላቫ', price: 170 },
  'sambusa': { nameEn: 'Sambusa (vegetable/lentil)', nameAm: 'ሳምቡሳ', price: 25 },
  'dabo-kolo': { nameEn: 'Dabo Kolo', nameAm: 'ዳቦ ቆሎ', price: 60 },
  'kolo': { nameEn: 'Roasted Barley (Kolo)', nameAm: 'ቆሎ', price: 50 },
  'popcorn': { nameEn: 'Popcorn', nameAm: 'ፖፕኮርን', price: 40 },
  'shiro': { nameEn: 'Shiro (plain)', nameAm: 'ሽሮ', price: 250 },
  'misir-wat': { nameEn: 'Misir Wat', nameAm: 'ምስር ወጥ', price: 280 },
  'kik-alicha': { nameEn: 'Kik Alicha', nameAm: 'ኪክ አልጫ', price: 250 },
  'wollo-family-platter': { nameEn: 'Wollo Family Platter + 2 Drinks', nameAm: 'የወሎ ቤተሰብ ፕላተር', price: 650 }
};

const VALID_COUPONS = {
  'WOLLO10': 10
};

const ALLOWED_ORDER_TYPES = new Set(['dinein', 'takeaway', 'delivery']);
const ALLOWED_PAYMENT_METHODS = new Set(['telebirr', 'bank', 'cash']);
const ALLOWED_IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp']
]);
const MAX_PROOF_BYTES = 2.5 * 1024 * 1024; // 2.5 MB

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  return { url, key };
}

function supabaseHeaders(key, extra = {}) {
  return {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    ...extra
  };
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function generateTrackingToken() {
  return `WOL-${crypto.randomInt(1000, 10000)}`;
}

async function generateOrderCode(cfg) {
  try {
    const rpcRes = await fetch(`${cfg.url}/rest/v1/rpc/next_order_code`, {
      method: 'POST',
      headers: supabaseHeaders(cfg.key, { 'Content-Type': 'application/json' }),
      body: '{}'
    });
    if (rpcRes.ok) {
      const code = await rpcRes.json();
      if (typeof code === 'string' && code.startsWith('#')) return code;
    }
  } catch (_) {
    // Fall back to random code if RPC is not yet created
  }
  return `#${crypto.randomInt(10000, 99999)}`;
}

async function uploadPaymentProof(cfg, orderCode, dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Invalid payment screenshot format. Please upload a JPG, PNG, or WebP image.');
  }
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_TYPES.get(mime);
  if (!ext) {
    throw new Error('Unsupported screenshot type. Please upload a JPG, PNG, or WebP image.');
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_PROOF_BYTES) {
    throw new Error('Payment screenshot is too large (max 2.5 MB).');
  }
  const cleanCode = orderCode.replace(/[^a-zA-Z0-9_-]/g, '');
  const filePath = `${cleanCode}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const uploadRes = await fetch(`${cfg.url}/storage/v1/object/payment-proofs/${filePath}`, {
    method: 'POST',
    headers: supabaseHeaders(cfg.key, {
      'Content-Type': mime === 'image/jpg' ? 'image/jpeg' : mime,
      'x-upsert': 'false'
    }),
    body: buffer
  });
  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Could not save payment screenshot: ${errText.slice(0, 120)}`);
  }
  return filePath;
}

module.exports = async function handler(req, res) {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return res.status(500).json({
      ok: false,
      error: 'Server database is not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables.'
    });
  }

  // GET /api/orders?id=#1001&token=WOL-7741  (Customer order tracking)
  if (req.method === 'GET') {
    let rawId = String(req.query.id || '').trim();
    if (rawId && !rawId.startsWith('#')) rawId = '#' + rawId;
    const inputToken = String(req.query.token || '').trim().toUpperCase();

    if (!rawId || !inputToken) {
      return res.status(400).json({ ok: false, error: 'Order number and verification token are both required.' });
    }

    try {
      const qs = new URLSearchParams({
        order_code: `eq.${rawId}`,
        select: 'order_code,tracking_token,customer_name,customer_phone,order_type,table_number,delivery_address,maps_url,items,subtotal,coupon_code,discount_pct,discount_amount,total,payment_method,payment_proof_path,status,eta,created_at,updated_at',
        limit: '1'
      });
      const dbRes = await fetch(`${cfg.url}/rest/v1/orders?${qs.toString()}`, {
        headers: supabaseHeaders(cfg.key)
      });
      if (!dbRes.ok) {
        return res.status(502).json({ ok: false, error: 'Failed to read order status from database.' });
      }
      const rows = await dbRes.json();
      if (!rows.length) {
        return res.status(404).json({ ok: false, error: `No order found matching "${rawId}".` });
      }
      const order = rows[0];
      if (!safeEqual(order.tracking_token, inputToken)) {
        return res.status(403).json({ ok: false, error: 'Verification token does not match this order number.' });
      }

      return res.status(200).json({
        ok: true,
        order: {
          orderCode: order.order_code,
          customerName: order.customer_name,
          customerPhone: order.customer_phone,
          orderType: order.order_type,
          tableNumber: order.table_number,
          deliveryAddress: order.delivery_address,
          mapsUrl: order.maps_url,
          items: order.items,
          subtotal: order.subtotal,
          couponCode: order.coupon_code,
          discountPct: order.discount_pct,
          discountAmount: order.discount_amount,
          total: order.total,
          paymentMethod: order.payment_method,
          hasPaymentProof: !!order.payment_proof_path,
          status: order.status,
          eta: order.eta,
          createdAt: order.created_at,
          updatedAt: order.updated_at
        }
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Unexpected error while checking order status.' });
    }
  }

  // POST /api/orders  (Create & store new customer order automatically)
  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = null; }
    }
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
    }

    const customerName = String(body.customerName || '').trim().slice(0, 60);
    const customerPhone = String(body.customerPhone || '').trim().slice(0, 25);
    const orderType = String(body.orderType || 'dinein').trim().toLowerCase();
    const tableNumber = String(body.tableNumber || '').trim().slice(0, 20);
    const deliveryAddress = String(body.deliveryAddress || '').trim().slice(0, 150);
    const notes = String(body.notes || '').trim().slice(0, 250);
    const paymentMethod = String(body.paymentMethod || 'telebirr').trim().toLowerCase();
    const rawCoupon = String(body.couponCode || '').trim().toUpperCase().slice(0, 24);
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const loc = body.location && typeof body.location === 'object' ? body.location : null;

    if (!customerName) return res.status(400).json({ ok: false, error: 'Please enter your full name.' });
    if (!customerPhone) return res.status(400).json({ ok: false, error: 'Please enter your phone number.' });
    if (!ALLOWED_ORDER_TYPES.has(orderType)) return res.status(400).json({ ok: false, error: 'Invalid order type.' });
    if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) return res.status(400).json({ ok: false, error: 'Invalid payment method.' });
    if (orderType === 'dinein' && !tableNumber) return res.status(400).json({ ok: false, error: 'Please enter your table number.' });

    let locationLat = null;
    let locationLng = null;
    let locationAccuracy = null;
    let mapsUrl = null;
    if (orderType === 'delivery' && loc && typeof loc.lat === 'number' && typeof loc.lng === 'number' && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
      locationLat = loc.lat;
      locationLng = loc.lng;
      locationAccuracy = Number.isFinite(loc.accuracy) ? Math.round(loc.accuracy) : null;
      mapsUrl = `https://www.google.com/maps?q=${locationLat},${locationLng}`;
    }
    if (orderType === 'delivery' && !deliveryAddress && !mapsUrl) {
      return res.status(400).json({ ok: false, error: 'Please enter your delivery address or share your exact location.' });
    }
    if (rawItems.length === 0) {
      return res.status(400).json({ ok: false, error: 'Your cart is empty.' });
    }

    // Recalculate prices server-side
    const verifiedItems = [];
    let subtotal = 0;
    for (const entry of rawItems.slice(0, 50)) {
      const id = String(entry && entry.id || '');
      const catalogItem = MENU_CATALOG[id];
      const qty = Math.floor(Number(entry && entry.qty));
      if (!catalogItem || !Number.isFinite(qty) || qty < 1 || qty > 50) {
        return res.status(400).json({ ok: false, error: 'One or more cart items are invalid.' });
      }
      const lineTotal = catalogItem.price * qty;
      subtotal += lineTotal;
      verifiedItems.push({
        id,
        nameEn: catalogItem.nameEn,
        nameAm: catalogItem.nameAm,
        qty,
        unitPrice: catalogItem.price,
        lineTotal
      });
    }

    const discountPct = Object.prototype.hasOwnProperty.call(VALID_COUPONS, rawCoupon) ? VALID_COUPONS[rawCoupon] : 0;
    const appliedCoupon = discountPct > 0 ? rawCoupon : null;
    const discountAmount = Math.round(subtotal * (discountPct / 100));
    const total = Math.max(0, subtotal - discountAmount);

    try {
      const orderCode = await generateOrderCode(cfg);
      const trackingToken = generateTrackingToken();

      let paymentProofPath = null;
      if (paymentMethod === 'telebirr' || paymentMethod === 'bank') {
        if (!body.paymentProofDataUrl) {
          return res.status(400).json({
            ok: false,
            error: 'Payment screenshot is required for Telebirr and CBE Bank Transfer orders.'
          });
        }
        paymentProofPath = await uploadPaymentProof(cfg, orderCode, body.paymentProofDataUrl);
      }

      const row = {
        order_code: orderCode,
        tracking_token: trackingToken,
        customer_name: customerName,
        customer_phone: customerPhone,
        order_type: orderType,
        table_number: orderType === 'dinein' ? tableNumber : null,
        delivery_address: orderType === 'delivery' ? (deliveryAddress || null) : null,
        location_lat: locationLat,
        location_lng: locationLng,
        location_accuracy: locationAccuracy,
        maps_url: mapsUrl,
        notes: notes || null,
        items: verifiedItems,
        subtotal,
        coupon_code: appliedCoupon,
        discount_pct: discountPct,
        discount_amount: discountAmount,
        total,
        payment_method: paymentMethod,
        payment_proof_path: paymentProofPath,
        status: 'Order Received',
        eta: orderType === 'delivery' ? '25–40 mins' : '15–25 mins'
      };

      const insertRes = await fetch(`${cfg.url}/rest/v1/orders`, {
        method: 'POST',
        headers: supabaseHeaders(cfg.key, {
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        }),
        body: JSON.stringify(row)
      });

      if (!insertRes.ok) {
        const errText = await insertRes.text();
        return res.status(502).json({ ok: false, error: `Could not save order to database: ${errText.slice(0, 140)}` });
      }

      const [saved] = await insertRes.json();
      return res.status(201).json({
        ok: true,
        order: {
          orderCode: saved.order_code,
          trackingToken: saved.tracking_token,
          status: saved.status,
          eta: saved.eta,
          subtotal: saved.subtotal,
          discountPct: saved.discount_pct,
          discountAmount: saved.discount_amount,
          total: saved.total,
          orderType: saved.order_type,
          paymentMethod: saved.payment_method,
          hasPaymentProof: !!saved.payment_proof_path,
          createdAt: saved.created_at
        }
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message || 'Could not process your order.' });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ ok: false, error: 'Method not allowed.' });
};
