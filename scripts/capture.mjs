// Screenshots and a walkthrough video of the static build, opened straight from file://.
// Usage: pnpm build:static && node scripts/capture.mjs [shots|video|all]
import { chromium } from '@playwright/test';
import { caption, titleCard } from './overlay.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'docs/shots');
const app = join(root, 'packages/web/dist-static/index.html');
const FFMPEG = '/opt/homebrew/bin/ffmpeg';
const mode = process.argv[2] ?? 'all';

if (!existsSync(app)) throw new Error('No static build. Run "pnpm build:static" first.');
mkdirSync(outDir, { recursive: true });
const url = pathToFileURL(app).href;
const browser = await chromium.launch();
const desktop = { width: 1600, height: 1200 };

async function open(viewport, hash = '#/', extra = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, ...extra });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url + hash);
  if (!(await page.title()).startsWith('Estuary Pulse')) throw new Error('Wrong app');
  return { page, context, errors };
}

async function shot(page, name, opts = {}) {
  const path = join(outDir, name);
  await page.screenshot({ path, ...opts });
  console.log('saved', path);
}

const settled = (page, testId) => page.getByTestId(testId).first().waitFor({ timeout: 10_000 }).then(() => page.waitForTimeout(400));
const scrollToTestId = (page, testId, offset = 88) =>
  page.getByTestId(testId).evaluate((el, off) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off), offset);

async function setSlider(page, value, { steps = 1, delay = 0 } = {}) {
  const slider = page.getByTestId('threshold');
  const box = await slider.boundingBox();
  const thumb = 22;
  const xFor = (v) => box.x + thumb / 2 + ((v - 0.3) / 0.6) * (box.width - thumb);
  const from = Number(await slider.inputValue());
  await page.mouse.move(xFor(from), box.y + box.height / 2, { steps: 8 });
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(xFor(from + ((value - from) * i) / steps), box.y + box.height / 2);
    if (delay) await page.waitForTimeout(delay);
  }
  await page.mouse.up();
}

function report(label, errors) {
  if (errors.length) {
    console.error(`Console errors in "${label}":`, errors);
    process.exitCode = 1;
  }
}

async function shots() {
  // Loading state: the shimmer skeleton, caught before the first document arrives.
  {
    const { page, context, errors } = await open(desktop, '#/');
    await page.waitForTimeout(180);
    await shot(page, '00-loading-shimmer.png');
    await settled(page, 'mover-sol');
    await page.mouse.move(0, 0);
    await shot(page, '01-home.png');

    // API down: the edge serves its last good copy under stale-if-error.
    await page.getByTestId('api-pill').click();
    await page.goto(url + '#/console');
    await page.goto(url + '#/');
    await page.getByTestId('stale-banner').waitFor();
    await page.waitForTimeout(300);
    await shot(page, '07-api-down-stale-if-error.png');
    await page.getByTestId('api-pill').click();
    report('home', errors);
    await context.close();
  }

  // Asset page with news pins; the pointer rests on a pin's row so its card shows.
  {
    const { page, context, errors } = await open(desktop, '#/asset/sol');
    await settled(page, 'chart-card');
    await page.getByTestId('marker-n-sol-halyard').hover();
    await page.waitForTimeout(300);
    await shot(page, '02-asset-news-markers.png');
    await page.goto(url + '#/issue/sol-basket');
    await settled(page, 'issue');
    await page.mouse.move(0, 0);
    await shot(page, '08-issue-quote-verified.png');
    report('asset', errors);
    await context.close();
  }

  {
    const { page, context, errors } = await open(desktop, '#/category/eth-scaling');
    await settled(page, 'relation-grid');
    await page.mouse.move(0, 0);
    await shot(page, '03-category.png');
    report('category', errors);
    await context.close();
  }

  // Console with two planted faults, both caught.
  {
    const { page, context, errors } = await open(desktop, '#/console');
    await settled(page, 'stage-publish');
    await page.getByTestId('fault-paraphraseQuote').click();
    await page.getByTestId('fault-inventNumber').click();
    await page.getByTestId('run').click();
    await page.getByTestId('finding').first().waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    await page.mouse.move(0, 0);
    await shot(page, '04-console-fault-caught.png');

    await scrollToTestId(page, 'publish-log');
    await page.waitForTimeout(300);
    await shot(page, '06b-console-publish-log.png');

    await scrollToTestId(page, 'judge');
    await setSlider(page, 0.4);
    await page.waitForTimeout(300);
    await shot(page, '05-threshold-0.40.png');
    await setSlider(page, 0.7);
    await page.waitForTimeout(300);
    await shot(page, '05b-threshold-0.70.png');

    // Retraction: the issue answers 410, the cached copy goes, sharing is off.
    await page.getByTestId('retract').click();
    await page.getByTestId('open-retracted').click();
    await page.getByTestId('retracted').waitFor();
    await page.waitForTimeout(300);
    await shot(page, '09-retracted.png');
    report('console', errors);
    await context.close();
  }

  {
    const { page, context, errors } = await open({ width: 375, height: 812 }, '#/', { isMobile: true, hasTouch: true });
    await settled(page, 'mover-sol');
    await shot(page, '06-mobile-375-home.png');
    report('mobile', errors);
    await context.close();
  }
}

