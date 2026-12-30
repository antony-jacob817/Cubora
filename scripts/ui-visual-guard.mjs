import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const BASELINE_DIR = path.join(ROOT_DIR, 'ui-baseline');
const DIFF_DIR = path.join(ROOT_DIR, 'ui-diff');
const LATEST_DIR = path.join(DIFF_DIR, 'latest');
const DIFF_IMAGES_DIR = path.join(DIFF_DIR, 'diffs');
const ENV_FILE = path.join(ROOT_DIR, '.env.ui.local');

const VIEWPORTS = [
  {
    name: 'desktop',
    label: 'Desktop (1440×900)',
    width: 1440,
    height: 900,
    hasTouch: false,
    isMobile: false,
  },
  {
    name: 'mobile',
    label: 'Mobile (390×844)',
    width: 390,
    height: 844,
    hasTouch: true,
    isMobile: true,
  },
];

const PUBLIC_ROUTES = [
  { path: '/', slug: 'home', label: 'Landing Page', group: 'public', driftBudget: 2.5, fullPage: true },
  { path: '/login', slug: 'login', label: 'Login', group: 'public', driftBudget: 0.8, fullPage: true },
  { path: '/signup', slug: 'signup', label: 'Sign Up', group: 'public', driftBudget: 0.8, fullPage: true },
  { path: '/forgot-password', slug: 'forgot-password', label: 'Forgot Password', group: 'public', driftBudget: 0.8, fullPage: true },
  { path: '/privacy', slug: 'privacy', label: 'Privacy Policy', group: 'public', driftBudget: 0.8, fullPage: true },
  { path: '/terms', slug: 'terms', label: 'Terms of Service', group: 'public', driftBudget: 0.8, fullPage: true },
];

// Skip /solver and /correction because they redirect to /scanner without an active scan session.
const PROTECTED_ROUTES = [
  { path: '/dashboard', slug: 'dashboard', label: 'Dashboard', group: 'protected', driftBudget: 0.8, fullPage: true },
  {
    path: '/dashboard',
    slug: 'how-to-use-modal',
    label: 'How To Use Modal',
    group: 'protected',
    driftBudget: 0.8,
    fullPage: false,
    openGuideModal: true,
  },
  { path: '/practice', slug: 'practice', label: 'Practice Timer', group: 'protected', driftBudget: 2.5, fullPage: true },
  { path: '/scanner', slug: 'scanner', label: 'AI Scanner', group: 'protected', driftBudget: 0.8, fullPage: true },
  { path: '/learn', slug: 'learn', label: 'Academy / Learn', group: 'protected', driftBudget: 0.8, fullPage: true },
  { path: '/coach', slug: 'coach', label: 'AI Coach', group: 'protected', driftBudget: 0.8, fullPage: true },
  { path: '/multiplayer', slug: 'multiplayer', label: 'Multiplayer Hub', group: 'protected', driftBudget: 0.8, fullPage: true },
  { path: '/analytics', slug: 'analytics', label: 'Analytics', group: 'protected', driftBudget: 0.8, fullPage: true },
  { path: '/community', slug: 'community', label: 'Community Hub', group: 'protected', driftBudget: 0.8, fullPage: true },
  { path: '/profile', slug: 'profile', label: 'Profile', group: 'protected', driftBudget: 0.8, fullPage: true },
  { path: '/settings', slug: 'settings', label: 'Settings', group: 'protected', driftBudget: 0.8, fullPage: true },
];

const ALL_ROUTES = [...PUBLIC_ROUTES, ...PROTECTED_ROUTES];

function loadLocalEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const normalized = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eqIndex = normalized.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = normalized.slice(0, eqIndex).trim();
    if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) continue;
    let value = normalized.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function decodeJwtUserId(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload.id || payload.userId || payload.sub || null;
  } catch {
    return null;
  }
}

async function ensureServerReachable(baseUrl) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(baseUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok && res.status >= 500) {
      throw new Error(`HTTP ${res.status}`);
    }
  } catch (err) {
    console.error(`\nUnable to reach ${baseUrl} (${err.message}).`);
    console.error('Start the Cubora frontend first (for example: npm run dev) and retry.\n');
    process.exit(1);
  }
}

async function installCameraDenialScript(context) {
  await context.addInitScript(() => {
    try {
      const denyCamera = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
      if (!navigator.mediaDevices) {
        Object.defineProperty(navigator, 'mediaDevices', {
          value: { getUserMedia: denyCamera },
          configurable: true,
        });
      } else {
        navigator.mediaDevices.getUserMedia = denyCamera;
      }
      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        const origQuery = navigator.permissions.query.bind(navigator.permissions);
        navigator.permissions.query = (descriptor) => {
          if (descriptor && descriptor.name === 'camera') {
            return Promise.resolve({ state: 'denied', onchange: null });
          }
          return origQuery(descriptor);
        };
      }
    } catch {
      // Ignore read-only browser overrides
    }
  });
}

async function installGuideSeenScript(context, userId) {
  await context.addInitScript((uid) => {
    try {
      localStorage.setItem('cubora_guide_seen', 'true');
      localStorage.setItem('cubora_guide_seen_guest', 'true');
      if (uid) {
        localStorage.setItem(`cubora_guide_seen_${uid}`, 'true');
      }
    } catch {
      // Ignore storage errors on restricted origins
    }
  }, userId);
}

async function installRafFreezeScript(context) {
  await context.addInitScript(() => {
    if (window.__uiRafWrapped) return;
    window.__uiRafWrapped = true;
    window.__uiFreezeRaf = false;
    const origRaf = window.requestAnimationFrame.bind(window);
    const pendingQueue = [];
    window.requestAnimationFrame = (cb) => {
      if (window.__uiFreezeRaf) {
        pendingQueue.push(cb);
        return 0;
      }
      return origRaf(cb);
    };
    window.__uiFlushRaf = () => {
      window.__uiFreezeRaf = false;
      const queued = pendingQueue.splice(0, pendingQueue.length);
      for (const cb of queued) origRaf(cb);
    };
  });
}

async function launchBrowser() {
  return chromium.launch({
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });
}

