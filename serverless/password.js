// 跨平台密码哈希：Node、Vercel Serverless、Cloudflare Workers 都支持 WebCrypto。
// 使用 PBKDF2-SHA-256，避免依赖 Node 专属的 crypto.scrypt。
const encoder = new TextEncoder();
// Cloudflare Workers 的 WebCrypto 对 PBKDF2 迭代次数有上限，统一使用 10 万次以保证三端一致。
const DEFAULT_ITERATIONS = 100000;

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (value) => value.toString(16).padStart(2, '0')).join('');
}

function randomHex(bytes = 16) {
  const values = globalThis.crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (value) => value.toString(16).padStart(2, '0')).join('');
}

function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function derive(password, salt, iterations) {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await globalThis.crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: encoder.encode(salt),
    iterations,
    hash: 'SHA-256',
  }, key, 256);
  return toHex(bits);
}

export const password = {
  algorithm: 'PBKDF2-SHA-256',
  async hash(value) {
    if (typeof value !== 'string' || !value) throw new Error('密码不能为空');
    const salt = randomHex(16);
    const iterations = DEFAULT_ITERATIONS;
    return {
      algo: 'PBKDF2-SHA-256',
      salt,
      hash: await derive(value, salt, iterations),
      params: { iterations },
    };
  },
  async verify(value, record) {
    if (typeof value !== 'string' || !value || !record?.salt || !record?.hash) return false;
    let params = {};
    try {
      params = typeof record.params === 'string' ? JSON.parse(record.params || '{}') : (record.params || {});
    } catch {
      params = {};
    }
    const iterations = Number(params.iterations || record.iterations || DEFAULT_ITERATIONS);
    if (!Number.isInteger(iterations) || iterations < 10000) return false;
    const candidate = await derive(value, record.salt, iterations);
    return safeEqual(candidate, record.hash);
  },
};
