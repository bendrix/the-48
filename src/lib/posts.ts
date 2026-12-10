export interface PostTimestampInfo {
  sortMs: number;
  iso: string;
  hasTime: boolean;
  formatted: string;
  dateObj: Date | null;
}

export interface TagInfo {
  label: string;
  slug: string;
}

export interface CategoryInfo {
  label: string;
  slug: string;
}

export const CATEGORY_DEFINITIONS: CategoryInfo[] = [
  { slug: 'news', label: 'News' },
  { slug: 'spotlight', label: 'Filmmaker Spotlight' },
  { slug: 'press', label: 'Press Release' },
  { slug: 'community', label: 'Community' },
  { slug: 'events', label: 'Events' },
];

const CATEGORY_MAP: Record<string, CategoryInfo> = {
  news: { slug: 'news', label: 'News' },
  spotlight: { slug: 'spotlight', label: 'Filmmaker Spotlight' },
  'filmmaker spotlight': { slug: 'spotlight', label: 'Filmmaker Spotlight' },
  'filmmaker-spotlight': { slug: 'spotlight', label: 'Filmmaker Spotlight' },
  press: { slug: 'press', label: 'Press Release' },
  'press release': { slug: 'press', label: 'Press Release' },
  'press-release': { slug: 'press', label: 'Press Release' },
  community: { slug: 'community', label: 'Community' },
  events: { slug: 'events', label: 'Events' },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatParts(y: number, m: number, d: number, hh?: number, mm?: number): string {
  const monthLabel = MONTHS[m - 1] || 'Jan';
  const datePart = `${monthLabel} ${d}, ${y}`;
  if (hh === undefined || mm === undefined) return datePart;
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const mmStr = String(mm).padStart(2, '0');
  return `${datePart} · ${h12}:${mmStr} ${period}`;
}

export function getWinnipegNowMs(): number {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Winnipeg',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
    const hour = get('hour') === 24 ? 0 : get('hour');
    return Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
  } catch {
    return Date.now();
  }
}

export function parseDateValue(raw?: Date | string, fallbackId = ''): PostTimestampInfo {
  const idStr = String(fallbackId || '');
  const fnMatch = idStr.match(/(20\d{2})-(\d{2})-(\d{2})(?:-(\d{2})(\d{2})(\d{2})?)?/);
  const fnY = fnMatch ? Number(fnMatch[1]) : 0;
  const fnM = fnMatch ? Number(fnMatch[2]) : 0;
  const fnD = fnMatch ? Number(fnMatch[3]) : 0;
  const fnHasTime = Boolean(fnMatch && fnMatch[4] !== undefined && fnMatch[5] !== undefined);
  const fnHH = fnHasTime ? Number(fnMatch![4]) : 0;
  const fnMM = fnHasTime ? Number(fnMatch![5]) : 0;
  const fnSS = fnMatch && fnMatch[6] !== undefined ? Number(fnMatch[6]) : 0;

  let y = 0, m = 0, d = 0, hh = 0, mm = 0, ss = 0;
  let hasTime = false;

  if (typeof raw === 'string' && raw.trim()) {
    const str = raw.trim();
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (isoMatch) {
      y = Number(isoMatch[1]);
      m = Number(isoMatch[2]);
      d = Number(isoMatch[3]);
      if (isoMatch[4] !== undefined && isoMatch[5] !== undefined) {
        hh = Number(isoMatch[4]);
        mm = Number(isoMatch[5]);
        ss = isoMatch[6] !== undefined ? Number(isoMatch[6]) : 0;
        hasTime = true;
      }
    } else {
      const parsed = new Date(str);
      if (!Number.isNaN(parsed.getTime())) {
        y = parsed.getUTCFullYear();
        m = parsed.getUTCMonth() + 1;
        d = parsed.getUTCDate();
        hh = parsed.getUTCHours();
        mm = parsed.getUTCMinutes();
        ss = parsed.getUTCSeconds();
        hasTime = hh !== 0 || mm !== 0 || ss !== 0;
      }
    }
  } else if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    y = raw.getUTCFullYear();
    m = raw.getUTCMonth() + 1;
    d = raw.getUTCDate();
    hh = raw.getUTCHours();
    mm = raw.getUTCMinutes();
    ss = raw.getUTCSeconds();
    hasTime = hh !== 0 || mm !== 0 || ss !== 0;
  }

  if (y > 0 && !hasTime && fnHasTime && fnY === y && fnM === m && fnD === d) {
    hh = fnHH;
    mm = fnMM;
    ss = fnSS;
    hasTime = true;
  }

  if (y === 0 && fnY > 0) {
    y = fnY;
    m = fnM;
    d = fnD;
    hh = fnHH;
    mm = fnMM;
    ss = fnSS;
    hasTime = fnHasTime;
  }

  if (y === 0) {
    return { sortMs: 0, iso: '', hasTime: false, formatted: '', dateObj: null };
  }

  const sortMs = Date.UTC(y, m - 1, d, hh, mm, ss);
  const pad = (n: number) => String(n).padStart(2, '0');
  const iso = hasTime
    ? `${y}-${pad(m)}-${pad(d)}T${pad(hh)}:${pad(mm)}:${pad(ss)}`
    : `${y}-${pad(m)}-${pad(d)}`;
  const formatted = hasTime ? formatParts(y, m, d, hh, mm) : formatParts(y, m, d);

  return {
    sortMs,
    iso,
    hasTime,
    formatted,
    dateObj: new Date(sortMs),
  };
}

