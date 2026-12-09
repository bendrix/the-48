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

    // Silent anti-spam trap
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

    // Read secrets safely from Cloudflare Workers runtime env
    const runtimeEnv = (locals as any)?.runtime?.env || {};
    const sheetsWebhookUrl = runtimeEnv.GOOGLE_SHEETS_WEBHOOK_URL || import.meta.env.GOOGLE_SHEETS_WEBHOOK_URL;
    const senderApiToken = runtimeEnv.SENDER_API_TOKEN || import.meta.env.SENDER_API_TOKEN;
    const senderGroupId = runtimeEnv.SENDER_GROUP_ID || import.meta.env.SENDER_GROUP_ID;

    const tasks: Promise<void>[] = [];
    const results: { sheets: string; sender: string } = {
      sheets: sheetsWebhookUrl ? 'pending' : 'not_configured',
      sender: senderApiToken ? 'pending' : 'not_configured',
    };

    // 1. Save full record to Google Sheets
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

    // 2. Add subscriber to Sender (sender.net API v2)
    if (senderApiToken) {
      const senderPayload: Record<string, unknown> = {
        email,
        firstname: name,
        trigger_automation: true,
      };
      if (senderGroupId) {
        senderPayload.groups = [String(senderGroupId).trim()];
      }

      tasks.push(
        fetch('https://api.sender.net/v2/subscribers', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${senderApiToken}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(senderPayload),
        })
          .then((res) => {
            results.sender = res.ok ? 'saved' : `error_${res.status}`;
          })
          .catch(() => {
            results.sender = 'network_error';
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
