/* eslint-disable react-hooks/rules-of-hooks -- Playwright's use is a fixture callback, not React. */
import { test as base, expect } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Duplex } from 'node:stream';
import type { Socket } from 'node:net';
import { join } from 'node:path';

/** Optional in-process HTTP adapter for sandboxed hosts that prohibit localhost sockets.
 * Uses Vite's actual dev middleware; application modules and source engine stubs stay identical.
 * No audio, DOM or browser API is replaced by this adapter.
 */
export const test = base.extend<object, { offlineVite: ViteDevServer | null }>({
  offlineVite: [
    async ({ browserName }, use) => {
      void browserName;
      const server =
        process.env.OFFLINE_BROWSER === '1'
          ? await createServer({
              cacheDir: join(process.cwd(), 'node_modules/.vite-offline-' + process.pid),
              server: { middlewareMode: true, hmr: false, allowedHosts: ['sous.test'] },
              appType: 'spa',
            })
          : null;
      await use(server);
      await server?.close();
    },
    { scope: 'worker' },
  ],
  page: async ({ page, offlineVite }, use) => {
    if (offlineVite)
      await page.route('https://sous.test/**', async (route) => {
        const url = new URL(route.request().url());
        const bytes: Buffer[] = [];
        const socket = new Duplex({
          read() {},
          write(chunk, _encoding, done) {
            bytes.push(Buffer.from(chunk));
            done();
          },
        });
        const req = new IncomingMessage(socket as Socket);
        req.url = url.pathname + url.search;
        req.method = route.request().method();
        req.headers = { ...route.request().headers(), host: 'sous.test' };
        const res = new ServerResponse(req);
        res.assignSocket(socket as Socket);
        await new Promise<void>((resolve) => {
          res.on('finish', resolve);
          offlineVite.middlewares(req, res, () => {
            res.statusCode = 404;
            res.end('Not found');
          });
          req.push(null);
        });
        const raw = Buffer.concat(bytes),
          split = raw.indexOf('\r\n\r\n');
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(res.getHeaders()))
          if (value != null && !['transfer-encoding', 'connection', 'content-length'].includes(key))
            headers[key] = String(value);
        let body = raw.subarray(split + 4);
        if (res.getHeader('transfer-encoding') === 'chunked') {
          const chunks: Buffer[] = [];
          let at = 0;
          while (at < body.length) {
            const eol = body.indexOf('\r\n', at),
              size = parseInt(body.subarray(at, eol).toString(), 16);
            if (!size) break;
            chunks.push(body.subarray(eol + 2, eol + 2 + size));
            at = eol + 2 + size + 2;
          }
          body = Buffer.concat(chunks);
        }
        await route.fulfill({ status: res.statusCode, headers, body });
      });
    await use(page);
  },
});
export { expect };
