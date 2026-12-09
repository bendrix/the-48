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

  try {
    const listRes = await fetch('https://api.printful.com/store/products?limit=24', {
      headers: { Authorization: `Bearer ${printfulToken}` },
    });

    if (!listRes.ok) {
      return new Response(
        JSON.stringify({ configured: true, error: `Printful API error (${listRes.status})`, products: [] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const listData = await listRes.json();
    const rawProducts = Array.isArray(listData?.result) ? listData.result : [];

    // Fetch variant details (sizes, colors, baked-in retail prices, thumbnails)
    const detailed = await Promise.all(
      rawProducts.map(async (p: any) => {
        try {
          const detailRes = await fetch(`https://api.printful.com/store/products/${p.id}`, {
            headers: { Authorization: `Bearer ${printfulToken}` },
          });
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
              return {
                syncVariantId: v.id,
                name: v.name || syncProduct.name,
                size: v.size || '',
                color: v.color || '',
                price: Number(v.retail_price || 0),
                currency: v.currency || 'CAD',
                image: previewFile?.preview_url || v.product?.image || syncProduct.thumbnail_url || '',
              };
            });

          const minPrice = variants.length
            ? Math.min(...variants.map((v: any) => v.price).filter((n: number) => n > 0))
            : 0;

          return {
            id: syncProduct.id,
            name: syncProduct.name,
            thumbnail: syncProduct.thumbnail_url || variants[0]?.image || '',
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
        products: detailed.filter(Boolean),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=300',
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
