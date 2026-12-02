/**
 * App configuration. The API base points at the deployed ShipBots dashboard on
 * Vercel — the same backend the web app and Chrome extension use.
 *
 * Auth: the app signs in via /mobile-login (reusing the web Google login) to get
 * a Bearer token, then calls the real API. Before sign-in — or if FORCE_MOCK is
 * flipped on — it falls back to in-memory fixtures so the UI still renders.
 */

export const API_BASE_URL = 'https://app-snowy-eight-64.vercel.app';

/** Deep link the /mobile-login page redirects back to with the token. */
export const AUTH_RETURN_URL = 'shipbotscs://auth';

/** Force fixtures even when signed in (dev only). Normally false. */
export const FORCE_MOCK = false;

/**
 * Demo mode — for App Review and store screenshots. Entering this code in
 * "Paste a sign-in code instead" signs in to made-up fixtures (api/mock.ts) and
 * never calls the live API, so no real client data is exposed.
 */
export const DEMO_CODE = 'SHIPBOTS-DEMO';
export const DEMO_EMAIL = 'alex@shipbots-demo.com';
/** JWT-shaped (so the email decodes for the greeting) but unsigned; the server
 *  would reject it, and in demo mode it is never sent. */
export const DEMO_TOKEN = 'demo.eyJlbWFpbCI6ImFsZXhAc2hpcGJvdHMtZGVtby5jb20iLCJkZW1vIjp0cnVlfQ.demo';
