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

const MAX_NOTE_CHARS = 1500;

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

function mergeUnique(existingStr: string, newVal: string, sep = ' | '): string {
  const parts = String(existingStr || '')
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean);
  const candidate = String(newVal || '').trim();
  if (candidate) {
    const lowerSet = new Set(parts.map((p) => p.toLowerCase()));
    if (!lowerSet.has(candidate.toLowerCase())) {
      parts.push(candidate);
    }
  }
  return parts.join(sep);
}

function mergeNotes(existingNote: string, newNote: string, dateStr: string, province: string, roleKey: string): string {
  const cleanExisting = String(existingNote || '').trim();
  const cleanNew = String(newNote || '').trim();
  if (!cleanNew) {
    return cleanExisting;
  }
  const entry = `[${dateStr} | ${province} | ${roleKey}] ${cleanNew}`;
  const combined = cleanExisting ? `${entry}\n---\n${cleanExisting}` : entry;
  if (combined.length <= MAX_NOTE_CHARS) {
    return combined;
  }
  return combined.slice(0, MAX_NOTE_CHARS - 3).trimEnd() + '...';
}

interface ExistingSenderData {
  lastname: string;
  groups: string[];
  fields: {
    province: string;
    role: string;
    note: string;
    source_page: string;
    submission_count: number;
  };
}

function extractSenderSubscriber(raw: any): ExistingSenderData {
  const sub = raw?.data ?? raw ?? {};
  const fields: Record<string, string> = {};

  // Handle Sender.net v2 array-of-objects (`columns` or `fields`) AND flat key-value objects
  const rawFieldSources = [sub.fields, sub.columns];
  for (const src of rawFieldSources) {
    if (Array.isArray(src)) {
      for (const item of src) {
        const rawKey = String(item?.title || item?.key || item?.name || '').trim().toLowerCase();
        if (rawKey && item?.value !== undefined && item?.value !== null) {
          fields[rawKey] = String(item.value).trim();
        }
      }
    } else if (src && typeof src === 'object') {
      for (const [k, v] of Object.entries(src)) {
        if (v !== undefined && v !== null) {
          fields[k.trim().toLowerCase()] = String(v).trim();
        }
      }
    }
  }

  // Handle `groups` as array of `{ id }` objects or string IDs
  const groupIds: string[] = [];
  if (Array.isArray(sub.groups)) {
    for (const g of sub.groups) {
      const id = typeof g === 'string' ? g.trim() : String(g?.id || '').trim();
      if (id) groupIds.push(id);
    }
  }

  return {
    lastname: String(sub.lastname || '').trim(),
    groups: groupIds,
    fields: {
      province: fields.province || '',
      role: fields.role || '',
      note: fields.note || '',
      source_page: fields.source_page || '',
      submission_count: Number(fields.submission_count) || 0,
    },
  };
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
    const consentDate = timestamp.slice(0, 10);
    const roleLabel = ROLE_LABELS[roleKey];
    const groupEnvKey = resolveSenderGroupEnvKey(roleKey, province);

    const nameParts = name.trim().split(/\s+/);
    const firstname = nameParts[0] || name;
    const lastname = nameParts.slice(1).join(' ');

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
            firstname,
            lastname,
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
      tasks.push(
        (async () => {
          const authHeaders = {
            Authorization: `Bearer ${senderApiToken}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          };

          // 1. Look up existing subscriber for zero-overwrite merge
          let existing: ExistingSenderData = {
            lastname: '',
            groups: [],
            fields: {
              province: '',
              role: '',
              note: '',
              source_page: '',
              submission_count: 0,
            },
          };

          try {
            const lookupRes = await fetch(
              `https://api.sender.net/v2/subscribers/${encodeURIComponent(email)}`,
              { method: 'GET', headers: authHeaders }
            );
            if (lookupRes.ok) {
              const lookupJson = await lookupRes.json().catch(() => null);
              if (lookupJson) {
                existing = extractSenderSubscriber(lookupJson);
              }
            }
          } catch {
            // Treat lookup network failure as new subscriber and proceed safely
          }

          // 2. Apply zero-overwrite merge rules
          const mergedLastname = lastname || existing.lastname;
          const mergedProvince = mergeUnique(existing.fields.province, province);
          const mergedRole = mergeUnique(existing.fields.role, roleLabel);
          const mergedSourcePage = mergeUnique(existing.fields.source_page, sourcePage);
          const nextCount = (Number(existing.fields.submission_count) || 0) + 1;
          const mergedNote = mergeNotes(existing.fields.note, note, consentDate, province, roleKey);
          const mergedGroupIds = Array.from(
            new Set([...existing.groups, resolvedGroupId].filter(Boolean))
          );

          const senderPayload = {
            email,
            firstname,
            lastname: mergedLastname,
            groups: mergedGroupIds,
            fields: {
              province: mergedProvince,
              role: mergedRole,
              note: mergedNote,
              source_page: mergedSourcePage,
              submission_count: nextCount,
              casl_consent: 'YES — Website Form',
              casl_consent_date: consentDate,
            },
            trigger_automation: true,
          };

          // 3. Upsert merged subscriber record
          try {
            const postRes = await fetch('https://api.sender.net/v2/subscribers', {
              method: 'POST',
              headers: authHeaders,
              body: JSON.stringify(senderPayload),
            });
            results.sender = postRes.ok ? 'saved' : `error_${postRes.status}`;
          } catch {
            results.sender = 'network_error';
          }
        })()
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
