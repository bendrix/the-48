// Single source of truth for OWASP + 2026 Production Square PCI & 3DS security headers (matched 1:1 with public/_headers)
export const SECURITY_HEADERS: Record<string, string> = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(self "https://web.squarecdn.com")',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Content-Security-Policy': `default-src 'self'; script-src 'self' https://web.squarecdn.com https://*.squarecdn.com https://js.squareup.com https://*.squareup.com; style-src 'self' 'unsafe-inline' https://web.squarecdn.com https://*.squarecdn.com; frame-src 'self' https://web.squarecdn.com https://*.squarecdn.com https://pci-connect.squareup.com https://*.squareup.com https://geoissuer.cardinalcommerce.com https://centinelapi.cardinalcommerce.com https://www.youtube-nocookie.com; connect-src 'self' https://web.squarecdn.com https://*.squarecdn.com https://pci-connect.squareup.com https://connect.squareup.com https://*.squareup.com https://geoissuer.cardinalcommerce.com https://centinelapi.cardinalcommerce.com https://o160250.ingest.sentry.io; font-src 'self' https://square-fonts-production-f.squarecdn.com https://*.squarecdn.com https://d1g145x70srn7h.cloudfront.net data:; img-src 'self' data: https:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`,
};
