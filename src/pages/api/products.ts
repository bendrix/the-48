import type { APIRoute } from 'astro';

export const prerender = false;

const COLOR_HEX_MAP: Record<string, string> = {
  black: '#141418',
  'jet black': '#111114',
  'solid black': '#141418',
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
  berry: '#8f2d56',
  magenta: '#b82570',
  pink: '#f2a2b8',
  'light pink': '#f5bfd0',
  'soft pink': '#f2b8c6',
  'hot pink': '#e03e87',
  coral: '#e86f68',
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
  mint: '#98d8c8',
  purple: '#5b3a82',
  'team purple': '#522d80',
  lavender: '#b9a3d6',
  brown: '#5c3c28',
  chocolate: '#4b3222',
  coffee: '#523a2c',
};

function resolveColorHex(colorName: string): string {
  const key = colorName.trim().toLowerCase();
  if (!key) return '#666677';
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  // Partial keyword match (longest key wins)
  const keys = Object.keys(COLOR_HEX_MAP).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (key.includes(k)) return COLOR_HEX_MAP[k];
  }
  return '#7a7a8c';
}

function parseColorAndSize(v: any, productName: string): { color: string; size: string } {
  let color = String(v.color || '').trim();
  let size = String(v.size || '').trim();

  if (!color || !size) {
    const rawName = String(v.name || '');
    const suffix = rawName.includes(' - ')
      ? rawName.split(' - ').slice(1).join(' - ').trim()
      : rawName.replace(productName, '').replace(/^[\s\-–—/]+/, '').trim();

    if (suffix.includes('/')) {
      const parts = suffix.split('/').map((s) => s.trim()).filter(Boolean);
      if (!color && parts[0]) color = parts[0];
      if (!size && parts[1]) size = parts[1];
    } else if (!size && suffix) {
      size = suffix;
    }
  }

  return { color: color || 'Standard', size: size || 'One Size' };
}

function inferCategory(name: string): string {
  const n = name.toLowerCase();
  if (/(mug|cup|tumbler|bottle|beanie|hat|cap|snapback|trucker|toque|bucket)/.test(n)) {
    return 'headwear-mugs';
  }
  if (/(hoodie|jacket|anorak|sweatshirt|crewneck|fleece|windbreaker|pullover)/.test(n)) {
    return 'hoodies-jackets';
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
    let basePath = 'https://api.printful.com/sync/products';
    let listRes = await fetch(`${basePath}?limit=36`, { headers });
    let listData = await listRes.json().catch(() => ({}));

    if (listRes.status === 400) {
      basePath = 'https://api.printful.com/store/products';
      listRes = await fetch(`${basePath}?limit=36`, { headers });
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

    const detailed = await Promise.all(
      rawProducts.map(async (p: any) => {
        try {
          const detailRes = await fetch(`${basePath}/${p.id}`, { headers });
          if (!detailRes.ok) return null;
          const detailData = await detailRes.json();
          const syncProduct = detailData?.result?.sync_product || p;
          const syncVariants = Array.isArray(detailData?.result?.sync_variants)
            ? detailData.result.sync_variants
            : [];

          const variants = syncVariants
            .filter((v: any) => v.synced !== false)
            .map((v: any) => {
              const previewFile = Array.isArray(v.files)
                ? v.files.find((f: any) => f.type === 'preview') || v.files[0]
                : null;
              const { color, size } = parseColorAndSize(v, syncProduct.name || '');
              const shortLabel =
                color && color !== 'Standard' ? `${color} / ${size}` : size;

              return {
                syncVariantId: v.id,
                name: String(v.name || syncProduct.name || ''),
                label: shortLabel,
                size,
                color,
                colorHex: resolveColorHex(color),
                price: Number(v.retail_price || 0),
                currency: v.currency || 'CAD',
                image: previewFile?.preview_url || v.product?.image || syncProduct.thumbnail_url || '',
              };
            });

          // Build deduplicated color swatches for instant image switching
          const colorMap = new Map<string, { color: string; hex: string; image: string; minPrice: number }>();
          for (const v of variants) {
            const key = v.color.toLowerCase();
            if (!colorMap.has(key)) {
              colorMap.set(key, {
                color: v.color,
                hex: v.colorHex,
                image: v.image,
                minPrice: v.price,
              });
            } else {
              const existing = colorMap.get(key)!;
              if (!existing.image && v.image) existing.image = v.image;
              if (v.price > 0 && (existing.minPrice === 0 || v.price < existing.minPrice)) {
                existing.minPrice = v.price;
              }
            }
          }

          const colors = Array.from(colorMap.values());
          const validPrices = variants.map((v: any) => v.price).filter((n: number) => n > 0);
          const minPrice = validPrices.length ? Math.min(...validPrices) : 0;

          return {
            id: syncProduct.id,
            name: syncProduct.name,
            category: inferCategory(syncProduct.name || ''),
            thumbnail: variants[0]?.image || syncProduct.thumbnail_url || '',
            minPrice: Number.isFinite(minPrice) ? minPrice : 0,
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
