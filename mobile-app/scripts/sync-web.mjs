// Copies the shared web app (../windows-app/src) and the images it uses into www/,
// which Capacitor bundles into the iPhone/iPad and Android apps.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const shared = path.join(root, '..', 'windows-app');
const www = path.join(root, 'www');

rmSync(www, { recursive: true, force: true });
mkdirSync(path.join(www, 'assets'), { recursive: true });
cpSync(path.join(shared, 'src'), www, { recursive: true });
for (const image of ['icon.png', 'getworkdone-logo.png']) {
  cpSync(path.join(shared, 'assets', image), path.join(www, 'assets', image));
}
// The desktop app keeps its images one folder up; here they sit beside the page.
for (const file of readdirSync(www)) {
  if (!/\.(html|js|css)$/.test(file)) continue;
  const target = path.join(www, file);
  writeFileSync(target, readFileSync(target, 'utf8').replaceAll('../assets/', 'assets/'));
}
console.log('Copied the web app into www/');
