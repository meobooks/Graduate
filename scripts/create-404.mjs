// GitHub Pages has no SPA rewrite: it serves 404.html for unknown paths.
// Copying the app shell there lets deep links and reloads reach the router.
import { copyFileSync } from 'node:fs';

copyFileSync('dist/index.html', 'dist/404.html');