async function createCaptureContext(browser, viewport, storageState, userId) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    hasTouch: viewport.hasTouch,
    isMobile: viewport.isMobile,
    deviceScaleFactor: 1,
    permissions: [],
    ...(storageState ? { storageState } : {}),
  });
  await installCameraDenialScript(context);
  await installRafFreezeScript(context);
  if (storageState) {
    await installGuideSeenScript(context, userId);
  }
  return context;
}

async function waitForLoaders(page, route, viewportName) {
  try {
    await page.waitForFunction(
      () => {
        const isVisible = (el) => {
          if (!el || !(el instanceof HTMLElement)) return false;
          const style = window.getComputedStyle(el);
          if (
            style.display === 'none' ||
            style.visibility === 'hidden' ||
            Number.parseFloat(style.opacity || '1') <= 0.05
          ) {
            return false;
          }
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        };

        // Wait for large/section spinners (skip tiny inline button icons)
        const spinners = document.querySelectorAll('.animate-spin');
        for (const spinner of spinners) {
          if (!isVisible(spinner)) continue;
          const rect = spinner.getBoundingClientRect();
          if (Math.max(rect.width, rect.height) >= 24) {
            return false;
          }
        }

        // Wait for common loading-state text indicators
        const loaderPattern = /loading\s+feed|loading\s+module|loading\.\.\./i;
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          if (node.nodeValue && loaderPattern.test(node.nodeValue)) {
            if (isVisible(node.parentElement)) {
              return false;
            }
          }
          node = walker.nextNode();
        }

        return true;
      },
      null,
      { timeout: 15000, polling: 200 }
    );
  } catch {
    console.warn(
      `  [warn]     ${viewportName.padEnd(7)} ${route.slug.padEnd(18)} -> loader wait timed out after 15s, continuing`
    );
  }
}

async function waitForPageReady(page, route, viewportName) {
  try {
    await page.waitForLoadState('networkidle', { timeout: 12000 });
  } catch {
    // Pages with persistent WebSockets or polling may never go completely idle.
  }

  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  });

  await waitForLoaders(page, route, viewportName);

  if (route.path === '/scanner') {
    await page.waitForTimeout(300);
  }

  await page.waitForTimeout(600);
}

async function autoScrollPage(page) {
  await page.evaluate(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const maxSteps = 25;
    const stepRatio = 0.75;

    const findMainVerticalScroller = () => {
      const minW = window.innerWidth * 0.6;
      const minH = window.innerHeight * 0.4;
      let best = null;
      let bestOverflow = 0;

      for (const el of document.querySelectorAll('*')) {
        if (el.tagName === 'HTML' || el.tagName === 'BODY') continue;
        if (el.closest('[role="dialog"], [aria-modal="true"]')) continue;
        const style = window.getComputedStyle(el);
        if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < minW || rect.height < minH) continue;
        const overflow = el.scrollHeight - el.clientHeight;
        if (overflow > 20 && overflow > bestOverflow) {
          best = el;
          bestOverflow = overflow;
        }
      }
      return best;
    };

    const scrollTargetDown = async (target, isWindow) => {
      const viewportH = isWindow ? window.innerHeight : target.clientHeight;
      const step = Math.max(120, Math.floor(viewportH * stepRatio));
      let pos = 0;
      for (let i = 0; i < maxSteps; i++) {
        const scrollH = isWindow ? document.documentElement.scrollHeight : target.scrollHeight;
        if (pos + viewportH >= scrollH - 4) break;
        pos = Math.min(pos + step, Math.max(0, scrollH - viewportH));
        if (isWindow) {
          window.scrollTo({ top: pos, behavior: 'instant' });
        } else {
          target.scrollTo({ top: pos, behavior: 'instant' });
        }
        await sleep(200);
      }
    };

    const mainScroller = findMainVerticalScroller();

    if (document.documentElement.scrollHeight > window.innerHeight + 20) {
      await scrollTargetDown(window, true);
    }
    if (mainScroller) {
      await scrollTargetDown(mainScroller, false);
    }

    await sleep(400);

    window.scrollTo({ top: 0, behavior: 'instant' });
    if (mainScroller) {
      mainScroller.scrollTo({ top: 0, behavior: 'instant' });
    }
    await sleep(150);
  });
}

async function expandScrollContainers(page) {
  await page.evaluate(async () => {
    const isMediaOrFixed = (el) => {
      if (!el) return true;
      const tag = el.tagName.toUpperCase();
      if (tag === 'CANVAS' || tag === 'SVG') return true;
      if (tag !== 'HTML' && tag !== 'BODY') {
        if (window.getComputedStyle(el).position === 'fixed') return true;
      }
      return false;
    };

    const minW = window.innerWidth * 0.6;
    const minH = window.innerHeight * 0.4;
    let mainScroller = null;
    let bestOverflow = 0;

    for (const el of document.querySelectorAll('*')) {
      if (el.tagName === 'HTML' || el.tagName === 'BODY') continue;
      if (isMediaOrFixed(el)) continue;
      if (el.closest('[role="dialog"], [aria-modal="true"]')) continue;
      const style = window.getComputedStyle(el);
      if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < minW || rect.height < minH) continue;
      const overflow = el.scrollHeight - el.clientHeight;
      if (overflow > 20 && overflow > bestOverflow) {
        mainScroller = el;
        bestOverflow = overflow;
      }
    }

    if (!mainScroller) return;

    const applyExpand = (el, isRootViewport) => {
      if (isMediaOrFixed(el)) return;
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('max-height', 'none', 'important');
      el.style.setProperty('min-height', '0', 'important');
      if (isRootViewport) {
        el.style.setProperty('overflow-y', 'visible', 'important');
      } else {
        el.style.setProperty('overflow', 'visible', 'important');
      }
    };

    let current = mainScroller;
    while (current) {
      const isRootViewport = current.tagName === 'HTML' || current.tagName === 'BODY';
      applyExpand(current, isRootViewport);
      if (current.tagName === 'HTML') break;
      current = current.parentElement;
    }

    // Ensure #root, body, and html are explicitly expanded
    const rootEl = document.getElementById('root');
    if (rootEl) applyExpand(rootEl, false);
    applyExpand(document.body, true);
    applyExpand(document.documentElement, true);

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });

  await page.waitForTimeout(150);
}

