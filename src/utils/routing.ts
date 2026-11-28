import type { NavSection } from '../types/security';

export const APP_BASE_PATH = '/AhS-Security/';

const VALID_SECTIONS: readonly NavSection[] = [
  'dashboard',
  'roster',
  'live-map',
  'staff',
  'communications',
  'officer-profile',
  'officer-dashboard',
  'attendance',
  'extra',
  'leave',
  'incident',
  'complainant',
  'duty',
];

export interface ParsedRoute {
  section: NavSection;
  officerId?: string;
  rosterSiteFilter?: string;
}

function isValidSection(value: string): value is NavSection {
  return (VALID_SECTIONS as readonly string[]).includes(value);
}

/**
 * Strips a known deployment subpath (such as `/AhS-Security/`) from a pathname.
 */
export function stripBasePath(pathname: string, basePath = APP_BASE_PATH): string {
  const normalizedBase = basePath.endsWith('/') ? basePath.slice(0, -1) : basePath;
  if (normalizedBase && normalizedBase !== '/' && pathname.startsWith(normalizedBase)) {
    const rest = pathname.slice(normalizedBase.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  return pathname || '/';
}

/**
 * Resolves a public/static relative asset path safely against Vite's BASE_URL.
 */
export function resolveAssetPath(
  relativePath: string,
  baseUrl = import.meta.env?.BASE_URL ?? '/'
): string {
  const cleanRel = relativePath.replace(/^\/+/, '');
  const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${cleanBase}${cleanRel}`;
}

/**
 * Parses the application route from hash (`#/roster`, `#/officer/off-james`) first,
 * then falls back to pathname (with GitHub Pages `/AhS-Security/` subpath stripped).
 * Unknown routes safely default to `{ section: 'dashboard' }`.
 */
export function parseAppRoute(
  locationLike: { hash?: string; pathname?: string; search?: string },
  basePath = APP_BASE_PATH
): ParsedRoute {
  const rawHash = (locationLike.hash ?? '').trim();
  const hasHashRoute = rawHash.startsWith('#');
  const rawRoute = hasHashRoute
    ? rawHash.slice(1)
    : stripBasePath(locationLike.pathname ?? '/', basePath);

  const [rawPathPart, rawQueryPart] = rawRoute.split('?');
  const segments = rawPathPart
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);

  if (segments.length === 0) {
    return { section: 'dashboard' };
  }

  const [first, second] = segments;

  if ((first === 'officer' || first === 'officer-profile') && second) {
    return {
      section: 'officer-profile',
      officerId: decodeURIComponent(second),
    };
  }

  if (first === 'roster') {
    const queryStr = rawQueryPart ?? (hasHashRoute ? '' : (locationLike.search ?? '').replace(/^\?/, ''));
    const params = new URLSearchParams(queryStr);
    const site = params.get('site');
    return {
      section: 'roster',
      rosterSiteFilter: site && site.trim() ? site.trim() : undefined,
    };
  }

  if (isValidSection(first)) {
    return { section: first };
  }

  return { section: 'dashboard' };
}

/**
 * Builds a static-hosting-safe hash URL (`#/roster`, `#/officer/off-james`, etc.).
 */
export function buildAppHash(
  section: NavSection,
  options?: { officerId?: string; site?: string }
): string {
  if (section === 'officer-profile' && options?.officerId) {
    return `#/officer/${encodeURIComponent(options.officerId)}`;
  }
  if (section === 'roster' && options?.site && options.site !== 'ALL') {
    const params = new URLSearchParams({ site: options.site });
    return `#/roster?${params.toString()}`;
  }
  return `#/${section}`;
}
