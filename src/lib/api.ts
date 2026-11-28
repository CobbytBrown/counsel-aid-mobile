import { fetch as expoFetch } from 'expo/fetch';

import { config } from './config';
import { supabase } from './supabase';

/** Absolute URL of a Counsel Aid web API route, e.g. apiUrl('/api/study-chat'). */
export function apiUrl(path: string) {
  return `${config.apiUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Bearer header for the signed-in user; the web API authenticates every request with it. */
export async function bearerHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Sign in to continue.');
  return { Authorization: `Bearer ${data.session.access_token}` };
}

/** Streaming-capable fetch for the AI SDK transport. */
export const streamingFetch = expoFetch as unknown as typeof globalThis.fetch;

/** POST JSON to a web API route and return the parsed JSON, surfacing the server's plain-text errors. */
export async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await expoFetch(apiUrl(path), {
    method: 'POST',
    headers: { ...(await bearerHeaders()), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error((await response.text()) || `Request failed (${response.status}).`);
  return (await response.json()) as T;
}