async function disableBackdropFilter(page) {
  await page.evaluate(() => {
    if (document.getElementById('ui-guard-no-blur')) return;
    const style = document.createElement('style');
    style.id = 'ui-guard-no-blur';
    style.textContent =
      '*,*::before,*::after{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}';
    document.head.appendChild(style);
  });
  await page.waitForTimeout(100);
}

async function captureSingleRoute({
  context,
  baseUrl,
  route,
  viewport,
  outputPath,
  gotoTimeout,
  screenshotTimeout,
  stripBackdropBlur,
}) {
  const isFullPage = route.fullPage !== false && !route.openGuideModal;
  const page = await context.newPage();
  let stage = 'goto';

  try {
    await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'domcontentloaded', timeout: gotoTimeout });
    stage = 'ready';
    await waitForPageReady(page, route, viewport.name);

    if (route.openGuideModal) {
      stage = 'modal';
      const helpBtn = page.locator('button[aria-label="How to Use guide"]');
      await helpBtn.waitFor({ state: 'visible', timeout: 10000 });
      await helpBtn.click();
      await page.waitForFunction(
        () => document.body.dataset.guideOpen === 'true',
        { timeout: 10000 }
      );
      await page.evaluate(async () => {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
      });
      await page.waitForTimeout(350);
    } else if (isFullPage) {
      stage = 'scroll';
      await autoScrollPage(page);
      await expandScrollContainers(page);
    }

    stage = 'screenshot';
    if (stripBackdropBlur) {
      console.warn(
        `  [warn]     ${viewport.name.padEnd(7)} ${route.slug.padEnd(18)} -> applying backdrop-filter: none fallback on retry`
      );
      await disableBackdropFilter(page);
    }

    // Freeze requestAnimationFrame right before capture so SwiftShader keeps the painted frame steady
    await page.evaluate(() => {
      window.__uiFreezeRaf = true;
    });
    await page.waitForTimeout(100);

    await page.screenshot({
      path: outputPath,
      fullPage: isFullPage,
      animations: 'disabled',
      timeout: screenshotTimeout,
    });
  } catch (err) {
    err.__stage = stage;
    throw err;
  } finally {
    await page.close().catch(() => {});
  }
}

async function authenticate(browser, baseUrl, email, password) {
  const authContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: [],
  });
  await installCameraDenialScript(authContext);
  await installGuideSeenScript(authContext, null);

  const page = await authContext.newPage();
  let loginUserId = null;

  page.on('response', async (res) => {
    if (res.url().includes('/auth/login') && res.request().method() === 'POST') {
      try {
        const body = await res.json();
        if (body?.user?._id) loginUserId = String(body.user._id);
        else if (body?.user?.id) loginUserId = String(body.user.id);
      } catch {
        // Ignore non-JSON responses
      }
    }
  });

  try {
    await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.locator('#login-identifier').waitFor({ state: 'visible', timeout: 15000 });
    await page.fill('#login-identifier', email);
    await page.fill('#login-password', password);
    await page.locator('button[type="submit"]').click();

    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 25000 });
    try {
      await page.waitForLoadState('networkidle', { timeout: 10000 });
    } catch {
      // Proceed once navigation succeeds
    }

    const token = await page.evaluate(() => localStorage.getItem('cubora_token'));
    const userId = loginUserId || decodeJwtUserId(token);

    if (!token) {
      throw new Error('Login completed without storing cubora_token in localStorage.');
    }

    await page.evaluate((uid) => {
      localStorage.setItem('cubora_guide_seen', 'true');
      localStorage.setItem('cubora_guide_seen_guest', 'true');
      if (uid) {
        localStorage.setItem(`cubora_guide_seen_${uid}`, 'true');
      }
    }, userId);

    const storageState = await authContext.storageState();
    return { storageState, userId };
  } finally {
    await authContext.close();
  }
}

async function captureRouteSet({ browserRef, baseUrl, outDir, routes, viewport, storageState, userId }) {
  if (routes.length === 0) return [];

  const viewportDir = path.join(outDir, viewport.name);
  ensureDir(viewportDir);

  let context = await createCaptureContext(browserRef.current, viewport, storageState, userId);
  const captured = [];

  try {
    for (const route of routes) {
      const targetUrl = `${baseUrl}${route.path}`;
      const outputPath = path.join(viewportDir, `${route.slug}.png`);
      try {
        await captureSingleRoute({
          context,
          baseUrl,
          route,
          viewport,
          outputPath,
          gotoTimeout: 30000,
          screenshotTimeout: 25000,
          stripBackdropBlur: false,
        });

        console.log(`  [captured] ${viewport.name.padEnd(7)} ${route.slug.padEnd(18)} (${route.path})`);
        captured.push({ route, viewport: viewport.name, outputPath, error: null });
      } catch (firstErr) {
        const isScreenshotTimeout =
          firstErr.__stage === 'screenshot' && /timeout/i.test(firstErr?.message || '');

        console.warn(
          `  [warn]     ${viewport.name.padEnd(7)} ${route.slug.padEnd(18)} -> ${firstErr.__stage || 'error'} failed (${firstErr.message}); relaunching browser and retrying once`
        );

        await context.close().catch(() => {});
        await browserRef.current.close().catch(() => {});
        browserRef.current = await launchBrowser();
        context = await createCaptureContext(browserRef.current, viewport, storageState, userId);

        try {
          await captureSingleRoute({
            context,
            baseUrl,
            route,
            viewport,
            outputPath,
            gotoTimeout: 45000,
            screenshotTimeout: 45000,
            stripBackdropBlur: isScreenshotTimeout,
          });

          console.log(`  [captured] ${viewport.name.padEnd(7)} ${route.slug.padEnd(18)} (${route.path}) [retry]`);
          captured.push({ route, viewport: viewport.name, outputPath, error: null });
        } catch (retryErr) {
          console.error(`  [error]    ${viewport.name.padEnd(7)} ${route.slug.padEnd(18)} -> ${retryErr.message} (${targetUrl})`);
          captured.push({ route, viewport: viewport.name, outputPath, error: retryErr.message });
        }
      }
    }
  } finally {
    await context.close().catch(() => {});
  }

  return captured;
}

