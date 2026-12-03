// Static assets and React Router deep links, through the real Worker entry (assets + API on one origin).
import { describe, expect, it } from 'vitest';
import { exports } from 'cloudflare:workers';

const FRONT_ROUTES = ['/', '/registrar', '/rastrear', '/tarifas', '/admin', '/admin/resumen', '/admin/envios',
  `/admin/envios/${crypto.randomUUID()}`, '/admin/tarifas', '/ruta-que-no-existe'];

describe('frontend served by Workers Static Assets', () => {
  it('every front route returns index.html on reload', async () => {
    for (const path of FRONT_ROUTES) {
      const r = await exports.default.fetch(`https://zeus.test${path}`);
      expect(r.status, path).toBe(200);
      expect(r.headers.get('content-type'), path).toMatch(/text\/html/);
      expect(await r.text(), path).toContain('<div id="root">');
    }
  });

  it('serves built files from /public', async () => {
    const r = await exports.default.fetch('https://zeus.test/favicon.svg');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toMatch(/svg/);
  });

  it('GET /api (no trailing path) reaches the Worker, not index.html', async () => {
    const r = await exports.default.fetch('https://zeus.test/api', { headers: { 'cf-connecting-ip': '10.9.9.7' } });
    expect(r.status).toBe(200);
    expect(await r.text()).toBe('Zeus Express API');
  });

  it('API paths are not swallowed by the SPA fallback', async () => {
    const r = await exports.default.fetch('https://zeus.test/api/does-not-exist', { headers: { 'cf-connecting-ip': '10.9.9.9' } });
    expect(r.status).toBe(404);
    expect(r.headers.get('content-type')).toMatch(/application\/json/);
  });

  it('the front and the API work on the same origin', async () => {
    const r = await exports.default.fetch('https://zeus.test/api/pricing/destinations', { headers: { 'cf-connecting-ip': '10.9.9.8' } });
    expect(r.status).toBe(200);
    const body = await r.json<{ success: boolean; data: unknown }>();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });
});
