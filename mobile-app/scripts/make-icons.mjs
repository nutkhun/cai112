// Draws the app icons and splash screens for Android and iPhone/iPad from the same icon
// drawing as the desktop apps (../windows-app/scripts/icon.html).
// Needs Playwright with Chromium (and Python with Pillow, to flatten the iOS icon).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const res = path.join(root, 'android', 'app', 'src', 'main', 'res');
const iosAssets = path.join(root, 'ios', 'App', 'App', 'Assets.xcassets');
const SPLASH_BG = '#05070d';

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`file://${path.join(root, '..', 'windows-app', 'scripts', 'icon.html')}`);
await page.evaluate(() => document.fonts.ready);

/** Renders in the page; `kind` is icon | round | splash. Returns PNG bytes. */
const render = async (kind, width, height = width, options = {}) => {
  const dataUrl = await page.evaluate(([kind, w, h, o, bg]) => {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d');
    const draw = (size, opts) => new Promise((done) => {
      const img = new Image();
      img.onload = () => done(img);
      img.src = drawIcon(size, opts);
    });
    return (async () => {
      if (kind === 'splash') {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        const size = Math.round(Math.min(w, h) * 0.6);
        ctx.drawImage(await draw(size, { tile: false, background: false }), (w - size) / 2, (h - size) / 2);
      } else {
        const img = await draw(w, o);
        if (kind === 'round') {
          ctx.beginPath(); ctx.arc(w / 2, w / 2, w / 2, 0, Math.PI * 2); ctx.clip();
        }
        ctx.drawImage(img, 0, 0);
      }
      return out.toDataURL('image/png');
    })();
  }, [kind, width, height, options, SPLASH_BG]);
  return Buffer.from(dataUrl.split(',')[1], 'base64');
};

// Android launcher icons: legacy square, round, and the adaptive-icon foreground (108 dp,
// full-bleed: the launcher masks it to its own shape).
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [density, scale] of Object.entries(densities)) {
  const dir = path.join(res, `mipmap-${density}`);
  const small = Math.round(48 * scale);
  const withText = small >= 96;  // the words are unreadable smaller than this
  writeFileSync(path.join(dir, 'ic_launcher.png'), await render('icon', small, small, { withText }));
  writeFileSync(path.join(dir, 'ic_launcher_round.png'), await render('round', small, small, { withText, tile: false }));
  writeFileSync(path.join(dir, 'ic_launcher_foreground.png'),
    await render('icon', Math.round(108 * scale), Math.round(108 * scale), { tile: false }));
}

// Android splash screens (before Android 12; newer versions show the launcher icon).
const splashes = {
  drawable: [480, 320],
  'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480], 'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280],
  'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920],
};
for (const [dir, [w, h]] of Object.entries(splashes)) {
  writeFileSync(path.join(res, dir, 'splash.png'), await render('splash', w, h));
}

// iPhone/iPad: one 1024 icon (iOS rounds the corners itself) and the splash image.
const iosIcon = path.join(iosAssets, 'AppIcon.appiconset', 'AppIcon-512@2x.png');
writeFileSync(iosIcon, await render('icon', 1024, 1024, { tile: false }));
for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
  writeFileSync(path.join(iosAssets, 'Splash.imageset', name), await render('splash', 2732, 2732));
}
await browser.close();

// The App Store wants the icon without an alpha channel.
execFileSync('python3', ['-c',
  'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[1])', iosIcon]);
console.log('Wrote the Android and iOS icons and splash screens');