// ---------- video ----------

const CURSOR_SCRIPT = `
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2.5 19 12l-6.6 1.6L9 20.5 4 2.5Z" fill="#fff" stroke="#0b0d11" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, pointerEvents: 'none', transform: 'translate(-100px,-100px)', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.5))' });
    document.body.appendChild(c);
    const ring = document.createElement('div');
    Object.assign(ring.style, { position: 'fixed', zIndex: 99998, pointerEvents: 'none', width: '36px', height: '36px', borderRadius: '50%', border: '2px solid rgba(114,232,192,.9)', opacity: 0, transform: 'scale(.4)' });
    document.body.appendChild(ring);
    addEventListener('mousemove', (e) => { c.style.transform = 'translate(' + (e.clientX - 3) + 'px,' + (e.clientY - 2) + 'px)'; }, true);
    addEventListener('mousedown', (e) => {
      ring.style.transition = 'none'; ring.style.left = (e.clientX - 18) + 'px'; ring.style.top = (e.clientY - 18) + 'px';
      ring.style.opacity = 1; ring.style.transform = 'scale(.4)';
      requestAnimationFrame(() => { ring.style.transition = 'opacity .45s, transform .45s'; ring.style.opacity = 0; ring.style.transform = 'scale(1.2)'; });
    }, true);
  });
`;