export function getPostTimestamp(post: { id: string; data: { date?: Date | string } }): PostTimestampInfo {
  return parseDateValue(post?.data?.date, post?.id);
}

export function getPostUpdatedTimestamp(post: { id?: string; data: { date?: Date | string; updated?: Date | string } }): PostTimestampInfo | null {
  if (!post?.data?.updated) return null;
  const info = parseDateValue(post.data.updated, '');
  if (info.sortMs <= 0) return null;
  const pub = parseDateValue(post.data.date, post.id || '');
  if (pub.sortMs > 0 && Math.abs(info.sortMs - pub.sortMs) < 60_000) return null;
  return info;
}

export function isPostLive(post: {
  id: string;
  data: { status?: string; draft?: boolean; date?: Date | string };
}): boolean {
  const status = post?.data?.status;
  if (status === 'draft') return false;
  if (!status && post?.data?.draft === true) return false;

  // Only enforce future-date hiding when explicitly set to 'scheduled'
  // ('published' ALWAYS goes live immediately regardless of editor laptop timezone!)
  if (status === 'scheduled') {
    const ts = getPostTimestamp(post);
    if (ts.sortMs > 0 && ts.sortMs > getWinnipegNowMs() + 60_000) {
      return false;
    }
  }
  return true;
}

export function sortPublishedPosts<
  T extends { id: string; data: { status?: string; draft?: boolean; date?: Date | string; pinned?: boolean } }
>(posts: T[]): T[] {
  return posts
    .filter((post) => isPostLive(post))
    .sort((a, b) => {
      const pa = a.data.pinned ? 1 : 0;
      const pb = b.data.pinned ? 1 : 0;
      if (pb !== pa) return pb - pa;
      const ta = getPostTimestamp(a).sortMs;
      const tb = getPostTimestamp(b).sortMs;
      if (tb !== ta) return tb - ta;
      return b.id.localeCompare(a.id);
    });
}

export function getCategoryInfo(raw?: string): CategoryInfo {
  const key = String(raw || 'news').trim().toLowerCase();
  if (CATEGORY_MAP[key]) return CATEGORY_MAP[key];
  const slug = key
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'news';
  const label = String(raw || 'News').trim() || 'News';
  return { slug, label };
}

export function normalizeTag(raw: string): TagInfo | null {
  const cleaned = String(raw || '')
    .replace(/^#+/, '')
    .trim();
  if (!cleaned) return null;
  const slug = cleaned
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) return null;
  return { label: cleaned.replace(/\s+/g, ' '), slug };
}

