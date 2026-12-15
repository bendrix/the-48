import type { APIRoute } from 'astro';

export const prerender = false;

const DEFAULT_SQUARE_VERSION = '2026-11-18';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_COUNTRIES = new Set(['CA', 'US', 'GB', 'AU']);
const MAX_UNIQUE_SKUS = 15;
const MAX_QTY_PER_SKU = 20;
const MAX_DONATION_CAD = 10000;
const UNAVAILABLE_STATUSES = new Set(['discontinued', 'out_of_stock', 'supplier_out_of_stock']);

const STATE_MAPS: Record<string, Record<string, string>> = {
  CA: {
    AB: 'AB', ALBERTA: 'AB',
    BC: 'BC', 'BRITISH COLUMBIA': 'BC',
    MB: 'MB', MANITOBA: 'MB',
    NB: 'NB', 'NEW BRUNSWICK': 'NB',
    NL: 'NL', 'NEWFOUNDLAND AND LABRADOR': 'NL', NEWFOUNDLAND: 'NL', LABRADOR: 'NL',
    NS: 'NS', 'NOVA SCOTIA': 'NS',
    NT: 'NT', 'NORTHWEST TERRITORIES': 'NT',
    NU: 'NU', NUNAVUT: 'NU',
    ON: 'ON', ONTARIO: 'ON',
    PE: 'PE', 'PRINCE EDWARD ISLAND': 'PE', PEI: 'PE',
    QC: 'QC', QUEBEC: 'QC', QUÉBEC: 'QC',
    SK: 'SK', SASKATCHEWAN: 'SK',
    YT: 'YT', YUKON: 'YT',
  },
  US: {
    AL: 'AL', ALABAMA: 'AL', AK: 'AK', ALASKA: 'AK', AZ: 'AZ', ARIZONA: 'AZ',
    AR: 'AR', ARKANSAS: 'AR', CA: 'CA', CALIFORNIA: 'CA', CO: 'CO', COLORADO: 'CO',
    CT: 'CT', CONNECTICUT: 'CT', DE: 'DE', DELAWARE: 'DE', DC: 'DC', 'DISTRICT OF COLUMBIA': 'DC',
    FL: 'FL', FLORIDA: 'FL', GA: 'GA', GEORGIA: 'GA', HI: 'HI', HAWAII: 'HI',
    ID: 'ID', IDAHO: 'ID', IL: 'IL', ILLINOIS: 'IL', IN: 'IN', INDIANA: 'IN',
    IA: 'IA', IOWA: 'IA', KS: 'KS', KANSAS: 'KS', KY: 'KY', KENTUCKY: 'KY',
    LA: 'LA', LOUISIANA: 'LA', ME: 'ME', MAINE: 'ME', MD: 'MD', MARYLAND: 'MD',
    MA: 'MA', MASSACHUSETTS: 'MA', MI: 'MI', MICHIGAN: 'MI', MN: 'MN', MINNESOTA: 'MN',
    MS: 'MS', MISSISSIPPI: 'MS', MO: 'MO', MISSOURI: 'MO', MT: 'MT', MONTANA: 'MT',
    NE: 'NE', NEBRASKA: 'NE', NV: 'NV', NEVADA: 'NV', NH: 'NH', 'NEW HAMPSHIRE': 'NH',
    NJ: 'NJ', 'NEW JERSEY': 'NJ', NM: 'NM', 'NEW MEXICO': 'NM', NY: 'NY', 'NEW YORK': 'NY',
    NC: 'NC', 'NORTH CAROLINA': 'NC', ND: 'ND', 'NORTH DAKOTA': 'ND', OH: 'OH', OHIO: 'OH',
    OK: 'OK', OKLAHOMA: 'OK', OR: 'OR', OREGON: 'OR', PA: 'PA', PENNSYLVANIA: 'PA',
    RI: 'RI', 'RHODE ISLAND': 'RI', SC: 'SC', 'SOUTH CAROLINA': 'SC', SD: 'SD', 'SOUTH DAKOTA': 'SD',
    TN: 'TN', TENNESSEE: 'TN', TX: 'TX', TEXAS: 'TX', UT: 'UT', UTAH: 'UT',
    VT: 'VT', VERMONT: 'VT', VA: 'VA', VIRGINIA: 'VA', WA: 'WA', WASHINGTON: 'WA',
    WV: 'WV', 'WEST VIRGINIA': 'WV', WI: 'WI', WISCONSIN: 'WI', WY: 'WY', WYOMING: 'WY',
  },
  AU: {
    ACT: 'ACT', 'AUSTRALIAN CAPITAL TERRITORY': 'ACT',
    NSW: 'NSW', 'NEW SOUTH WALES': 'NSW',
    NT: 'NT', 'NORTHERN TERRITORY': 'NT',
    QLD: 'QLD', QUEENSLAND: 'QLD',
    SA: 'SA', 'SOUTH AUSTRALIA': 'SA',
    TAS: 'TAS', TASMANIA: 'TAS',
    VIC: 'VIC', VICTORIA: 'VIC',
    WA: 'WA', 'WESTERN AUSTRALIA': 'WA',
  },
};

