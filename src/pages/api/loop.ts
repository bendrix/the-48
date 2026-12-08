import type { APIRoute } from 'astro';

export const prerender = false;

const ROLE_LABELS: Record<string, string> = {
  filmmaker: 'Filmmaker — Enter The 48',
  volunteer: 'Volunteer / Intern',
  sponsor: 'Sponsor / Partner',
  community: 'Film Lover — Screenings & News',
};

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const contentType = request.headers.get('content-type') || '';
    let name = '';
    let email = '';
    let role = '';
    let note = '';
    let caslConsent = false;
    let honeypot = '';
    let sourcePage = 'website';

    if (contentType.includes('application/json')) {
      const body = await request.json();
      name = String(body.name || '').trim();
      email = String(body.email || '').trim().toLowerCase();
      role = String(body.role || '').trim();
      note = String(body.note || '').trim();
      caslConsent = body.caslConsent === true || body.caslConsent === 'true' || body.caslConsent === 'on';
      honeypot = String(body.website || '').trim();
      sourcePage = String(body.sourcePage || 'website').trim();
    } else {
      const form = await request.formData();
      name = String(form.get('name') || '').trim();
      email = String(form.get('email') || '').trim().toLowerCase();
      role = String(form.get('role') || '').trim();
      note = String(form.get('note') || '').trim();
      caslConsent = form.get('caslConsent') === 'on' || form.get('caslConsent') === 'true';
      honeypot = String(form.get('website') || '').trim();
      sourcePage = String(form.get('sourcePage') || 'website').trim();
    }

    // Silent bot trap: if hidden honeypot field is filled, pretend it succeeded
    if (honeypot) {
      return new Response(
        JSON.stringify({ ok: true, message: "You're in the loop! Watch your inbox for updates from The 48." }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Basic validation
    if (!name || !email || !email.includes('@')) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Please enter your name and a valid email address.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!role) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Please select how you want to get involved.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Canadian CASL express opt-in check
    if (!caslConsent) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Please check the consent box so we can legally email you updates under Canadian law (CASL).',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const timestamp = new Date().toISOString();
    const roleLabel = ROLE_LABELS[role] || role;

    // Read secrets safely from Cloudflare Workers runtime env (never hardcoded)
    const runtimeEnv = (locals as any)?.runtime?.env || {};
    const sheetsWebhookUrl = runtimeEnv.GOOGLE_SHEETS_WEBHOOK_URL || import.meta.env.GOOGLE_SHEETS_WEBHOOK_URL;
    const brevoApiKey = runtimeEnv.BREVO_API_KEY || import.meta.env.BREVO_API_KEY;
    const brevoListIdRaw = runtimeEnv.BREVO_LIST_ID || import.meta.env.BREVO_LIST_ID;
    const brevoListId = brevoListIdRaw ? Number(brevoListIdRaw) : undefined;

    const tasks: Promise<void>[] = [];
    const results: { sheets: string; brevo: string } = {
      sheets: sheetsWebhookUrl ? 'pending' : 'not_configured',
      brevo: brevoApiKey ? 'pending' : 'not_configured',
    };

    // 1. Send row to Google Sheets (via Google Apps Script Web App)
    if (sheetsWebhookUrl) {
      tasks.push(
        fetch(sheetsWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            timestamp,
            name,
            email,
            role: roleLabel,
            note,
            caslConsent: 'YES',
            sourcePage,
          }),
        })
          .then((res) => {
            results.sheets = res.ok ? 'saved' : `error_${res.status}`;
          })
          .catch(() => {
            results.sheets = 'network_error';
          })
      );
    }

    // 2. Send contact to Brevo (for CASL-compliant group emails & 1-click unsubscribe)
    if (brevoApiKey) {
      const brevoPayload: Record<string, unknown> = {
        email,
        updateEnabled: true,
        attributes: {
          FIRSTNAME: name,
          ROLE: roleLabel,
          NOTE: note,
          CASL_CONSENT: true,
          CASL_TIMESTAMP: timestamp,
        },
      };
      if (brevoListId && !Number.isNaN(brevoListId)) {
        brevoPayload.listIds = [brevoListId];
      }

      tasks.push(
        fetch('https://api.brevo.com/v3/contacts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': brevoApiKey,
            Accept: 'application/json',
          },
          body: JSON.stringify(brevoPayload),
        })
          .then((res) => {
            results.brevo = res.ok ? 'saved' : `error_${res.status}`;
          })
          .catch(() => {
            results.brevo = 'network_error';
          })
      );
    }

    await Promise.all(tasks);

    return new Response(
      JSON.stringify({
        ok: true,
        message: "You're in the loop! Your details have been received by The 48 Film Festival.",
        status: results,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Something went wrong submitting your form. Please try again or email ben@the48filmfest.ca.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
