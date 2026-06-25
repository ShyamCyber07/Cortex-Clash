import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const clientRoot = path.resolve(__dirname, '..');
const distDir = path.join(clientRoot, 'dist');
const assetsDir = path.join(distDir, 'assets');
const swFile = path.join(distDir, 'sw.js');

function run() {
  if (!fs.existsSync(swFile)) {
    console.error(`[Version SW] Error: Service worker file not found at ${swFile}`);
    process.exit(1);
  }

  // 1. Generate version string
  const buildVersion = new Date().toISOString().replace(/[^0-9]/g, '');
  console.log(`[Version SW] Generating cache version: ${buildVersion}`);

  // 2. Scan assets
  let assetFiles = [];
  if (fs.existsSync(assetsDir)) {
    const files = fs.readdirSync(assetsDir);
    assetFiles = files
      .filter(file => {
        // Exclude source maps
        return !file.endsWith('.map');
      })
      .map(file => `/assets/${file}`);
    console.log(`[Version SW] Found ${assetFiles.length} assets to precache.`);
  } else {
    console.warn(`[Version SW] Warning: Assets directory not found at ${assetsDir}`);
  }

  // 3. Read dist/sw.js
  let swContent = fs.readFileSync(swFile, 'utf8');

  // 4. Replace version placeholder
  swContent = swContent.replace('__BUILD_VERSION__', buildVersion);

  // 5. Inject precache assets
  const precacheString = assetFiles.map(asset => `  '${asset}'`).join(',\n');
  swContent = swContent.replace('/* __PRECACHE_ASSETS__ */', precacheString);

  // 6. Write back to dist/sw.js
  fs.writeFileSync(swFile, swContent, 'utf8');
  console.log(`[Version SW] Service worker versioned successfully at ${swFile}`);
}

run();
