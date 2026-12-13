// 内容以整份 JSON 保存，读改写之间需要串行化，避免同一实例内互相覆盖。
// 说明：跨实例部署时底层 KV/Redis 本身不具备原子比较写入能力，
// 这里先保证单实例并发（本地服务与单个 Serverless 实例）的一致性。
const tails = new WeakMap();

export async function withContentLock(platform, task) {
  const previous = tails.get(platform) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const tail = previous.then(() => gate);
  tails.set(platform, tail);
  await previous;
  try {
    return await task();
  } finally {
    release();
    if (tails.get(platform) === tail) tails.delete(platform);
  }
}
