export interface PostTimestampInfo {
  sortMs: number;
  iso: string;
  hasTime: boolean;
  formatted: string;
  dateObj: Date | null;
}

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

export function getPostTimestamp(post: { id: string; data: { date?: Date | string } }): PostTimestampInfo {
  const raw = post?.data?.date;
  const idStr = String(post?.id || '');

  // Check filename for embedded timestamp: YYYY-MM-DD-HHmm[ss] or YYYY-MM-DD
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

  // If frontmatter date was date-only (no clock time) but filename has HHmm[ss], merge filename clock time
  if (y > 0 && !hasTime && fnHasTime && fnY === y && fnM === m && fnD === d) {
    hh = fnHH;
    mm = fnMM;
    ss = fnSS;
    hasTime = true;
  }

  // If frontmatter date was missing completely, fall back to filename date/time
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

export function sortPublishedPosts<T extends { id: string; data: { draft?: boolean; date?: Date | string } }>(posts: T[]): T[] {
  return posts
    .filter((post) => !post.data.draft)
    .sort((a, b) => {
      const ta = getPostTimestamp(a).sortMs;
      const tb = getPostTimestamp(b).sortMs;
      if (tb !== ta) return tb - ta;
      return b.id.localeCompare(a.id);
    });
}
