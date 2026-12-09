import type { APIRoute } from 'astro';

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
  const runtimeEnv = (locals as any)?.runtime?.env || {};
  const appId = runtimeEnv.SQUARE_APPLICATION_ID || import.meta.env.SQUARE_APPLICATION_ID || '';
  const locationId = runtimeEnv.SQUARE_LOCATION_ID || import.meta.env.SQUARE_LOCATION_ID || '';
  const env = (runtimeEnv.SQUARE_ENV || import.meta.env.SQUARE_ENV || 'sandbox').toLowerCase();

  return new Response(
    JSON.stringify({
      configured: Boolean(appId && locationId),
      applicationId: appId,
      locationId,
      env: env === 'production' ? 'production' : 'sandbox',
      sdkUrl:
        env === 'production'
          ? 'https://web.squarecdn.com/v1/square.js'
          : 'https://sandbox.web.squarecdn.com/v1/square.js',
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    }
  );
};
