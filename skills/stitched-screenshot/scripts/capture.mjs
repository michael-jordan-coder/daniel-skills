#!/usr/bin/env node
// Stitched full-page screenshot: scroll a normal-size window screen by screen,
// let each screen settle, capture it, and stitch the screens into one image.
// Scroll-driven and lazy-loaded pages render the way a visitor sees them.
//
// Usage: node capture.mjs <url> [output.png] [--width 1440] [--height 900]
//        [--dpr 2] [--settle 1200] [--hide "<selectors>"] [--css "<css>"]
//        [--keep-fixed] [--max-height 40000]

import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FLAGS = new Set(['keep-fixed']);
const options = {};
const positional = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) { positional.push(a); continue; }
  const name = a.slice(2);
  if (FLAGS.has(name)) options[name] = true;
  else options[name] = argv[++i];
}
const opt = (name, def) => options[name] ?? def;
const flag = (name) => options[name] === true;

const url = positional[0];
if (!url) {
  console.error('Usage: node capture.mjs <url> [output.png] [--width 1440] [--height 900] [--dpr 2] [--settle 1200] [--hide "<selectors>"] [--css "<css>"] [--keep-fixed]');
  process.exit(1);
}

const width = Number(opt('width', 1440));
const height = Number(opt('height', 900));
const dpr = Number(opt('dpr', 2));
const settle = Number(opt('settle', 1200));
const maxHeight = Number(opt('max-height', 40000));
const keepFixed = flag('keep-fixed');

const now = new Date();
const yyyy = String(now.getFullYear());
const mm = String(now.getMonth() + 1).padStart(2, '0');
const host = new URL(url).hostname.replace(/^www\./, '');
const stamp = `${yyyy}-${mm}-${String(now.getDate()).padStart(2, '0')}`;
const output = positional[1]
  ? path.resolve(positional[1])
  : path.join(os.homedir(), 'Pictures', 'Screenshots', yyyy, mm, `${stamp} ${host} full page${dpr > 1 ? ` @${dpr}x` : ''}.png`);
fs.mkdirSync(path.dirname(output), { recursive: true });

// Common consent banners, hidden so they are not stamped onto the page.
const CONSENT = [
  '.ch2', '#onetrust-consent-sdk', '#onetrust-banner-sdk', '#CybotCookiebotDialog',
  '#usercentrics-root', '.cky-consent-container', '#termly-code-snippet-support',
  '.osano-cm-window', '#didomi-host', '.iubenda-cs-container', '.cc-window',
  '#cookie-banner', '.cookie-banner', '.c-cookie-banner', '#cookie-consent', '.cookie-consent',
  '[aria-label="cookieconsent"]', '#hs-eu-cookie-confirmation',
].join(',');
const hideCss = `${CONSENT}${opt('hide') ? ',' + opt('hide') : ''}{display:none!important}` + (opt('css') || '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'chrome', headless: true }).catch((e) => {
  console.error(`Could not start Google Chrome headless: ${e.message.split('\n')[0]}`);
  console.error('Install Google Chrome, or run: npx playwright install chromium (and drop channel: chrome).');
  process.exit(2);
});

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stitched-'));
try {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    userAgent: undefined,
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  console.log(`Opening ${url} at ${width}x${height} @${dpr}x`);
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.addStyleTag({ content: hideCss });

  // Warm-up pass: scroll to the bottom once so lazy media and reveal sections mount.
  console.log('Warming up lazy content...');
  await page.evaluate(async ({ step }) => {
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    let y = 0;
    for (let i = 0; i < 200; i++) {
      window.scrollTo(0, y);
      await pause(250);
      const h = document.documentElement.scrollHeight;
      if (y + innerHeight >= h) break;
      y += step;
    }
    window.scrollTo(0, 0);
  }, { step: Math.round(height * 0.8) });
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await page.evaluate(async () => {
    const imgs = [...document.images].filter((i) => !i.complete && i.loading !== 'lazy');
    await Promise.race([
      Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))),
      new Promise((r) => setTimeout(r, 8000)),
    ]);
  });
  // Sticky elements would repeat on every screen; put them in their natural place
  // (it takes the same space in the layout, so nothing shifts).
  if (!keepFixed) {
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('body *')) {
        if (getComputedStyle(el).position === 'sticky') el.style.setProperty('position', 'relative', 'important');
      }
    });
  }
  await sleep(settle);

  // Capture screen by screen.
  const slices = [];
  let target = 0;
  for (let i = 0; i < 500; i++) {
    const actualY = await page.evaluate((y) => { window.scrollTo(0, y); return Math.round(window.scrollY); }, target);
    await sleep(settle);
    const y = await page.evaluate(() => Math.round(window.scrollY));
    const file = path.join(tmp, `slice-${String(i).padStart(3, '0')}.png`);
    await page.screenshot({ path: file, animations: 'allow', caret: 'hide' });
    slices.push({ file, y });
    process.stdout.write(`\rCaptured screen ${i + 1} at y=${y}   `);

    // After the first screen, hide fixed headers and floating widgets so they do not repeat.
    if (i === 0 && !keepFixed) {
      await page.evaluate(() => {
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el);
          if (cs.position !== 'fixed') continue;
          const r = el.getBoundingClientRect();
          const isTopBar = r.top <= 2 && r.height < innerHeight * 0.3;
          const isFloating = cs.position === 'fixed' && r.height < innerHeight * 0.5 && r.width < innerWidth * 0.5;
          if (isTopBar || isFloating) el.style.setProperty('visibility', 'hidden', 'important');
        }
      });
    }

    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    if (y + height >= total || y + height >= maxHeight) break;
    if (actualY < target) break; // the page would not scroll further
    target = y + height;
  }
  process.stdout.write('\n');

  const fullH = Math.min(slices[slices.length - 1].y + height, maxHeight);
  console.log(`Stitching ${slices.length} screens into ${width * dpr}x${fullH * dpr}...`);
  const stitch = `
import json, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
spec = json.load(open(sys.argv[1]))
out = Image.new('RGB', (spec['w'], spec['h']), 'white')
for s in spec['slices']:
    im = Image.open(s['file']).convert('RGB')
    out.paste(im, (0, s['y'] * spec['dpr']))
out.save(spec['output'], optimize=True)
`;
  const specFile = path.join(tmp, 'spec.json');
  const scriptFile = path.join(tmp, 'stitch.py');
  fs.writeFileSync(specFile, JSON.stringify({ w: width * dpr, h: fullH * dpr, dpr, slices, output }));
  fs.writeFileSync(scriptFile, stitch);
  try {
    execFileSync('python3', [scriptFile, specFile], { stdio: 'inherit', timeout: 120000 });
  } catch {
    console.error('Stitching needs Python with Pillow. Install it with: brew install pillow');
    process.exit(3);
  }
  const mb = (fs.statSync(output).size / 1048576).toFixed(1);
  console.log(`Saved: ${output} (${width * dpr}x${fullH * dpr}, ${mb} MB)`);
  await context.close();
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