function readPng(filePath) {
  return PNG.sync.read(fs.readFileSync(filePath));
}

function createSizeMismatchDiffPng(basePng, currPng) {
  const width = Math.max(basePng.width, currPng.width);
  const height = Math.max(basePng.height, currPng.height);
  const diff = new PNG({ width, height });

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const outIdx = (width * y + x) << 2;
      const inBase = x < basePng.width && y < basePng.height;
      const inCurr = x < currPng.width && y < currPng.height;

      if (inBase && inCurr) {
        const bIdx = (basePng.width * y + x) << 2;
        const cIdx = (currPng.width * y + x) << 2;
        const delta =
          Math.abs(basePng.data[bIdx] - currPng.data[cIdx]) +
          Math.abs(basePng.data[bIdx + 1] - currPng.data[cIdx + 1]) +
          Math.abs(basePng.data[bIdx + 2] - currPng.data[cIdx + 2]);
        if (delta > 36) {
          diff.data[outIdx] = 255;
          diff.data[outIdx + 1] = 64;
          diff.data[outIdx + 2] = 64;
          diff.data[outIdx + 3] = 255;
        } else {
          const lum = Math.round(
            basePng.data[bIdx] * 0.299 +
              basePng.data[bIdx + 1] * 0.587 +
              basePng.data[bIdx + 2] * 0.114
          );
          diff.data[outIdx] = Math.round(lum * 0.35);
          diff.data[outIdx + 1] = Math.round(lum * 0.35);
          diff.data[outIdx + 2] = Math.round(lum * 0.38);
          diff.data[outIdx + 3] = 255;
        }
      } else {
        // Highlight extra/missing height or width region in red
        diff.data[outIdx] = 239;
        diff.data[outIdx + 1] = 68;
        diff.data[outIdx + 2] = 68;
        diff.data[outIdx + 3] = 255;
      }
    }
  }

  return diff;
}

function compareCaptures(capturedItems) {
  ensureDir(DIFF_IMAGES_DIR);
  const results = [];

  for (const item of capturedItems) {
    const { route, viewport, outputPath, error } = item;
    const baseRel = `./${viewport}/${route.slug}.png`;
    const basePath = path.join(BASELINE_DIR, viewport, `${route.slug}.png`);
    const latestRel = `./latest/${viewport}/${route.slug}.png`;
    const diffOutDir = path.join(DIFF_IMAGES_DIR, viewport);
    const diffPath = path.join(diffOutDir, `${route.slug}.png`);
    const diffRel = `./diffs/${viewport}/${route.slug}.png`;

    if (error) {
      results.push({
        route,
        viewport,
        status: 'ERROR',
        diffPercent: null,
        note: error,
        baseRel: `../ui-baseline/${viewport}/${route.slug}.png`,
        latestRel,
        diffRel: null,
        failed: true,
      });
      continue;
    }

    if (!fs.existsSync(basePath)) {
      results.push({
        route,
        viewport,
        status: 'MISSING',
        diffPercent: null,
        note: `No baseline at ${baseRel}`,
        baseRel: `../ui-baseline/${viewport}/${route.slug}.png`,
        latestRel,
        diffRel: null,
        failed: true,
      });
      continue;
    }

    const basePng = readPng(basePath);
    const currPng = readPng(outputPath);

    if (basePng.width !== currPng.width || basePng.height !== currPng.height) {
      ensureDir(diffOutDir);
      const mismatchPng = createSizeMismatchDiffPng(basePng, currPng);
      fs.writeFileSync(diffPath, PNG.sync.write(mismatchPng));

      results.push({
        route,
        viewport,
        status: 'SIZE_DIFF',
        diffPercent: null,
        note: `${basePng.width}×${basePng.height} → ${currPng.width}×${currPng.height}`,
        baseRel: `../ui-baseline/${viewport}/${route.slug}.png`,
        latestRel,
        diffRel,
        failed: true,
      });
      continue;
    }

    const { width, height } = basePng;
    const diffPng = new PNG({ width, height });
    const mismatched = pixelmatch(basePng.data, currPng.data, diffPng.data, width, height, {
      threshold: 0.15,
      diffColor: [255, 59, 48],
      alpha: 0.25,
    });

    const diffPercent = (mismatched / (width * height)) * 100;
    const failed = diffPercent > route.driftBudget;

    if (failed) {
      ensureDir(diffOutDir);
      fs.writeFileSync(diffPath, PNG.sync.write(diffPng));
    } else if (fs.existsSync(diffPath)) {
      fs.unlinkSync(diffPath);
    }

    results.push({
      route,
      viewport,
      status: failed ? 'FAIL' : 'PASS',
      diffPercent,
      note: failed ? `>${route.driftBudget}% budget` : '',
      baseRel: `../ui-baseline/${viewport}/${route.slug}.png`,
      latestRel,
      diffRel: failed ? diffRel : null,
      failed,
    });
  }

  return results;
}

