import type { APIRoute } from 'astro';

export const prerender = false;

const ROLE_LABELS: Record<string, string> = {
  filmmaker: 'Filmmaker — I want to Enter The 48',
  volunteer: 'Volunteer / Intern — I want to donate my time',
  sponsor: 'Sponsor / Partner — I want to back The 48',
  community: 'Film Lover — Screenings & News',
  inquiry: 'General Inquiry — Questions, Press & Merch',
};

const DEFAULT_SENDER_GROUPS: Record<string, string> = {
  SENDER_GROUP_MB_FILMMAKER: 'e0Bq03',
  SENDER_GROUP_MB_VOLUNTEER: 'dR7YMw',
  SENDER_GROUP_MB_SPONSOR: 'eXRx7V',
  SENDER_GROUP_MB_COMMUNITY: 'e3GRjp',
  SENDER_GROUP_CA_FILMMAKER: 'e7k8nB',
  SENDER_GROUP_CA_VOLUNTEER: 'b8l8or',
  SENDER_GROUP_CA_SPONSOR: 'e9m6pz',
  SENDER_GROUP_CA_COMMUNITY: 'e0Bq2N',
  SENDER_GROUP_INQUIRY: 'egPYxj',
};

function resolveSenderGroupEnvKey(roleKey: string, province: string): string {
  if (roleKey === 'inquiry') {
    return 'SENDER_GROUP_INQUIRY';
  }
  const region = province.trim() === 'Manitoba' ? 'MB' : 'CA';
  switch (roleKey) {
    case 'filmmaker':
      return `SENDER_GROUP_${region}_FILMMAKER`;
    case 'volunteer':
      return `SENDER_GROUP_${region}_VOLUNTEER`;
    case 'sponsor':
      return `SENDER_GROUP_${region}_SPONSOR`;
    case 'community':
    default:
      return `SENDER_GROUP_${region}_COMMUNITY`;
  }
}

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const contentType = request.headers.get('content-type') || '';
    let name = '';
    let email = '';
    let roleKey = '';
    let province = '';
    let note = '';
    let caslConsent = false;
    let honeypot = '';
    let sourcePage = 'website';

    if (contentType.includes('application/json')) {
      const body = await request.json();
      name = String(body.name || '').trim();
      email = String(body.email || '').trim().toLowerCase();
      roleKey = String(body.roleKey || body.role || '').trim();
      province = String(body.province || '').trim();
      note = String(body.note || '').trim();
      caslConsent = body.caslConsent === true || body.caslConsent === 'true' || body.caslConsent === 'on';
      honeypot = String(body.website || '').trim();
      sourcePage = String(body.sourcePage || 'website').trim();
    } else {
      const form = await request.formData();
      name = String(form.get('name') || '').trim();
      email = String(form.get('email') || '').trim().toLowerCase();
      roleKey = String(form.get('roleKey') || form.get('role') || '').trim();
      province = String(form.get('province') || '').trim();
      note = String(form.get('note') || '').trim();
      caslConsent = form.get('caslConsent') === 'on' || form.get('caslConsent') === 'true';
      honeypot = String(form.get('website') || '').trim();
      sourcePage = String(form.get('sourcePage') || 'website').trim();
    }

    if (honeypot) {
      return new Response(
        JSON.stringify({ ok: true, message: "You're in the Loop! Watch your inbox for updates from The 48." }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!name || !email || !email.includes('@')) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Please enter your name and a valid email address.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!roleKey || !ROLE_LABELS[roleKey]) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Please select how you want to get involved.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!province) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Please select where you are located.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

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
    const roleLabel = ROLE_LABELS[roleKey];
    const groupEnvKey = resolveSenderGroupEnvKey(roleKey, province);

    const runtimeEnv = (locals as any)?.runtime?.env || {};
    const getEnv = (key: string) => String(runtimeEnv[key] || (import.meta.env as any)[key] || '').trim();

    const sheetsWebhookUrl = getEnv('GOOGLE_SHEETS_WEBHOOK_URL');
    const senderApiToken = getEnv('SENDER_API_TOKEN');
    const resolvedGroupId = getEnv(groupEnvKey) || DEFAULT_SENDER_GROUPS[groupEnvKey];

    const tasks: Promise<void>[] = [];
    const results: { sheets: string; sender: string } = {
      sheets: sheetsWebhookUrl ? 'pending' : 'not_configured',
      sender: senderApiToken ? 'pending' : 'not_configured',
    };

    if (sheetsWebhookUrl) {
      tasks.push(
        fetch(sheetsWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            timestamp,
            name,
            email,
            roleKey,
            role: roleLabel,
            province,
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

    if (senderApiToken) {
      const senderPayload = {
        email,
        firstname: name,
        groups: [resolvedGroupId],
        fields: {
          province,
          role: roleLabel,
          note,
        },
        trigger_automation: true,
      };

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
        message: "You're in the Loop! Your details have been received by The 48 Film Festival.",
        name,
        roleKey,
        role: roleLabel,
        province,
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
