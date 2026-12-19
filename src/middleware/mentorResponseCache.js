import { createHash } from 'node:crypto';
import {
  getCachedJson,
  setCachedJson,
  invalidateCachedKeysForUser,
  registerCachedKeyForUser,
} from '../utils/upstashCache.js';

const TTL_SECONDS = 5;
const PREFIX = 'mentor:v1:response';

// Student-scoped mentor endpoints must always execute live active-term
// authorization checks rather than serving cached responses.
const SENSITIVE_PATH_PATTERN =
  /\/(students|attendance|academics|research|reports?|co-curricular|cocurricular|extra-curricular|extracurricular|certificates?|internships?|projects?)\b/i;

const shouldBypassForAuth = (originalUrl = '') => {
  const path = String(originalUrl).split('?')[0];
  return SENSITIVE_PATH_PATTERN.test(path);
};

export async function mentorResponseCache(req, res, next) {
  const userId = req.user?.id;
  if (!userId) return next();

  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    await invalidateCachedKeysForUser(userId);
    return next();
  }

  if (req.method !== 'GET') return next();

  if (shouldBypassForAuth(req.originalUrl)) {
    res.set('Cache-Control', 'private, no-store');
    return next();
  }

  const bypassRead =
    /no-cache|no-store/i.test(req.get('Cache-Control') || '') ||
    /no-cache/i.test(req.get('Pragma') || '');

  const urlHash = createHash('sha256')
    .update(req.originalUrl)
    .digest('hex');

  const cacheKey = `${PREFIX}:${userId}:${urlHash}`;

  if (!bypassRead) {
    const cached = await getCachedJson(cacheKey);

    if (cached?.statusCode === 200 && cached.body !== undefined) {
      res.set('X-Mentor-Cache', 'HIT');
      res.set('Cache-Control', 'private, no-store');
      return res.status(cached.statusCode).json(cached.body);
    }
  }

  const originalJson = res.json.bind(res);

  res.json = (body) => {
    const statusCode = res.statusCode;
    const hasSetCookie = Boolean(res.getHeader('Set-Cookie'));
    const isDashboardOverview =
      req.originalUrl.split('?')[0].endsWith('/dashboard/overview');

    const noStore = /no-store/i.test(
      String(res.getHeader('Cache-Control') || '')
    );

    const shouldCache =
      statusCode === 200 &&
      !hasSetCookie &&
      (!noStore || isDashboardOverview) &&
      body !== undefined;

    res.set('Cache-Control', 'private, no-store');

    if (!shouldCache) return originalJson(body);

    res.set('X-Mentor-Cache', 'MISS');

    // Finish the Redis write before sending the response.
    void (async () => {
      try {
        const saved = await setCachedJson(
          cacheKey,
          { statusCode, body },
          TTL_SECONDS
        );

        if (saved) {
          await registerCachedKeyForUser(
            userId,
            cacheKey,
            TTL_SECONDS
          );
        } else {
          console.error('[Mentor cache] Redis write returned false');
        }
      } catch (error) {
        console.error('[Mentor cache] Write error:', error?.message);
      }

      originalJson(body);
    })();

    return res;
  };

  return next();
}