function generateGalleryHtml({ routes, baseUrl, capturedAt, hasAuth }) {
  const routesJson = JSON.stringify(
    routes.map((r) => ({
      slug: r.slug,
      path: r.path,
      label: r.label,
      group: r.group,
      driftBudget: r.driftBudget,
      fullPage: r.fullPage !== false,
      desktop: `./desktop/${r.slug}.png`,
      mobile: `./mobile/${r.slug}.png`,
    }))
  );

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Cubora UI Baseline Gallery</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #0c0e11;
      --dot: rgba(255,255,255,0.06);
      --panel: #14171c;
      --panel-2: #1a1e25;
      --border: rgba(255,255,255,0.09);
      --text: #f3f4f6;
      --muted: #9ca3af;
      --accent: #38bdf8;
      --ok: #34d399;
      --warn: #fbbf24;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background-color: var(--bg);
      background-image: radial-gradient(var(--dot) 1px, transparent 1px);
      background-size: 20px 20px;
      color: var(--text);
      min-height: 100vh;
    }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 20px;
      background: rgba(12, 14, 17, 0.88);
      backdrop-filter: blur(16px);
      border-bottom: 1px solid var(--border);
    }
    .brand { display: flex; flex-direction: column; gap: 2px; }
    .brand h1 { margin: 0; font-size: 16px; font-weight: 700; letter-spacing: -0.01em; }
    .brand span { font-size: 12px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, monospace; }
    .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .search {
      background: var(--panel);
      border: 1px solid var(--border);
      color: var(--text);
      border-radius: 10px;
      padding: 7px 12px;
      font-size: 13px;
      width: 220px;
      outline: none;
    }
    .search:focus { border-color: var(--accent); }
    .segmented {
      display: inline-flex;
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 3px;
      gap: 2px;
    }
    .seg-btn {
      background: transparent;
      border: 0;
      color: var(--muted);
      font-size: 12px;
      font-weight: 600;
      padding: 5px 10px;
      border-radius: 7px;
      cursor: pointer;
    }
    .seg-btn.active { background: var(--panel-2); color: var(--text); box-shadow: inset 0 0 0 1px var(--border); }
    .canvas { padding: 24px 20px 64px; max-width: 1760px; margin: 0 auto; display: flex; flex-direction: column; gap: 28px; }
    .artboard {
      background: rgba(20, 23, 28, 0.85);
      border: 1px solid var(--border);
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 16px 40px -24px rgba(0,0,0,0.8);
    }
    .artboard-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 16px;
      border-bottom: 1px solid var(--border);
      background: var(--panel);
    }
    .title-group { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .title-group h2 { margin: 0; font-size: 14px; font-weight: 650; }
    .route-pill {
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 11px;
      color: var(--accent);
      background: rgba(56, 189, 248, 0.1);
      border: 1px solid rgba(56, 189, 248, 0.25);
      padding: 2px 8px;
      border-radius: 999px;
    }
    .meta { display: flex; align-items: center; gap: 8px; font-size: 11px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, monospace; }
    .badge { padding: 2px 8px; border-radius: 999px; border: 1px solid var(--border); text-transform: uppercase; font-weight: 700; font-size: 10px; letter-spacing: 0.04em; }
    .badge.public { color: var(--ok); border-color: rgba(52,211,153,0.3); background: rgba(52,211,153,0.08); }
    .badge.protected { color: var(--warn); border-color: rgba(251,191,36,0.3); background: rgba(251,191,36,0.08); }
    .frames { display: grid; gap: 16px; padding: 16px; grid-template-columns: minmax(0, 1fr) minmax(220px, 310px); align-items: start; }
    body[data-view="desktop"] .frames { grid-template-columns: minmax(0, 1fr); }
    body[data-view="desktop"] .frame-mobile { display: none; }
    body[data-view="mobile"] .frames { grid-template-columns: minmax(260px, 420px); justify-content: center; }
    body[data-view="mobile"] .frame-desktop { display: none; }
    .frame { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    .frame-label { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, monospace; }
    .img-wrap {
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid var(--border);
      background: #090b0e;
      cursor: zoom-in;
      max-height: 620px;
      overflow-y: auto;
    }
    .img-wrap img { display: block; width: 100%; height: auto; }
    .empty { text-align: center; padding: 64px 20px; color: var(--muted); font-size: 14px; }
    .lightbox {
      position: fixed; inset: 0; z-index: 60;
      display: none; flex-direction: column;
      background: rgba(6, 7, 9, 0.94);
      backdrop-filter: blur(10px);
    }
    .lightbox.open { display: flex; }
    .lb-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 12px 20px; border-bottom: 1px solid var(--border);
      font-size: 13px;
    }
    .lb-actions { display: flex; gap: 8px; }
    .lb-btn {
      background: var(--panel-2); color: var(--text); border: 1px solid var(--border);
      border-radius: 8px; padding: 6px 12px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .lb-btn:hover { border-color: var(--accent); }
    .lb-body { flex: 1; overflow: auto; display: flex; justify-content: center; align-items: flex-start; padding: 24px; }
    .lb-body img { max-width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--border); }
    .lb-body.actual img { max-width: none; }
    @media (max-width: 860px) {
      .frames { grid-template-columns: minmax(0, 1fr); }
      .search { width: 100%; }
    }
  </style>
</head>
<body data-view="both">
  <header class="topbar">
    <div class="brand">
      <h1>Cubora UI Baseline Gallery</h1>
      <span>${escapeHtml(baseUrl)} · ${routes.length} artboards · ${hasAuth ? 'Public + Protected' : 'Public Only'} · ${escapeHtml(capturedAt)}</span>
    </div>
    <div class="controls">
      <input id="search" class="search" type="search" placeholder="Filter route, label, slug..." />
      <div class="segmented" role="group" aria-label="Category filter">
        <button class="seg-btn active" data-group="all">All</button>
        <button class="seg-btn" data-group="public">Public</button>
        <button class="seg-btn" data-group="protected">Protected</button>
      </div>
      <div class="segmented" role="group" aria-label="Viewport mode">
        <button class="seg-btn active" data-view-btn="both">Side-by-Side</button>
        <button class="seg-btn" data-view-btn="desktop">Desktop</button>
        <button class="seg-btn" data-view-btn="mobile">Mobile</button>
      </div>
    </div>
  </header>

  <main id="canvas" class="canvas"></main>

  <div id="lightbox" class="lightbox" aria-hidden="true">
    <div class="lb-bar">
      <strong id="lb-title">Preview</strong>
      <div class="lb-actions">
        <button id="lb-prev" class="lb-btn">Prev</button>
        <button id="lb-next" class="lb-btn">Next</button>
        <button id="lb-zoom" class="lb-btn">100% Zoom</button>
        <button id="lb-close" class="lb-btn">Close (Esc)</button>
      </div>
    </div>
    <div id="lb-body" class="lb-body">
      <img id="lb-img" alt="Zoomed screenshot" />
    </div>
  </div>

  <script>
    const ROUTES = ${routesJson};
    const canvas = document.getElementById('canvas');
    const searchEl = document.getElementById('search');
    const lightbox = document.getElementById('lightbox');
    const lbImg = document.getElementById('lb-img');
    const lbTitle = document.getElementById('lb-title');
    const lbBody = document.getElementById('lb-body');
    const lbZoom = document.getElementById('lb-zoom');

    let groupFilter = 'all';
    let galleryItems = [];
    let currentIdx = -1;

    function esc(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }

    function openLightbox(idx) {
      if (idx < 0 || idx >= galleryItems.length) return;
      currentIdx = idx;
      const item = galleryItems[idx];
      lbImg.src = item.src;
      lbTitle.textContent = item.title;
      lbBody.classList.remove('actual');
      lbZoom.textContent = '100% Zoom';
      lightbox.classList.add('open');
      lightbox.setAttribute('aria-hidden', 'false');
    }

    function closeLightbox() {
      lightbox.classList.remove('open');
      lightbox.setAttribute('aria-hidden', 'true');
      lbImg.removeAttribute('src');
    }

    function render() {
      const q = searchEl.value.trim().toLowerCase();
      const filtered = ROUTES.filter((r) => {
        if (groupFilter !== 'all' && r.group !== groupFilter) return false;
        if (!q) return true;
        return r.label.toLowerCase().includes(q) || r.path.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q);
      });

      galleryItems = [];
      if (!filtered.length) {
        canvas.innerHTML = '<div class="empty">No matching routes.</div>';
        return;
      }

      canvas.innerHTML = filtered.map((r) => {
        const dIdx = galleryItems.push({ src: r.desktop, title: r.label + ' — Desktop (' + r.path + ')' }) - 1;
        const mIdx = galleryItems.push({ src: r.mobile, title: r.label + ' — Mobile (' + r.path + ')' }) - 1;
        return \`
          <section class="artboard">
            <div class="artboard-head">
              <div class="title-group">
                <h2>\${esc(r.label)}</h2>
                <span class="route-pill">\${esc(r.path)}</span>
              </div>
              <div class="meta">
                <span>slug: \${esc(r.slug)}</span>
                <span>budget: \${r.driftBudget}%</span>
                <span class="badge \${esc(r.group)}">\${esc(r.group)}</span>
              </div>
            </div>
            <div class="frames">
              <div class="frame frame-desktop">
                <div class="frame-label"><span>Desktop</span><span>1440×900\${r.fullPage ? ' · Full Page' : ' · Viewport'}</span></div>
                <div class="img-wrap" data-lb="\${dIdx}"><img loading="lazy" src="\${esc(r.desktop)}" alt="\${esc(r.label)} Desktop" /></div>
              </div>
              <div class="frame frame-mobile">
                <div class="frame-label"><span>Mobile</span><span>390×844\${r.fullPage ? ' · Full Page' : ' · Viewport'}</span></div>
                <div class="img-wrap" data-lb="\${mIdx}"><img loading="lazy" src="\${esc(r.mobile)}" alt="\${esc(r.label)} Mobile" /></div>
              </div>
            </div>
          </section>
        \`;
      }).join('');

      canvas.querySelectorAll('[data-lb]').forEach((el) => {
        el.addEventListener('click', () => openLightbox(Number(el.getAttribute('data-lb'))));
      });
    }

    searchEl.addEventListener('input', render);
    document.querySelectorAll('[data-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-group]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        groupFilter = btn.getAttribute('data-group');
        render();
      });
    });
    document.querySelectorAll('[data-view-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-view-btn]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.body.setAttribute('data-view', btn.getAttribute('data-view-btn'));
      });
    });

    document.getElementById('lb-close').addEventListener('click', closeLightbox);
    document.getElementById('lb-prev').addEventListener('click', () => openLightbox((currentIdx - 1 + galleryItems.length) % galleryItems.length));
    document.getElementById('lb-next').addEventListener('click', () => openLightbox((currentIdx + 1) % galleryItems.length));
    lbZoom.addEventListener('click', () => {
      const actual = lbBody.classList.toggle('actual');
      lbZoom.textContent = actual ? 'Fit Screen' : '100% Zoom';
    });
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox || e.target === lbBody) closeLightbox(); });
    window.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') openLightbox((currentIdx - 1 + galleryItems.length) % galleryItems.length);
      if (e.key === 'ArrowRight') openLightbox((currentIdx + 1) % galleryItems.length);
    });

    render();
  </script>
</body>
</html>
`;

  ensureDir(BASELINE_DIR);
  fs.writeFileSync(path.join(BASELINE_DIR, 'gallery.html'), html, 'utf8');
}

function generateDiffReportHtml({ results, baseUrl, checkedAt }) {
  const failingCount = results.filter((r) => r.failed).length;
  const passingCount = results.length - failingCount;

  const dataJson = JSON.stringify(
    results.map((r) => ({
      slug: r.route.slug,
      path: r.route.path,
      label: r.route.label,
      viewport: r.viewport,
      budget: r.route.driftBudget,
      status: r.status,
      failed: r.failed,
      diffPercent: r.diffPercent !== null ? Number(r.diffPercent.toFixed(3)) : null,
      note: r.note,
      baseRel: r.baseRel,
      latestRel: r.latestRel,
      diffRel: r.diffRel,
    }))
  );

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Cubora Visual Diff Report</title>
  <style>
    :root { color-scheme: dark; --bg: #0c0e11; --panel: #14171c; --border: rgba(255,255,255,0.09); --text: #f3f4f6; --muted: #9ca3af; --ok: #34d399; --fail: #f87171; --warn: #fbbf24; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); }
    .topbar { position: sticky; top: 0; z-index: 20; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 20px; background: rgba(12,14,17,0.9); backdrop-filter: blur(14px); border-bottom: 1px solid var(--border); }
    .topbar h1 { margin: 0; font-size: 16px; }
    .sub { font-size: 12px; color: var(--muted); font-family: ui-monospace, monospace; }
    .pills { display: flex; gap: 8px; align-items: center; }
    .btn { background: var(--panel); border: 1px solid var(--border); color: var(--muted); padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .btn.active { color: var(--text); border-color: rgba(255,255,255,0.28); }
    .wrap { max-width: 1760px; margin: 0 auto; padding: 24px 20px 64px; display: flex; flex-direction: column; gap: 20px; }
    .card { background: var(--panel); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; }
    .card-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 16px; border-bottom: 1px solid var(--border); }
    .status { font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 999px; }
    .status.PASS { color: var(--ok); background: rgba(52,211,153,0.1); border: 1px solid rgba(52,211,153,0.3); }
    .status.FAIL, .status.SIZE_DIFF, .status.MISSING, .status.ERROR { color: var(--fail); background: rgba(248,113,113,0.12); border: 1px solid rgba(248,113,113,0.35); }
    .cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; padding: 14px; }
    .col-label { font-size: 11px; color: var(--muted); font-family: ui-monospace, monospace; margin-bottom: 6px; }
    .shot { border-radius: 10px; overflow: hidden; border: 1px solid var(--border); background: #090b0e; max-height: 520px; overflow-y: auto; cursor: zoom-in; }
    .shot img { display: block; width: 100%; height: auto; }
    .missing { padding: 36px 12px; text-align: center; color: var(--muted); font-size: 12px; }
    .lb { position: fixed; inset: 0; z-index: 50; display: none; flex-direction: column; background: rgba(6,7,9,0.94); }
    .lb.open { display: flex; }
    .lb-top { display: flex; justify-content: space-between; align-items: center; padding: 12px 20px; border-bottom: 1px solid var(--border); }
    .lb-body { flex: 1; overflow: auto; display: flex; justify-content: center; padding: 20px; }
    .lb-body img { max-width: 100%; height: auto; }
    .empty { text-align: center; padding: 60px 20px; color: var(--ok); font-weight: 600; }
    @media (max-width: 900px) { .cols { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header class="topbar">
    <div>
      <h1>Cubora Visual Diff Report</h1>
      <div class="sub">${escapeHtml(baseUrl)} · ${passingCount} passed · ${failingCount} failed · ${escapeHtml(checkedAt)}</div>
    </div>
    <div class="pills">
      <button class="btn active" data-mode="failed">Failing Only (${failingCount})</button>
      <button class="btn" data-mode="all">All (${results.length})</button>
    </div>
  </header>
  <main id="wrap" class="wrap"></main>
  <div id="lb" class="lb">
    <div class="lb-top"><strong id="lb-t">Preview</strong><button id="lb-c" class="btn active">Close (Esc)</button></div>
    <div id="lb-b" class="lb-body"><img id="lb-i" alt="Diff zoom" /></div>
  </div>
  <script>
    const ITEMS = ${dataJson};
    const wrap = document.getElementById('wrap');
    const lb = document.getElementById('lb');
    const lbI = document.getElementById('lb-i');
    const lbT = document.getElementById('lb-t');
    let mode = 'failed';
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function render() {
      const list = mode === 'failed' ? ITEMS.filter((i) => i.failed) : ITEMS;
      if (!list.length) {
        wrap.innerHTML = '<div class="empty">All routes passed within their drift budgets.</div>';
        return;
      }
      wrap.innerHTML = list.map((item) => {
        const metric = item.diffPercent !== null ? item.diffPercent.toFixed(2) + '% (budget ' + item.budget + '%)' : (item.note || item.status);
        return \`
          <section class="card">
            <div class="card-head">
              <div><strong>\${esc(item.label)}</strong> <span class="sub">\${esc(item.path)} · \${esc(item.viewport)}</span></div>
              <div class="pills"><span class="sub">\${esc(metric)}</span><span class="status \${esc(item.status)}">\${esc(item.status)}</span></div>
            </div>
            <div class="cols">
              <div>
                <div class="col-label">Baseline</div>
                <div class="shot" data-src="\${esc(item.baseRel)}" data-title="\${esc(item.label)} — Baseline"><img loading="lazy" src="\${esc(item.baseRel)}" alt="Baseline" /></div>
              </div>
              <div>
                <div class="col-label">Current</div>
                <div class="shot" data-src="\${esc(item.latestRel)}" data-title="\${esc(item.label)} — Current"><img loading="lazy" src="\${esc(item.latestRel)}" alt="Current" /></div>
              </div>
              <div>
                <div class="col-label">Diff</div>
                \${item.diffRel
                  ? \`<div class="shot" data-src="\${esc(item.diffRel)}" data-title="\${esc(item.label)} — Diff"><img loading="lazy" src="\${esc(item.diffRel)}" alt="Diff" /></div>\`
                  : \`<div class="shot"><div class="missing">\${item.failed ? esc(item.note || 'No diff generated') : 'Within budget'}</div></div>\`}
              </div>
            </div>
          </section>
        \`;
      }).join('');
      wrap.querySelectorAll('[data-src]').forEach((el) => {
        el.addEventListener('click', () => {
          lbI.src = el.getAttribute('data-src');
          lbT.textContent = el.getAttribute('data-title');
          lb.classList.add('open');
        });
      });
    }
    document.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        document.querySelectorAll('[data-mode]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        mode = b.getAttribute('data-mode');
        render();
      });
    });
    document.getElementById('lb-c').addEventListener('click', () => lb.classList.remove('open'));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target === document.getElementById('lb-b')) lb.classList.remove('open'); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') lb.classList.remove('open'); });
    render();
  </script>
</body>
</html>
`;

  ensureDir(DIFF_DIR);
  fs.writeFileSync(path.join(DIFF_DIR, 'report.html'), html, 'utf8');
}

function printSummaryTable(results) {
  const rows = results.map((r) => ({
    route: r.route.slug === 'how-to-use-modal' ? '/dashboard [?]' : r.route.path,
    viewport: r.viewport,
    diff: r.diffPercent !== null ? `${r.diffPercent.toFixed(2)}%` : r.status === 'SIZE_DIFF' ? r.note : '—',
    status: r.status,
  }));

  const wRoute = Math.max(5, ...rows.map((r) => r.route.length));
  const wVp = Math.max(8, ...rows.map((r) => r.viewport.length));
  const wDiff = Math.max(6, ...rows.map((r) => r.diff.length));
  const wStatus = Math.max(6, ...rows.map((r) => r.status.length));

  const line = (a, b, c, d) =>
    `${a.padEnd(wRoute)} | ${b.padEnd(wVp)} | ${c.padEnd(wDiff)} | ${d.padEnd(wStatus)}`;
  const sep = `${'-'.repeat(wRoute)}-+-${'-'.repeat(wVp)}-+-${'-'.repeat(wDiff)}-+-${'-'.repeat(wStatus)}`;

  console.log('');
  console.log(line('Route', 'Viewport', 'Diff %', 'Status'));
  console.log(sep);
  for (const r of rows) {
    console.log(line(r.route, r.viewport, r.diff, r.status));
  }
  console.log('');
}

function parseOnlyFilter(argv) {
  let raw = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--only=')) {
      raw = arg.slice('--only='.length);
      break;
    }
    if (arg === '--only' && i + 1 < argv.length) {
      raw = argv[i + 1];
      break;
    }
  }
  if (raw === null) return null;

  const set = new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  if (set.size === 0) {
    console.error('Invalid --only filter. Example: --only=desktop/home,mobile/dashboard');
    process.exit(1);
  }
  return set;
}

function filterRoutesForViewport(routes, viewportName, onlyFilter) {
  if (!onlyFilter) return routes;
  return routes.filter((route) => onlyFilter.has(`${viewportName}/${route.slug}`.toLowerCase()));
}

async function main() {
  loadLocalEnv(ENV_FILE);

  const argv = process.argv.slice(2);
  const args = new Set(argv);
  const isCheck = args.has('--check');
  const isCapture = args.has('--capture') || !isCheck;
  const onlyFilter = parseOnlyFilter(argv);

  if (isCheck && args.has('--capture')) {
    console.error('Specify either --capture or --check, not both.');
    process.exit(1);
  }

  const baseUrl = (process.env.UI_CAPTURE_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const email = (process.env.UI_TEST_EMAIL || '').trim();
  const password = process.env.UI_TEST_PASSWORD || '';
  const hasCreds = Boolean(email && password);

  if (isCheck && !fs.existsSync(BASELINE_DIR)) {
    console.error('\nNo baseline found at ui-baseline/. Run `npm run ui:capture` first.\n');
    process.exit(1);
  }

  if (onlyFilter) {
    const validTargets = new Set(
      VIEWPORTS.flatMap((vp) => ALL_ROUTES.map((r) => `${vp.name}/${r.slug}`.toLowerCase()))
    );
    const unknown = [...onlyFilter].filter((item) => !validTargets.has(item));
    if (unknown.length > 0) {
      console.warn(`[warn] Ignoring unknown --only target(s): ${unknown.join(', ')}`);
    }
  }

  await ensureServerReachable(baseUrl);

  const browserRef = { current: await launchBrowser() };
  const capturedAll = [];
  let auth = null;

  try {
    const filterNote = onlyFilter ? ` [only: ${[...onlyFilter].join(', ')}]` : '';
    console.log(`\nCubora UI Visual Guard — ${isCheck ? 'CHECK' : 'CAPTURE'} (${baseUrl})${filterNote}`);

    for (const viewport of VIEWPORTS) {
      const publicForVp = filterRoutesForViewport(PUBLIC_ROUTES, viewport.name, onlyFilter);
      const items = await captureRouteSet({
        browserRef,
        baseUrl,
        outDir: isCheck ? LATEST_DIR : BASELINE_DIR,
        routes: publicForVp,
        viewport,
        storageState: null,
        userId: null,
      });
      capturedAll.push(...items);
    }

    const needsProtected = VIEWPORTS.some(
      (vp) => filterRoutesForViewport(PROTECTED_ROUTES, vp.name, onlyFilter).length > 0
    );

    if (needsProtected && hasCreds) {
      console.log('\nAuthenticating once via /login...');
      auth = await authenticate(browserRef.current, baseUrl, email, password);

      for (const viewport of VIEWPORTS) {
        const protectedForVp = filterRoutesForViewport(PROTECTED_ROUTES, viewport.name, onlyFilter);
        const items = await captureRouteSet({
          browserRef,
          baseUrl,
          outDir: isCheck ? LATEST_DIR : BASELINE_DIR,
          routes: protectedForVp,
          viewport,
          storageState: auth.storageState,
          userId: auth.userId,
        });
        capturedAll.push(...items);
      }
    } else if (needsProtected && !hasCreds) {
      console.log('\n[info] UI_TEST_EMAIL / UI_TEST_PASSWORD not set — skipped protected routes.');
      console.log('[hint] Create .env.ui.local (gitignored) with:');
      console.log('       UI_CAPTURE_URL=http://localhost:5173');
      console.log('       UI_TEST_EMAIL=your-test-account@example.com');
      console.log('       UI_TEST_PASSWORD=your-password\n');
    }
  } finally {
    await browserRef.current.close().catch(() => {});
  }

  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  if (isCapture) {
    // Keep all routes in gallery.html when using --only if baseline PNGs exist on disk
    const hasProtectedOnDisk = PROTECTED_ROUTES.some(
      (r) =>
        fs.existsSync(path.join(BASELINE_DIR, 'desktop', `${r.slug}.png`)) ||
        fs.existsSync(path.join(BASELINE_DIR, 'mobile', `${r.slug}.png`))
    );
    const galleryHasAuth = Boolean(auth) || hasProtectedOnDisk;
    const galleryRoutes = onlyFilter
      ? ALL_ROUTES.filter(
          (r) =>
            r.group === 'public' ||
            galleryHasAuth ||
            capturedAll.some((item) => item.route.slug === r.slug)
        )
      : auth
        ? ALL_ROUTES
        : galleryHasAuth
          ? ALL_ROUTES
          : PUBLIC_ROUTES;

    generateGalleryHtml({
      routes: galleryRoutes,
      baseUrl,
      capturedAt: timestamp,
      hasAuth: galleryHasAuth,
    });
    const failedCaptures = capturedAll.filter((i) => i.error);
    console.log(`\nGallery ready: ${path.join(BASELINE_DIR, 'gallery.html')}`);
    if (failedCaptures.length > 0) {
      console.error(`${failedCaptures.length} capture(s) encountered errors.`);
      process.exit(1);
    }
    return;
  }

  const results = compareCaptures(capturedAll);
  printSummaryTable(results);
  generateDiffReportHtml({ results, baseUrl, checkedAt: timestamp });
  console.log(`Diff report ready: ${path.join(DIFF_DIR, 'report.html')}`);

  const failures = results.filter((r) => r.failed);
  if (failures.length > 0) {
    console.error(`${failures.length} visual check(s) failed.\n`);
    process.exit(1);
  }
  console.log('All visual checks passed.\n');
}

main().catch((err) => {
  console.error('\nVisual guard failed unexpectedly:', err);
  process.exit(1);
});
