import { createApiFetch } from '../serverless/router.js';
import { createVercelPlatform } from '../serverless/vercel-platform.js';

const apiFetch = createApiFetch(createVercelPlatform());

export default {
  async fetch(request) {
    return apiFetch(request);
  },
};
