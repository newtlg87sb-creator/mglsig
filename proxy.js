import { next } from '@vercel/functions';
import { checkAlphaMembership } from './lib/alpha-access.js';

const COOKIE_NAME = '__Host-mgl-alpha';

function getCookie(request, name) {
  const cookies = request.headers.get('cookie') || '';
  const prefix = `${name}=`;
  const cookie = cookies.split(';').map(value => value.trim())
    .find(value => value.startsWith(prefix));
  return cookie ? cookie.slice(prefix.length) : '';
}

function redirect(path, requestUrl) {
  const destination = new URL(path, requestUrl);
  return new Response(null, {
    status: 302,
    headers: {
      Location: destination.href,
      'Cache-Control': 'no-store'
    }
  });
}

export default async function proxy(request) {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' }
    });
  }

  const accessToken = getCookie(request, COOKIE_NAME);
  if (!accessToken) {
    const loginUrl = new URL('/main_login.html', url);
    loginUrl.searchParams.set('next', url.pathname);
    return redirect(loginUrl.pathname + loginUrl.search, url);
  }

  try {
    const result = await checkAlphaMembership(accessToken);
    if (result.status === 'allowed') {
      return next();
    }
    if (result.status === 'denied') {
      return redirect('/main_pricing.html?access=alpha-required', url);
    }

    const loginUrl = new URL('/main_login.html', url);
    loginUrl.searchParams.set('next', url.pathname);
    return redirect(loginUrl.pathname + loginUrl.search, url);
  } catch (error) {
    console.error('Protected page access check failed:', error.message);
    return new Response('Alpha access verification is temporarily unavailable.', {
      status: 503,
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': 'text/plain; charset=utf-8'
      }
    });
  }
}