async function video() {
  const viewport = { width: 1600, height: 1000 };
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  await context.addInitScript(CURSOR_SCRIPT);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  const framesDir = join(outDir, '.frames');
  rmSync(framesDir, { recursive: true, force: true });
  mkdirSync(framesDir, { recursive: true });
  const frames = [];
  const cdp = await context.newCDPSession(page);
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = join(framesDir, `f${String(frames.length).padStart(5, '0')}.jpg`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });

  const pause = (ms) => page.waitForTimeout(ms);
  let mouse = { x: 800, y: 500 };
  async function moveTo(locator, { dx = 0, dy = 0 } = {}) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    const x = box.x + box.width / 2 + dx;
    const y = box.y + box.height / 2 + dy;
    const steps = Math.max(12, Math.round(Math.hypot(x - mouse.x, y - mouse.y) / 18));
    await page.mouse.move(x, y, { steps });
    mouse = { x, y };
  }
  async function click(locator, opts) {
    await moveTo(locator, opts);
    await pause(180);
    await page.mouse.down();
    await page.mouse.up();
  }
  async function smoothScroll(y) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'smooth' }), y);
    await pause(950);
  }
  const scrollTo = async (testId, offset = 88) => {
    const top = await page.getByTestId(testId).evaluate((el, off) => el.getBoundingClientRect().top + window.scrollY - off, offset);
    await smoothScroll(top);
  };

  await page.goto('about:blank');
  await page.goto(url + '#/');
  await page.getByTestId('mover-sol').waitFor();
  const cap = (html) => caption(page, html);
  const hideCard = await titleCard(page, {
    kicker: 'Demo walkthrough',
    title: 'News next to prices',
    sub: 'A crypto wallet home where every screen is published ahead of time, and LLM-written text ships only after code checks it.',
    note: 'Fictional news, publishers and prices',
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: viewport.width * 2, maxHeight: viewport.height * 2 });
  const t0 = Date.now();
  await page.mouse.move(mouse.x, mouse.y);
  await pause(2300);
  await hideCard();

  // Home: the movers with the news behind each move.
  await cap('The home shows the coins that moved first, each next to <b>the news behind the move</b>.');
  await pause(1600);
  await moveTo(page.getByTestId('mover-sui'));
  await pause(900);
  await moveTo(page.getByTestId('mover-link'));
  await pause(700);

  // Asset: price chart with a pin where each story broke.
  await click(page.getByTestId('mover-sol'));
  await page.getByTestId('chart-card').waitFor();
  await cap('A numbered <b>pin</b> marks when each story broke, with the price move in the hours after.');
  await pause(1300);
  for (const id of ['n-sol-basket', 'n-sol-halyard', 'n-sol-brightline']) {
    await moveTo(page.getByTestId(`marker-${id}`), { dx: -200 });
    await pause(1000);
  }
  await moveTo(page.getByTestId('pin-n-sol-basket'));
  await pause(1100);

  // Issue: the quote is verified verbatim against the source; the translation passed the gate.
  await click(page.getByTestId('issue-link-sol-basket'));
  await page.getByTestId('issue').waitFor();
  await cap('LLM-written text: the quote is checked <b>verbatim</b> against the source, and the translation passed a sentence gate.');
  await pause(1700);
  await click(page.getByRole('tab', { name: 'Español' }));
  await pause(1500);

  // Category: assets grouped by relation.
  await page.goto(url + '#/category/eth-scaling');
  await page.getByTestId('relation-grid').waitFor();
  await cap('Categories group coins by how they relate: <b>same industry, competitor, supplier</b>.');
  await pause(1500);
  await moveTo(page.getByTestId('move-bars'), { dy: 30 });
  await pause(700);
  await smoothScroll(340);
  await pause(900);

  // Console: plant two faults and watch both checks catch them.
  await click(page.getByTestId('nav-console'));
  await page.getByTestId('stage-publish').waitFor();
  await cap('Publishing console: plant two faults in the LLM draft, then run the pipeline.');
  await pause(1200);
  await click(page.getByTestId('fault-paraphraseQuote'));
  await pause(350);
  await click(page.getByTestId('fault-inventNumber'));
  await pause(350);
  await click(page.getByTestId('run'));
  await page.getByTestId('finding').first().waitFor();
  await cap('Both are <b>caught before publishing</b>: a paraphrased quote and an invented number.');
  await pause(1300);
  await moveTo(page.getByTestId('finding').first());
  await pause(1700);

  // Publish log: pointer swaps, a rejected stale retry, skipped identical publishes.
  await scrollTo('log-r3', 160);
  await cap('Each screen is published in one transaction. A late retry of an older run is <b>rejected as stale</b>.');
  await pause(2200);
  await scrollTo('log-r5', 160);
  await cap('Replaying a run writes nothing new: identical content is <b>skipped</b>.');
  await pause(1500);

  // Mention judge threshold: false positives fall to zero as it rises.
  await scrollTo('judge');
  await cap('Coin-mention judge on 100 labeled headlines: raising the threshold takes <b>false positives to zero</b>.');
  await pause(700);
  await setSlider(page, 0.7, { steps: 30, delay: 70 });
  await pause(1500);

  // API down: Markets still opens from the edge's stale-if-error copy.
  await click(page.getByTestId('api-down').locator('input'));
  await pause(600);
  await click(page.getByTestId('nav-home'));
  await page.getByTestId('stale-banner').waitFor();
  await cap('With the API down, the home still opens from the <b>last good copy</b>, served stale-if-error.');
  await pause(2400);
  await cap(null);
  await click(page.getByRole('button', { name: 'Bring API back' }));
  await pause(1400);

  await cdp.send('Page.stopScreencast');
  const seconds = (Date.now() - t0) / 1000;
  report('video', errors);
  await context.close();

  // Frames arrive only when the page changes; hold each one until the next.
  const lines = [];
  frames.forEach((f, i) => {
    const next = frames[i + 1]?.t ?? f.t + 0.5;
    lines.push(`file '${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
  });
  lines.push(`file '${frames.at(-1).file}'`);
  const list = join(framesDir, 'list.txt');
  writeFileSync(list, lines.join('\n'));
  const out = join(outDir, 'walkthrough.mp4');
  execFileSync(FFMPEG, [
    '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
    '-vf', 'fps=30,scale=1920:1200:flags=lanczos:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-movflags', '+faststart', out,
  ]);
  rmSync(framesDir, { recursive: true, force: true });
  console.log(`saved ${out} (${frames.length} frames, ~${seconds.toFixed(1)} s recorded)`);
}

try {
  if (mode === 'shots' || mode === 'all') await shots();
  if (mode === 'video' || mode === 'all') await video();
} finally {
  await browser.close();
}
