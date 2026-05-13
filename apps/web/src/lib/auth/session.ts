import { cookies } from 'next/headers';

/**
 * SSR helper for reading the auth flag cookie. The cookie is set client-side
 * after a successful login so the middleware can gate routes; the actual
 * access token is held in memory + localStorage (see lib/api/client.ts).
 */
export async function isAuthenticatedFromCookie(): Promise<boolean> {
  const c = await cookies();
  return c.get('zubbi.auth')?.value === '1';
}