function jsonRes(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function normalizePostal(zip: string, countryCode: string): string {
  const clean = zip.trim().toUpperCase().replace(/\s+/g, ' ');
  if (countryCode === 'CA') {
    const compact = clean.replace(/\s+/g, '');
    if (/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(compact)) {
      return `${compact.slice(0, 3)} ${compact.slice(3)}`;
    }
  }
  return clean;
}

async function fetchPrintfulVariant(variantId: number, token: string) {
  const headers = { Authorization: `Bearer ${token}` };
  let res = await fetch(`https://api.printful.com/store/variants/${variantId}`, { headers });
  if (res.status === 400) {
    res = await fetch(`https://api.printful.com/sync/variant/${variantId}`, { headers });
  }
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.result?.sync_variant || data?.result || null;
}

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const runtimeEnv = (locals as any)?.runtime?.env || {};
    const squareToken = runtimeEnv.SQUARE_ACCESS_TOKEN || import.meta.env.SQUARE_ACCESS_TOKEN;
    const squareLocationId = runtimeEnv.SQUARE_LOCATION_ID || import.meta.env.SQUARE_LOCATION_ID;
    const squareEnv = String(runtimeEnv.SQUARE_ENV || import.meta.env.SQUARE_ENV || 'sandbox').toLowerCase();
    const squareVersion = String(
      runtimeEnv.SQUARE_VERSION || import.meta.env.SQUARE_VERSION || DEFAULT_SQUARE_VERSION
    ).trim();
    const printfulToken = runtimeEnv.PRINTFUL_API_TOKEN || import.meta.env.PRINTFUL_API_TOKEN;
    const confirmOrders =
      String(runtimeEnv.PRINTFUL_CONFIRM_ORDERS ?? import.meta.env.PRINTFUL_CONFIRM_ORDERS ?? 'true').toLowerCase() !==
      'false';

    if (!squareToken || !squareLocationId) {
      return jsonRes(
        { ok: false, resetIdempotency: true, error: 'Square checkout is not activated yet.' },
        503
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return jsonRes({ ok: false, resetIdempotency: true, error: 'Invalid request payload.' }, 400);
    }

    const mode = body.mode === 'donation' ? 'donation' : 'merch';
    const sourceId = String(body.sourceId || '').trim();
    const buyerEmail = String(body.email || '').trim().toLowerCase();
    const buyerName = String(body.name || '').trim().slice(0, 120);
    const idempotencyKey = String(body.idempotencyKey || '').trim();

    if (!sourceId) {
      return jsonRes({ ok: false, resetIdempotency: true, error: 'Missing payment token from Square.' }, 400);
    }
    if (!buyerEmail || !EMAIL_RE.test(buyerEmail)) {
      return jsonRes(
        { ok: false, resetIdempotency: true, error: 'Please enter a valid email address for your receipt.' },
        400
      );
    }
    if (!buyerName) {
      return jsonRes({ ok: false, resetIdempotency: true, error: 'Please enter your full name.' }, 400);
    }
    if (idempotencyKey.length < 16 || idempotencyKey.length > 45) {
      return jsonRes(
        { ok: false, resetIdempotency: true, error: 'Invalid checkout session key. Please try again.' },
        400
      );
    }

    const squareBase =
      squareEnv === 'production'
        ? 'https://connect.squareup.com'
        : 'https://connect.squareupsandbox.com';

    const squareHeaders = {
      Authorization: `Bearer ${squareToken}`,
      'Content-Type': 'application/json',
      'Square-Version': squareVersion,
    };

    // --- MODE A: DONATION / SPONSORSHIP (NO PRINTFUL) ---
    if (mode === 'donation') {
      const dollars = Number(body.amount || 0);
      if (!Number.isFinite(dollars) || dollars < 1 || dollars > MAX_DONATION_CAD) {
        return jsonRes(
          {
            ok: false,
            resetIdempotency: true,
            error: `Please enter a support amount between $1 and $${MAX_DONATION_CAD.toLocaleString()} CAD.`,
          },
          400
        );
      }
      const amountCents = Math.round(dollars * 100);
      const tierLabel = String(body.tierLabel || 'Community Support Donation').trim().slice(0, 120);
      const note = `The 48 Support — ${tierLabel} (${buyerName} <${buyerEmail}>)`.slice(0, 500);

      const sqRes = await fetch(`${squareBase}/v2/payments`, {
        method: 'POST',
        headers: squareHeaders,
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          source_id: sourceId,
          location_id: squareLocationId,
          autocomplete: true,
          amount_money: { amount: amountCents, currency: 'CAD' },
          buyer_email_address: buyerEmail,
          customer_details: { customer_initiated: true, seller_keyed_in: false },
          statement_description_identifier: 'THE 48 FILM FEST',
          reference_id: '48-SUPPORT',
          note,
        }),
      });
      const sqData = await sqRes.json().catch(() => ({}));
      if (!sqRes.ok || sqData.errors) {
        const msg = sqData?.errors?.[0]?.detail || 'Square declined the payment. Please check your card details.';
        return jsonRes({ ok: false, resetIdempotency: true, error: msg }, 402);
      }

      return jsonRes({
        ok: true,
        paymentId: sqData?.payment?.id || '',
        receiptUrl: sqData?.payment?.receipt_url || '',
        amountCad: (amountCents / 100).toFixed(2),
        printfulOrderId: null,
        printfulStatus: 'not_applicable',
        message: `Thank you for backing The 48! Your $${(amountCents / 100).toFixed(2)} CAD support payment is confirmed.`,
      });
    }

    // --- MODE B: FILMIC MERCH (SERVER-PRICED + SQUARE DELAYED CAPTURE + PRINTFUL) ---
    if (!printfulToken) {
      return jsonRes(
        { ok: false, resetIdempotency: true, error: 'Merch fulfillment is temporarily unavailable.' },
        503
      );
    }

    // 1. Validate & normalize shipping address BEFORE calling Printful or Square
    const shipping = body.shipping || {};
    const countryCode = String(shipping.countryCode || '').trim().toUpperCase();
    const address1 = String(shipping.address1 || '').trim().slice(0, 200);
    const address2 = String(shipping.address2 || '').trim().slice(0, 200);
    const city = String(shipping.city || '').trim().slice(0, 100);
    const rawState = String(shipping.stateCode || '').trim().toUpperCase();
    const zip = normalizePostal(String(shipping.zip || ''), countryCode);

    if (!ALLOWED_COUNTRIES.has(countryCode)) {
      return jsonRes(
        { ok: false, resetIdempotency: true, error: 'Shipping is currently available to CA, US, GB, and AU.' },
        400
      );
    }
    if (!address1 || !city || !zip) {
      return jsonRes(
        {
          ok: false,
          resetIdempotency: true,
          error: 'Please complete your street address, city, and postal/ZIP code.',
        },
        400
      );
    }
    if (countryCode === 'CA' && !/^[A-Z]\d[A-Z] \d[A-Z]\d$/.test(zip)) {
      return jsonRes(
        {
          ok: false,
          resetIdempotency: true,
          error: 'Please enter a valid Canadian postal code (e.g., R3B 1B9).',
        },
        400
      );
    }

    let stateCode: string | undefined = undefined;
    if (countryCode !== 'GB') {
      const normalizedState = STATE_MAPS[countryCode]?.[rawState];
      if (!normalizedState) {
        return jsonRes(
          {
            ok: false,
            resetIdempotency: true,
            error: `Please enter a valid province/state for ${countryCode} (e.g., MB, ON, CA, NSW).`,
          },
          400
        );
      }
      stateCode = normalizedState;
    }

    // 2. Deduplicate & validate cart items into one canonical list
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (!rawItems.length) {
      return jsonRes({ ok: false, resetIdempotency: true, error: 'Your cart is empty.' }, 400);
    }

    const qtyByVariant = new Map<number, number>();
    for (const item of rawItems) {
      const variantId = Number(item?.syncVariantId);
      const qty = Number(item?.quantity);
      if (!Number.isInteger(variantId) || variantId <= 0) {
        return jsonRes(
          {
            ok: false,
            resetIdempotency: true,
            error: 'An item in your cart is out of sync. Please remove it and re-add from the shop.',
          },
          400
        );
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_SKU) {
        return jsonRes(
          {
            ok: false,
            resetIdempotency: true,
            error: `Item quantities must be whole numbers between 1 and ${MAX_QTY_PER_SKU}.`,
          },
          400
        );
      }
      const nextQty = (qtyByVariant.get(variantId) || 0) + qty;
      if (nextQty > MAX_QTY_PER_SKU) {
        return jsonRes(
          {
            ok: false,
            resetIdempotency: true,
            error: `Maximum ${MAX_QTY_PER_SKU} units per variant per order.`,
          },
          400
        );
      }
      qtyByVariant.set(variantId, nextQty);
    }

    if (qtyByVariant.size > MAX_UNIQUE_SKUS) {
      return jsonRes(
        {
          ok: false,
          resetIdempotency: true,
          error: `Please limit orders to ${MAX_UNIQUE_SKUS} distinct items per checkout.`,
        },
        400
      );
    }

    // 3. Server-side Printful price, currency (CAD), and availability verification
    const verifiedItems: Array<{ sync_variant_id: number; quantity: number; unitCents: number; name: string }> = [];
    const lookups = await Promise.all(
      Array.from(qtyByVariant.entries()).map(async ([syncVariantId, quantity]) => ({
        syncVariantId,
        quantity,
        variant: await fetchPrintfulVariant(syncVariantId, printfulToken),
      }))
    );

    const unavailableVariantIds: number[] = [];
    const unavailableNames: string[] = [];

    for (const { syncVariantId, variant } of lookups) {
      const avail = String(variant?.availability_status || '').toLowerCase();
      if (
        !variant ||
        variant.synced === false ||
        variant.is_ignored === true ||
        UNAVAILABLE_STATUSES.has(avail)
      ) {
        unavailableVariantIds.push(syncVariantId);
        if (variant?.name) unavailableNames.push(String(variant.name));
      }
    }

    if (unavailableVariantIds.length > 0) {
      const label = unavailableNames.length
        ? `"${unavailableNames.join('", "')}"`
        : unavailableVariantIds.length === 1
          ? 'An item in your cart'
          : 'Some items in your cart';
      return jsonRes(
        {
          ok: false,
          code: 'ITEMS_UNAVAILABLE',
          unavailableVariantIds,
          resetIdempotency: true,
          error: `${label} is no longer available and has been removed from your cart.`,
        },
        422
      );
    }

    let amountCents = 0;
    for (const { syncVariantId, quantity, variant } of lookups) {
      if (String(variant.currency || '').toUpperCase() !== 'CAD') {
        console.error(JSON.stringify({ event: 'PRINTFUL_NON_CAD_VARIANT', syncVariantId, currency: variant.currency }));
        return jsonRes(
          {
            ok: false,
            resetIdempotency: true,
            error: 'Pricing currency mismatch detected. Please contact ben@the48filmfest.ca.',
          },
          502
        );
      }
      const retailPrice = Number(variant.retail_price);
      if (!Number.isFinite(retailPrice) || retailPrice <= 0) {
        return jsonRes(
          { ok: false, resetIdempotency: true, error: 'Unable to verify live item price. Please try again.' },
          502
        );
      }
      const unitCents = Math.round(retailPrice * 100);
      amountCents += unitCents * quantity;
      verifiedItems.push({
        sync_variant_id: syncVariantId,
        quantity,
        unitCents,
        name: String(variant.name || `Variant ${syncVariantId}`),
      });
    }

    // Guard against stale localStorage cart prices (also keeps 3DS token amount exact)
    const clientExpectedTotalCents = Number(body.clientExpectedTotalCents);
    if (Number.isInteger(clientExpectedTotalCents) && clientExpectedTotalCents !== amountCents) {
      return jsonRes(
        {
          ok: false,
          code: 'PRICE_CHANGED',
          resetIdempotency: true,
          updatedTotalCad: (amountCents / 100).toFixed(2),
          updatedItems: verifiedItems.map(({ sync_variant_id, unitCents }) => ({
            syncVariantId: sync_variant_id,
            unitCents,
          })),
          error: `Live prices updated to $${(amountCents / 100).toFixed(2)} CAD. Your cart has been refreshed—please review and click Pay again.`,
        },
        409
      );
    }

    const skuSummary = verifiedItems.map((i) => `v${i.sync_variant_id}x${i.quantity}`).join(',');
    const note = `Merch [${skuSummary}] — ${buyerName}`.slice(0, 500);

    // 4. Square Authorize ONLY (Delayed Capture: autocomplete: false)
    const sqAuthRes = await fetch(`${squareBase}/v2/payments`, {
      method: 'POST',
      headers: squareHeaders,
      body: JSON.stringify({
        idempotency_key: idempotencyKey,
        source_id: sourceId,
        location_id: squareLocationId,
        autocomplete: false,
        delay_action: 'CANCEL',
        amount_money: { amount: amountCents, currency: 'CAD' },
        buyer_email_address: buyerEmail,
        customer_details: { customer_initiated: true, seller_keyed_in: false },
        statement_description_identifier: 'THE 48 FILM FEST',
        reference_id: '48-MERCH',
        shipping_address: {
          first_name: buyerName,
          address_line_1: address1,
          address_line_2: address2 || undefined,
          locality: city,
          administrative_district_level_1: stateCode,
          postal_code: zip,
          country: countryCode,
        },
        note,
      }),
    });

    const sqAuthData = await sqAuthRes.json().catch(() => ({}));
    if (!sqAuthRes.ok || sqAuthData.errors || !sqAuthData?.payment?.id) {
      const msg = sqAuthData?.errors?.[0]?.detail || 'Square declined the payment. Please check your card details.';
      return jsonRes({ ok: false, resetIdempotency: true, error: msg }, 402);
    }

    const paymentId: string = sqAuthData.payment.id;
    const authStatus: string = String(sqAuthData.payment.status || '').toUpperCase();
    const versionToken: string | undefined = sqAuthData.payment.version_token;

    if (authStatus !== 'APPROVED') {
      console.error(
        JSON.stringify({
          event: 'SQUARE_AUTH_UNEXPECTED_STATUS',
          paymentId,
          authStatus,
          skuSummary,
        })
      );
      return jsonRes(
        {
          ok: false,
          resetIdempotency: true,
          error: 'Square could not authorize this payment. Please check your card details and try again.',
        },
        402
      );
    }

    // 5. Submit Order to Printful
    let printfulOrderId: string | number | null = null;
    let printfulErrorDetail = '';
    let printfulHttpStatus = 0;

    try {
      const pfRes = await fetch(
        `https://api.printful.com/orders?confirm=${confirmOrders ? 'true' : 'false'}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${printfulToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            external_id: paymentId.slice(0, 32),
            recipient: {
              name: buyerName,
              email: buyerEmail,
              address1,
              address2: address2 || undefined,
              city,
              state_code: stateCode,
              country_code: countryCode,
              zip,
            },
            items: verifiedItems.map(({ sync_variant_id, quantity }) => ({ sync_variant_id, quantity })),
            retail_costs: {
              currency: 'CAD',
              subtotal: (amountCents / 100).toFixed(2),
              discount: '0.00',
              shipping: '0.00',
              tax: '0.00',
            },
          }),
        }
      );
      printfulHttpStatus = pfRes.status;
      const pfData = await pfRes.json().catch(() => ({}));
      if (pfRes.ok && pfData?.result?.id) {
        printfulOrderId = pfData.result.id;
      } else {
        printfulErrorDetail =
          pfData?.error?.message ||
          (typeof pfData?.result === 'string' ? pfData.result : 'Printful rejected the order.');
      }
    } catch (err: any) {
      printfulErrorDetail = err?.message || 'Network error reaching Printful.';
    }

    // 6a. Printful FAILED -> Cancel Square Auth immediately ($0 fee, buyer NOT charged)
    if (!printfulOrderId) {
      const cancelRes = await fetch(`${squareBase}/v2/payments/${encodeURIComponent(paymentId)}/cancel`, {
        method: 'POST',
        headers: squareHeaders,
      }).catch(() => null);

      console.error(
        JSON.stringify({
          event: 'PRINTFUL_REJECTED_AUTH_CANCELED',
          paymentId,
          squareCancelOk: Boolean(cancelRes?.ok),
          printfulHttpStatus,
          printfulErrorDetail,
          skuSummary,
          countryCode,
        })
      );

      const isClientAddressErr = printfulHttpStatus >= 400 && printfulHttpStatus < 500;
      const holdNote =
        'Your payment was voided and will not be charged; pending debit holds release per your bank’s schedule.';
      return jsonRes(
        {
          ok: false,
          resetIdempotency: true,
          error: isClientAddressErr
            ? `${holdNote} Please double-check your shipping address (${printfulErrorDetail}).`
            : `${holdNote} Our print partner is momentarily unreachable—please try again in a minute.`,
        },
        isClientAddressErr ? 422 : 502
      );
    }

    // 6b. Printful SUCCEEDED -> Capture Square Payment
    const completeRes = await fetch(`${squareBase}/v2/payments/${encodeURIComponent(paymentId)}/complete`, {
      method: 'POST',
      headers: squareHeaders,
      body: JSON.stringify(versionToken ? { version_token: versionToken } : {}),
    }).catch(() => null);

    const completeData = completeRes ? await completeRes.json().catch(() => ({})) : {};
    if (!completeRes?.ok || completeData.errors) {
      console.error(
        JSON.stringify({
          event: 'CRITICAL_CAPTURE_NEEDED',
          paymentId,
          printfulOrderId,
          amountCents,
          buyerEmail,
          completeErrors: completeData?.errors || 'network_timeout',
        })
      );
      return jsonRes({
        ok: true,
        paymentId,
        receiptUrl: sqAuthData?.payment?.receipt_url || '',
        amountCad: (amountCents / 100).toFixed(2),
        printfulOrderId,
        printfulStatus: 'capture_pending_review',
        message: `Order #${printfulOrderId} received ($${(amountCents / 100).toFixed(2)} CAD)! Our team is finalizing your Square receipt (Ref: ${paymentId}).`,
      });
    }

    const receiptUrl = completeData?.payment?.receipt_url || sqAuthData?.payment?.receipt_url || '';
    return jsonRes({
      ok: true,
      paymentId,
      receiptUrl,
      amountCad: (amountCents / 100).toFixed(2),
      printfulOrderId,
      printfulStatus: confirmOrders ? 'submitted' : 'draft',
      message: confirmOrders
        ? `Order confirmed ($${(amountCents / 100).toFixed(2)} CAD)! Printful is preparing your Filmic Merch for shipment.`
        : `Test order recorded in Draft mode ($${(amountCents / 100).toFixed(2)} CAD). Printful Order #${printfulOrderId}.`,
    });
  } catch (err: any) {
    console.error(JSON.stringify({ event: 'CHECKOUT_UNHANDLED_ERROR', message: err?.message }));
    return jsonRes(
      {
        ok: false,
        resetIdempotency: false,
        error: 'Checkout hit a snag. Please try again or email ben@the48filmfest.ca.',
      },
      500
    );
  }
};
