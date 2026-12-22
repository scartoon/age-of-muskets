// Opens the game in a browser without a window, with its clock stopped. Needs playwright-core and Chromium: set CHROME to its path.
import http from 'node:http';
import { readFile } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = process.env.ROOT || fileURLToPath(new URL('..', import.meta.url)),
  TYPES = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.mp3': 'audio/mpeg',
    '.webp': 'image/webp',
  };

/** { page, errors, tick(seconds, times), look(fn, arg), close() } */
export async function openGame(width = 1280, height = 760) {
  const server = http
      .createServer((q, r) => {
        const path = q.url.split('?')[0],
          file = join(ROOT, path === '/' ? 'index.html' : path);
        readFile(file, (e, data) => {
          r.writeHead(e ? 404 : 200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
          r.end(data);
        });
      })
      .listen(0),
    browser = await chromium.launch({
      executablePath: process.env.CHROME || '/opt/pw-browsers/chromium',
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    }),
    page = await browser.newPage({ viewport: { width, height } }),
    errors = [];
  page.on('console', m => m.type() === 'error' && !/ERR_FAILED/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', e => errors.push(e.stack));
  await page.route('https://fonts.*', r => r.abort());
  await page.addInitScript(() => (window.STOP = 1));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.game, { timeout: 60000 });
  return {
    page,
    errors,
    tick: (dt = 0.1, n = 1) =>
      page.evaluate(([d, n]) => { for (let i = 0; i < n; i++) game.tick(d, d); }, [dt, n]), // prettier-ignore
    look: (fn, arg) => page.evaluate(fn, arg),
    async close() {
      await browser.close();
      server.close();
    },
  };
}
