// Opens the film in Chromium for stills and offline rendering.
// Uses Mesa's software GL under Xvfb when DISPLAY is set (about 4x faster than SwiftShader).
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function open(w, h, extra = '') {
  const gl = process.env.DISPLAY ? { headless: false, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--no-sandbox'] } : { args: ['--no-sandbox'] };
  const browser = await chromium.launch({ channel: 'chromium', ...gl });
  const page = await browser.newPage({ viewport: { width: Math.max(w, 320), height: Math.max(h, 240) } });
  const log = [];
  page.on('console', m => log.push(m.text())); page.on('pageerror', e => log.push('ERR ' + e.message));
  await page.goto('file://' + root + '/index.html' + '?offline' + extra);
  return { browser, page, log };
}
