import type { APIRoute } from 'astro';

export const prerender = false;

const COLOR_HEX_MAP: Record<string, string> = {
  black: '#141418',
  'jet black': '#111114',
  'solid black': '#141418',
  'black heather': '#24252a',
  white: '#f4f4f6',
  natural: '#ece4d4',
  cream: '#f3ead8',
  ivory: '#f7f3e8',
  sand: '#d4c3a3',
  tan: '#c8b08a',
  khaki: '#b8a682',
  stone: '#a8a296',
  ash: '#d6d8db',
  'sport grey': '#a7abb0',
  'athletic heather': '#9fa4aa',
  heather: '#969ba1',
  grey: '#7e838a',
  gray: '#7e838a',
  'dark grey': '#474b52',
  'dark grey heather': '#4a4e54',
  'dark heather': '#474a51',
  charcoal: '#363940',
  'charcoal heather': '#3e424a',
  graphite: '#3a3d45',
  navy: '#1d2b44',
  'dark navy': '#152036',
  'french navy': '#1e2c45',
  'heather navy': '#2e3c56',
  'true royal': '#1f54a8',
  'heather true royal': '#3a6db8',
  royal: '#2155b3',
  blue: '#2563eb',
  aqua: '#1696b8',
  'carolina blue': '#7ba4db',
  'light blue': '#9ac2e6',
  'sky blue': '#87ceeb',
  'slate blue': '#5b7088',
  'ocean blue': '#2a6f97',
  teal: '#1f7a7a',
  turquoise: '#2aa198',
  red: '#c81e2b',
  'true red': '#c81e2b',
  crimson: '#a61c2b',
  cardinal: '#8c1d2c',
  maroon: '#631d28',
  burgundy: '#661d2a',
  oxblood: '#591c22',
  berry: '#8f2d56',
  magenta: '#b82570',
  pink: '#f2a2b8',
  'light pink': '#f5bfd0',
  'soft pink': '#f2b8c6',
  'hot pink': '#e03e87',
  coral: '#e86f68',
  peach: '#f4b69c',
  orange: '#e06224',
  rust: '#9e472a',
  gold: '#e8b000',
  yellow: '#f2c94c',
  mustard: '#d4a017',
  green: '#246b42',
  'forest green': '#1e442f',
  'irish green': '#26874a',
  'kelly green': '#228b4d',
  'military green': '#4f5841',
  olive: '#5b6340',
  'army green': '#4b5338',
  sage: '#8ca08c',
  mint: '#98d8c8',
  purple: '#5b3a82',
  'team purple': '#522d80',
  lavender: '#b9a3d6',
  lilac: '#c5b0de',
  brown: '#5c3c28',
  chocolate: '#4b3222',
  coffee: '#523a2c',
};

const SIZE_PATTERN = /^(?:xx?s|xs|s|m|l|xl|2xl|3xl|4xl|5xl|xxl|xxxl|xxxxl|one\s*size|osfa|11\s*oz|15\s*oz|20\s*oz)$/i;

function resolveColorHex(colorName: string): string {
  const key = colorName.trim().toLowerCase();
  if (!key) return '#666677';
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  const keys = Object.keys(COLOR_HEX_MAP).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (key.includes(k)) return COLOR_HEX_MAP[k];
  }
  return '#7a7a8c';
}

