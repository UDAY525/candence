/**
 * Configurable API base URL for split-origin production deployments.
 * Leave empty in local Vite dev, Docker Nginx, or Caddy same-origin setups.
 */
export const API_BASE_URL: string = (
  (import.meta.env['VITE_API_BASE_URL'] as string | undefined) ?? ''
).replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}
