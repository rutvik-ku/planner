import type { Env } from './api/utils';

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, next } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-App-Passcode',
      },
    });
  }

  try {
    const response = await next();
    const cloned = new Response(response.body, response);
    cloned.headers.set('Access-Control-Allow-Origin', '*');
    cloned.headers.set('X-Content-Type-Options', 'nosniff');
    return cloned;
  } catch (err) {
    if (err instanceof Response) {
      return err;
    }
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
