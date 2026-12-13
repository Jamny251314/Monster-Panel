import { createApiFetch } from '../serverless/router.js';
import { createCloudflarePlatform } from '../serverless/cloudflare-platform.js';

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api' || path.startsWith('/api/') || path.startsWith('/uploads/')) {
      return createApiFetch(createCloudflarePlatform(env))(request);
    }
    return env.ASSETS.fetch(request);
  },
};
