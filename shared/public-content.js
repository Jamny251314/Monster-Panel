import { toVisibleContent } from './content-access.js';

export function toPublicContent(content) {
  return toVisibleContent(content, {
    user: null,
    roles: ['guest'],
    permissions: ['content.view'],
  });
}