function cleanProductTitle(raw: string): string {
  return String(raw || '')
    .replace(/\*+\s*all\s+shipping\s*[+&]\s*taxes?\s+included\s*\*+/gi, '')
    .replace(/\*+\s*shipping\s*[+&]?\s*taxes?\s+included\s*\*+/gi, '')
    .replace(/\(\s*all\s+shipping\s*[+&]\s*taxes?\s+included\s*\)/gi, '')
    .replace(/\s*\|\s*yupoong\s*6245cm\b/gi, '')
    .replace(/\byupoong\s*6245cm\b/gi, '')
    .replace(/\byupoong\s*1501kc\b/gi, '')
    .replace(/\bsportsman\s*sp15\b/gi, '')
    .replace(/\s*\|\s*bella\s*\+\s*canvas\s*3001\b/gi, '')
    .replace(/\s*\|\s*bella\s*\+\s*canvas\s*3719\b/gi, '')
    .replace(/\s*\|\s*bella\s*\+\s*canvas\s*3413\b/gi, '')
    .replace(/\botto\s+cap\s+104-1018\b/gi, 'Otto Cap')
    .replace(/\botto\s+cap\s+39-165\b/gi, 'Otto Cap')
    .replace(/\b104-1018\b/gi, '')
    .replace(/\b6245cm\b/gi, '')
    .replace(/\bsol['’]s\s*32000\b/gi, '')
    .replace(/\s*\|\s*$/g, '')
    .replace(/\s*\*+\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isExcludedProduct(name: string): boolean {
  const n = name.toLowerCase();
  // Hide the 3 ISO items requested by the Architect
  if (n.includes('iso basics') || n.includes('iso art')) return true;
  if (/iso/.test(n) && /(t-shirt|tee|shirt|mug)/.test(n)) return true;
  return false;
}

function parseColorAndSize(v: any, rawProductName: string): { color: string; size: string } {
  let color = String(v.color || '').trim();
  let size = String(v.size || '').trim();

  if (!color || !size) {
    const rawName = String(v.name || '');
    // Strip the exact product name prefix (case-insensitive) so hyphens inside "J-Cut" or "T-Shirt" never break splitting
    let suffix = rawName;
    if (rawProductName && rawName.toLowerCase().startsWith(rawProductName.toLowerCase())) {
      suffix = rawName.slice(rawProductName.length);
    } else if (rawName.includes(' - ')) {
      suffix = rawName.split(' - ').slice(1).join(' - ');
    }
    suffix = cleanProductTitle(suffix).replace(/^[\s\-–—/|:]+/, '').trim();

    if (suffix) {
      const tokens = suffix
        .split(/\s*(?:\/|\s-\s|,|\|)\s*/)
        .map((t) => t.trim())
        .filter(Boolean);

      for (const tok of tokens) {
        if (!size && SIZE_PATTERN.test(tok)) {
          size = tok.toUpperCase();
        } else if (!color && !SIZE_PATTERN.test(tok)) {
          color = tok;
        }
      }

      // Fallback if 2 tokens remained and neither matched regex
      if (tokens.length >= 2) {
        if (!color) color = tokens[0];
        if (!size) size = tokens[1];
      } else if (tokens.length === 1 && !size && !color) {
        size = tokens[0];
      }
    }
  }

  return { color: color || 'Standard', size: size || 'One Size' };
}

function inferCategory(name: string): string {
  const n = name.toLowerCase();
  if (/(mug|cup|tumbler|bottle|sticker|decal|sheet)/.test(n)) {
    return 'mugs-stickers';
  }
  if (/(beanie|hat|cap|snapback|trucker|toque|bucket)/.test(n)) {
    return 'headwear';
  }
  if (/(hoodie|windbreaker|jacket|anorak|sweatshirt|crewneck|fleece|pullover)/.test(n)) {
    return 'hoodies-windbreakers';
  }
  return 'tees';
}

export const GET: APIRoute = async ({ locals }) => {
  const runtimeEnv = (locals as any)?.runtime?.env || {};
  const printfulToken = runtimeEnv.PRINTFUL_API_TOKEN || import.meta.env.PRINTFUL_API_TOKEN;

  if (!printfulToken) {
    return new Response(
      JSON.stringify({ configured: false, products: [] }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=60',
        },
      }
    );
  }

  const headers = { Authorization: `Bearer ${printfulToken}` };

  try {
    let basePath = 'https://api.printful.com/store/products';
    let listRes = await fetch(`${basePath}?limit=100`, { headers });
    let listData = await listRes.json().catch(() => ({}));

    if (listRes.status === 400) {
      basePath = 'https://api.printful.com/sync/products';
      listRes = await fetch(`${basePath}?limit=100`, { headers });
      listData = await listRes.json().catch(() => ({}));
    }

    if (!listRes.ok) {
      const detail =
        (typeof listData?.result === 'string' && listData.result) ||
        listData?.error?.message ||
        `Printful API error (${listRes.status})`;
      return new Response(
        JSON.stringify({
          configured: true,
          error: detail,
          status: listRes.status,
          products: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const rawProducts = Array.isArray(listData?.result) ? listData.result : [];
    const visibleRaw = rawProducts.filter((p: any) => !isExcludedProduct(String(p?.name || '')));
    if (visibleRaw.length > 35) {
      console.warn(JSON.stringify({ event: 'CATALOG_NEAR_SUBREQUEST_CEILING', count: visibleRaw.length }));
    }
    const cappedRaw = visibleRaw.slice(0, 44);

    const detailed = await Promise.all(
      cappedRaw.map(async (p: any) => {
        try {
          const detailRes = await fetch(`${basePath}/${p.id}`, { headers });
          if (!detailRes.ok) return null;
          const detailData = await detailRes.json();
          const syncProduct = detailData?.result?.sync_product || p;
          const rawTitle = String(syncProduct.name || p.name || '');
          if (isExcludedProduct(rawTitle)) return null;

          const baseCleanTitle = cleanProductTitle(rawTitle);
          const syncVariants = Array.isArray(detailData?.result?.sync_variants)
            ? detailData.result.sync_variants
            : [];

          const hasEmbEarly =
            syncVariants.some(
              (v: any) =>
                Array.isArray(v.files) &&
                v.files.some((f: any) => /embroid/i.test(String(f?.type || '')))
            ) || /(embroid|stitch)/i.test(rawTitle);

          let cleanTitle = baseCleanTitle;
          if (/^unisex\s+staple\s+t-?shirt$/i.test(cleanTitle)) {
            cleanTitle = hasEmbEarly
              ? 'Embroidered 48 Logo Tee (Unisex)'
              : '48 Logo Tee (Unisex)';
          } else if (/^classic\s+dad\s+hat$/i.test(cleanTitle)) {
            cleanTitle = 'Embroidered 48 Logo Classic Dad Cap';
          } else if (/^distressed\s+dad\s+hat(?:\s*\|\s*otto\s+cap)?$/i.test(cleanTitle)) {
            cleanTitle = 'Embroidered 48 Logo Otto Cap';
          }

          const variants = syncVariants
            .filter((v: any) => {
              if (v.synced === false || v.is_ignored === true) return false;
              const avail = String(v.availability_status || '').toLowerCase();
              return !['discontinued', 'out_of_stock', 'supplier_out_of_stock'].includes(avail);
            })
            .map((v: any) => {
              const previewFile = Array.isArray(v.files)
                ? v.files.find((f: any) => f.type === 'preview') || v.files[0]
                : null;
              const { color, size } = parseColorAndSize(v, rawTitle);
              const shortLabel =
                color && color !== 'Standard' ? `${color} / ${size}` : size;

              return {
                syncVariantId: v.id,
                name: cleanTitle,
                label: shortLabel,
                size,
                color,
                colorHex: resolveColorHex(color),
                price: Number(v.retail_price || 0),
                currency: v.currency || 'CAD',
                image: previewFile?.preview_url || v.product?.image || syncProduct.thumbnail_url || '',
              };
            });

          const colorMap = new Map<
            string,
            { color: string; hex: string; image: string; minPrice: number; maxPrice: number }
          >();
          for (const v of variants) {
            const key = v.color.toLowerCase();
            if (!colorMap.has(key)) {
              colorMap.set(key, {
                color: v.color,
                hex: v.colorHex,
                image: v.image,
                minPrice: v.price,
                maxPrice: v.price,
              });
            } else {
              const existing = colorMap.get(key)!;
              if (!existing.image && v.image) existing.image = v.image;
              if (v.price > 0 && (existing.minPrice === 0 || v.price < existing.minPrice)) {
                existing.minPrice = v.price;
              }
              if (v.price > existing.maxPrice) {
                existing.maxPrice = v.price;
              }
            }
          }

          const colors = Array.from(colorMap.values());
          const validPrices = variants.map((v: any) => v.price).filter((n: number) => n > 0);
          const minPrice = validPrices.length ? Math.min(...validPrices) : 0;
          const maxPrice = validPrices.length ? Math.max(...validPrices) : 0;

          // Auto-detect decoration method (embroidery vs. ink print) from Printful file placements or title
          const hasEmbroideryFile = syncVariants.some(
            (v: any) =>
              Array.isArray(v.files) &&
              v.files.some((f: any) => /embroid/i.test(String(f?.type || '')))
          );
          const isEmbroidered = hasEmbroideryFile || /(embroid|stitch)/i.test(rawTitle);

          // Auto-detect blank model (e.g., Bella+Canvas 3001, 3413, 3719, SOL'S 32000) & Heather weave
          const blankSource = [
            rawTitle,
            ...syncVariants.slice(0, 3).map((v: any) => String(v?.product?.name || '')),
          ].join(' ');
          let blankModel = '';
          if (/\b3413\b|tri-?blend/i.test(blankSource)) blankModel = '3413';
          else if (/\b3001\b|staple t-?shirt/i.test(blankSource)) blankModel = '3001';
          else if (/\b3719\b|sponge fleece/i.test(blankSource)) blankModel = '3719';
          else if (/\b32000\b|windbreaker/i.test(blankSource)) blankModel = '32000';

          const isHeather =
            /heather/i.test(rawTitle) ||
            colors.some((c) => /heather/i.test(String(c.color || '')));

          return {
            id: syncProduct.id,
            name: cleanTitle,
            category: inferCategory(cleanTitle),
            decoration: isEmbroidered ? 'embroidery' : 'print',
            isEmbroidered,
            blankModel,
            isHeather,
            thumbnail: variants[0]?.image || syncProduct.thumbnail_url || '',
            minPrice: Number.isFinite(minPrice) ? minPrice : 0,
            maxPrice: Number.isFinite(maxPrice) ? maxPrice : 0,
            currency: variants[0]?.currency || 'CAD',
            colors,
            variants,
          };
        } catch {
          return null;
        }
      })
    );

    return new Response(
      JSON.stringify({
        configured: true,
        source: basePath.includes('/sync/') ? 'sync_products' : 'store_products',
        products: detailed.filter(Boolean),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=180',
        },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ configured: true, error: 'Unable to reach Printful right now.', products: [] }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
