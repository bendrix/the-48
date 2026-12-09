import type { APIRoute } from 'astro';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const runtimeEnv = (locals as any)?.runtime?.env || {};
    const squareToken = runtimeEnv.SQUARE_ACCESS_TOKEN || import.meta.env.SQUARE_ACCESS_TOKEN;
    const squareLocationId = runtimeEnv.SQUARE_LOCATION_ID || import.meta.env.SQUARE_LOCATION_ID;
    const squareEnv = (runtimeEnv.SQUARE_ENV || import.meta.env.SQUARE_ENV || 'sandbox').toLowerCase();
    const printfulToken = runtimeEnv.PRINTFUL_API_TOKEN || import.meta.env.PRINTFUL_API_TOKEN;

    if (!squareToken || !squareLocationId) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Square checkout is not activated yet. Add SQUARE_ACCESS_TOKEN and SQUARE_LOCATION_ID in Cloudflare Settings.',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = await request.json();
    const mode = body.mode === 'donation' ? 'donation' : 'merch';
    const sourceId = String(body.sourceId || '').trim();
    const buyerEmail = String(body.email || '').trim().toLowerCase();
    const buyerName = String(body.name || '').trim();

    if (!sourceId) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing payment token from Square.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    let amountCents = 0;
    let note = '';
    const items = Array.isArray(body.items) ? body.items : [];

    if (mode === 'donation') {
      const dollars = Number(body.amount || 0);
      if (!Number.isFinite(dollars) || dollars < 1) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Please enter a valid support amount of at least $1 CAD.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      amountCents = Math.round(dollars * 100);
      const tierLabel = String(body.tierLabel || 'Community Support Donation').trim();
      note = `The 48 Support — ${tierLabel} (${buyerName || buyerEmail || 'Supporter'})`;
    } else {
      if (!items.length) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Your cart is empty.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      for (const item of items) {
        const qty = Math.max(1, Math.min(20, Number(item.quantity || 1)));
        const price = Number(item.price || 0);
        if (!Number.isFinite(price) || price <= 0) {
          return new Response(
            JSON.stringify({ ok: false, error: 'Invalid item price in cart.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
        amountCents += Math.round(price * 100) * qty;
      }
      note = `The 48 Filmic Merch Order (${items.length} item${items.length > 1 ? 's' : ''}) — ${buyerName || buyerEmail}`;
    }

    const squareBase =
      squareEnv === 'production'
        ? 'https://connect.squareup.com'
        : 'https://connect.squareupsandbox.com';

    const idempotencyKey = crypto.randomUUID();

    // 1. Charge via Square Payments API (CAD)
    const sqRes = await fetch(`${squareBase}/v2/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${squareToken}`,
        'Content-Type': 'application/json',
        'Square-Version': '2025-10-16',
      },
      body: JSON.stringify({
        idempotency_key: idempotencyKey,
        source_id: sourceId,
        location_id: squareLocationId,
        amount_money: {
          amount: amountCents,
          currency: 'CAD',
        },
        buyer_email_address: buyerEmail || undefined,
        note: note.slice(0, 500),
      }),
    });

    const sqData = await sqRes.json();

    if (!sqRes.ok || sqData.errors) {
      const msg = sqData?.errors?.[0]?.detail || 'Square declined the payment. Please check your card details.';
      return new Response(
        JSON.stringify({ ok: false, error: msg }),
        { status: 402, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const paymentId = sqData?.payment?.id || '';
    const receiptUrl = sqData?.payment?.receipt_url || '';
    let printfulOrderId: string | number | null = null;
    let printfulStatus = 'not_applicable';

    // 2. If Merch order succeeded, automatically forward to Printful to print & ship
    if (mode === 'merch' && printfulToken) {
      const shipping = body.shipping || {};
      const pfItems = items
        .filter((it: any) => Number(it.syncVariantId) > 0)
        .map((it: any) => ({
          sync_variant_id: Number(it.syncVariantId),
          quantity: Math.max(1, Number(it.quantity || 1)),
        }));

      if (pfItems.length > 0 && shipping.address1 && shipping.city && shipping.countryCode) {
        try {
          const pfRes = await fetch('https://api.printful.com/orders?confirm=true', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${printfulToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              external_id: paymentId.slice(0, 32),
              recipient: {
                name: buyerName || shipping.name || 'Filmmaker',
                email: buyerEmail,
                address1: String(shipping.address1 || '').trim(),
                address2: String(shipping.address2 || '').trim() || undefined,
                city: String(shipping.city || '').trim(),
                state_code: String(shipping.stateCode || '').trim(),
                country_code: String(shipping.countryCode || 'CA').trim().toUpperCase(),
                zip: String(shipping.zip || '').trim(),
              },
              items: pfItems,
            }),
          });
          const pfData = await pfRes.json();
          if (pfRes.ok && pfData?.result?.id) {
            printfulOrderId = pfData.result.id;
            printfulStatus = 'submitted';
          } else {
            printfulStatus = 'manual_review_needed';
          }
        } catch {
          printfulStatus = 'manual_review_needed';
        }
      } else {
        printfulStatus = 'awaiting_printful_variant_sync';
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        paymentId,
        receiptUrl,
        amountCad: (amountCents / 100).toFixed(2),
        printfulOrderId,
        printfulStatus,
        message:
          mode === 'donation'
            ? `Thank you for backing The 48! Your $${(amountCents / 100).toFixed(2)} CAD support payment is confirmed.`
            : `Order confirmed ($${(amountCents / 100).toFixed(2)} CAD)! Printful is preparing your Filmic Merch for shipment.`,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Checkout hit a snag. Please try again or email ben@the48filmfest.ca.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