export function extractInlineHashtags(body?: string): string[] {
  if (!body) return [];
  // Strip fenced code blocks and URLs so #anchors in links aren't mistaken for hashtags
  const cleaned = String(body)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ');
  const found: string[] = [];
  const re = /(?:^|[\s(>])#([A-Za-z][A-Za-z0-9_-]{1,39})\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    found.push(m[1]);
  }
  return found;
}

export function getPostTags(post: { body?: string; data: { tags?: string[] } }): TagInfo[] {
  const rawList = [
    ...(Array.isArray(post?.data?.tags) ? post.data.tags : []),
    ...extractInlineHashtags(post?.body),
  ];
  const seen = new Set<string>();
  const result: TagInfo[] = [];
  for (const item of rawList) {
    const tag = normalizeTag(item);
    if (tag && !seen.has(tag.slug)) {
      seen.add(tag.slug);
      result.push(tag);
    }
  }
  return result;
}

export function getAllTags<T extends { data: { tags?: string[] } }>(posts: T[]): Array<TagInfo & { count: number }> {
  const map = new Map<string, TagInfo & { count: number }>();
  for (const post of posts) {
    for (const tag of getPostTags(post)) {
      const existing = map.get(tag.slug);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(tag.slug, { ...tag, count: 1 });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function resolveMediaPath(raw?: string | null): string | null {
  if (!raw || !String(raw).trim()) return null;
  const s = String(raw).trim();
  const prefixed = s.startsWith('/') || s.startsWith('http') ? s : '/' + s;
  return prefixed.replaceAll(' ', '%20');
}

export function getPostImage(post: {
  data: { featured_image?: string; cover?: string; image?: string };
}): string | null {
  return resolveMediaPath(post?.data?.featured_image || post?.data?.cover || post?.data?.image);
}

export function getPostOgImage(post: {
  data: { seo?: { og_image?: string } | null; featured_image?: string; cover?: string; image?: string };
}): string {
  return (
    resolveMediaPath(post?.data?.seo?.og_image) ||
    getPostImage(post) ||
    '/images/og-the48.jpg'
  );
}

export function getPostExcerpt(post: {
  body?: string;
  data: { excerpt?: string; description?: string };
}): string {
  const direct = post?.data?.excerpt || post?.data?.description;
  if (direct) return direct;
  const plain = String(post?.body || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`[\]()!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return 'Latest news and filmmaker updates from The 48 Film Festival.';
  return plain.length > 165 ? plain.slice(0, 162).trimEnd() + '...' : plain;
}

export function getReadingTime(post: { body?: string; data?: { key_takeaways?: string[] } }): string {
  const text = [
    String(post?.body || ''),
    ...(Array.isArray(post?.data?.key_takeaways) ? post.data.key_takeaways : []),
  ].join(' ');
  const words = text
    .replace(/[#>*_`[\]()!]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
}

export function getRelatedPosts<
  T extends { id: string; data: { category?: string; tags?: string[]; date?: Date | string } }
>(currentPost: T, allPublished: T[], limit = 3): T[] {
  const currentTags = new Set(getPostTags(currentPost).map((t) => t.slug));
  const currentCat = getCategoryInfo(currentPost.data.category).slug;

  return allPublished
    .filter((p) => p.id !== currentPost.id)
    .map((candidate) => {
      const cTags = getPostTags(candidate);
      let score = 0;
      for (const t of cTags) {
        if (currentTags.has(t.slug)) score += 3;
      }
      if (getCategoryInfo(candidate.data.category).slug === currentCat) {
        score += 1;
      }
      return { post: candidate, score, ts: getPostTimestamp(candidate).sortMs };
    })
    .sort((a, b) => b.score - a.score || b.ts - a.ts)
    .slice(0, limit)
    .map((entry) => entry.post);
}

export function extractYouTubeId(raw?: string): string | null {
  const str = String(raw || '').trim();
  if (!str) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;
  const match = str.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}
