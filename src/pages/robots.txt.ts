import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => new Response(
  `User-agent: *\n${site ? 'Allow: /' : 'Disallow: /'}\n`,
  { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
);
