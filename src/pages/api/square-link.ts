import type { APIRoute } from 'astro';

export const prerender = false;

const DEFAULT_SQUARE_VERSION = '2026-11-18';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_DONATION_CAD = 10000;
const ALLOWED_RETURN_PATHS = new Set(['/sponsors/', '/shop/', '/']);

function jsonRes(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request, locals, url }) => {
  try {
    const runtimeEnv = (locals as any)?.runtime?.env || {};
    const squareToken = String(runtimeEnv.SQUARE_ACCESS_TOKEN || import.meta.env.SQUARE_ACCESS_TOKEN || '').trim();
    const squareLocationId = String(runtimeEnv.SQUARE_LOCATION_ID || import.meta.env.SQUARE_LOCATION_ID || '').trim();
    const squareEnv = String(runtimeEnv.SQUARE_ENV || import.meta.env.SQUARE_ENV || 'sandbox').toLowerCase().trim();
    const squareVersion = String(
      runtimeEnv.SQUARE_VERSION || import.meta.env.SQUARE_VERSION || DEFAULT_SQUARE_VERSION
    ).trim();

    if (!squareToken || !squareLocationId) {
      return jsonRes({ ok: false, error: 'Square checkout is temporarily unavailable.' }, 503);
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonRes({ ok: false, error: 'Invalid request payload.' }, 400);
    }

    const dollars = Number(body.amount || 0);
    if (!Number.isFinite(dollars) || dollars < 1 || dollars > MAX_DONATION_CAD) {
      return jsonRes(
        { ok: false, error: `Please enter a support amount between $1 and $${MAX_DONATION_CAD.toLocaleString()} CAD.` },
        400
      );
    }

    const amountCents = Math.round(dollars * 100);
    const tierLabel = String(body.tierLabel || 'Open Community Support').trim().slice(0, 100);
    const buyerName = String(body.name || '').trim().slice(0, 100);
    const buyerEmail = String(body.email || '').trim().toLowerCase();
    const validEmail = buyerEmail && EMAIL_RE.test(buyerEmail) ? buyerEmail : undefined;

    const rawReturn = String(body.returnPath || '/sponsors/').trim();
    const safePath = ALLOWED_RETURN_PATHS.has(rawReturn) ? rawReturn : '/sponsors/';
    const redirectUrl = `${url.origin}${safePath}`;

    const squareBase =
      squareEnv === 'production'
        ? 'https://connect.squareup.com'
        : 'https://connect.squareupsandbox.com';

    const noteParts = [`The 48 Support — ${tierLabel}`];
    if (buyerName || validEmail) {
      noteParts.push(`(${[buyerName, validEmail ? `<${validEmail}>` : ''].filter(Boolean).join(' ')})`);
    }
    const paymentNote = noteParts.join(' ').slice(0, 500);

    const payload: Record<string, unknown> = {
      idempotency_key: crypto.randomUUID(),
      quick_pay: {
        name: `The 48 Film Festival — ${tierLabel}`.slice(0, 255),
        price_money: {
          amount: amountCents,
          currency: 'CAD',
        },
        location_id: squareLocationId,
      },
      checkout_options: {
        redirect_url: redirectUrl,
        ask_for_shipping_address: false,
      },
      payment_note: paymentNote,
    };

    if (validEmail) {
      payload.pre_populated_data = { buyer_email: validEmail };
    }

    const sqRes = await fetch(`${squareBase}/v2/online-checkout/payment-links`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${squareToken}`,
        'Content-Type': 'application/json',
        'Square-Version': squareVersion,
      },
      body: JSON.stringify(payload),
    });

    const sqData = await sqRes.json().catch(() => ({}));
    const checkoutUrl = sqData?.payment_link?.url || sqData?.payment_link?.long_url || '';

    if (!sqRes.ok || sqData.errors || !checkoutUrl) {
      const detail = sqData?.errors?.[0]?.detail || 'Unable to open Square Hosted Checkout right now.';
      console.error(JSON.stringify({ event: 'SQUARE_LINK_CREATE_FAILED', status: sqRes.status, detail }));
      return jsonRes({ ok: false, error: detail }, 502);
    }

    return jsonRes({ ok: true, url: checkoutUrl });
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'SQUARE_LINK_UNHANDLED_ERROR', message: err?.message }));
    return jsonRes({ ok: false, error: 'Unable to open Square Hosted Checkout. Please try again.' }, 500);
  }
};
