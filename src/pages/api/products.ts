import type { APIRoute } from 'astro';

export const prerender = false;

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
    // Try /sync/products first (for Square / connected e-commerce stores),
    // then fall back to /store/products (for Manual Order / API stores).
    let basePath = 'https://api.printful.com/sync/products';
    let listRes = await fetch(`${basePath}?limit=24`, { headers });
    let listData = await listRes.json().catch(() => ({}));

    if (listRes.status === 400) {
      basePath = 'https://api.printful.com/store/products';
      listRes = await fetch(`${basePath}?limit=24`, { headers });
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

    // Fetch variant details (sizes, colors, baked-in retail prices, thumbnails)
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
              const rawName = String(v.name || syncProduct.name || '');
              const shortLabel =
                [v.color, v.size].filter(Boolean).join(' / ') ||
                (rawName.includes(' - ') ? rawName.split(' - ').slice(1).join(' - ') : rawName) ||
                'Standard';

              return {
                syncVariantId: v.id,
                name: rawName,
                label: shortLabel,
                size: v.size || '',
                color: v.color || '',
                price: Number(v.retail_price || 0),
                currency: v.currency || 'CAD',
                image: previewFile?.preview_url || v.product?.image || syncProduct.thumbnail_url || '',
              };
            });

          const validPrices = variants.map((v: any) => v.price).filter((n: number) => n > 0);
          const minPrice = validPrices.length ? Math.min(...validPrices) : 0;

          return {
            id: syncProduct.id,
            name: syncProduct.name,
            thumbnail: variants[0]?.image || syncProduct.thumbnail_url || '',
            minPrice: Number.isFinite(minPrice) ? minPrice : 0,
            currency: variants[0]?.currency || 'CAD',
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
