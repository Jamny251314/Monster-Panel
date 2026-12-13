export const SESSION_AGE_SECONDS = 7 * 24 * 60 * 60;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

export async function readJson(request, limit = 8 * 1024 * 1024) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > limit) throw new HttpError(413, '请求内容过大');
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > limit) throw new HttpError(413, '请求内容过大');
  try {
    return JSON.parse(raw || '{}');
  } catch {
    throw new HttpError(400, '请求不是有效的 JSON');
  }
}

export function cookieToken(request) {
  const cookies = request.headers.get('cookie') || '';
  const match = cookies.split(';').map((part) => part.trim()).find((part) => part.startsWith('yz_session='));
  if (!match) return '';
  try {
    return decodeURIComponent(match.slice('yz_session='.length));
  } catch {
    return '';
  }
}

export function sessionCookie(token, request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `yz_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_AGE_SECONDS}${secure}`;
}

export function clearSessionCookie(request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `yz_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}

export function randomHex(bytes = 32) {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (value) => value.toString(16).padStart(2, '0')).join('');
}

export function requestPath(request) {
  const url = new URL(request.url);
  const rewritten = url.searchParams.get('__route');
  if (rewritten === null) return url.pathname;
  // Vercel 重写会把 /uploads/xxx 也转发到 API 函数；这里保留它的原始路径，
  // 其余 /api/* 请求仍按 __route 还原为真正的路由。
  return rewritten.startsWith('uploads/') ? `/${rewritten}` : `/api/${rewritten}`;
}

export function clientKey(request) {
  return request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0].trim()
    || 'unknown';
}
