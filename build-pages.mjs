// Pages runs this from the repository root with dist/ as the output directory.
// Advanced mode reads dist/_worker.js. Pages bundles root functions/ separately.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';

const root = new URL('./', import.meta.url);
const dist = new URL('dist/', root);
const present = path => existsSync(new URL(path, root));
const files = [
  '_headers', 'index.html', 'intro', 'og.png', 'fonts',
  'jiexi.css', 'skins.css', 'skins.js', 'coast.css', 'christmas-2026.js', 'snow.js',
  'closure.webp', 'closure-motion.js', 'closure-actor.webp', 'closure-plate.webp',
  'closure-walk.svg', 'closure-pet.webp', 'rossi-click.js', 'rossi-coast.webp',
  'rossi-walk.svg', 'rossi-pet.svg', 'pet-chat.js', 'video-save.js', 'video-save.css', 'jx-motion.css', 'jx-motion.js',
];
if (present('coast.js')) files.push('coast.js');
if (present('functions/') === present('_worker.js')) {
  throw new Error('Expected exactly one Pages backend entry point');
}
if (present('functions/')) files.push('app.js', 'history.js', 'media-hosts.js');
else files.push('_worker.js');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const name of files) {
  cpSync(new URL(name, root), new URL(name, dist), { recursive: true });
}
