import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const clientRoot = path.resolve(__dirname, '..');
const distDir = path.join(clientRoot, 'dist');
const indexPath = path.join(distDir, 'index.html');

function run() {
  if (!fs.existsSync(indexPath)) {
    console.error(`[Verify Assets] Error: index.html not found at ${indexPath}`);
    process.exit(1);
  }

  const html = fs.readFileSync(indexPath, 'utf8');
  
  // Find all matches for src="..." or href="..." starting with "/"
  const regex = /(src|href)="([^"]+)"/g;
  let match;
  let filesToVerify = [];

  while ((match = regex.exec(html)) !== null) {
    const filePath = match[2];
    // Verify local absolute paths, ignoring protocol links, data URIs, or hash anchors
    if (filePath.startsWith('/') && !filePath.startsWith('//') && !filePath.startsWith('http')) {
      filesToVerify.push(filePath);
    }
  }

  console.log(`[Verify Assets] Found ${filesToVerify.length} asset references in index.html to verify.`);
  
  let missingFiles = [];

  for (const file of filesToVerify) {
    // Resolve path on disk (remove leading slash)
    const diskPath = path.join(distDir, file.substring(1));
    if (!fs.existsSync(diskPath)) {
      missingFiles.push({ reference: file, diskPath });
    }
  }

  if (missingFiles.length > 0) {
    console.error('[Verify Assets] ERROR: The following referenced assets in index.html do not exist on disk:');
    missingFiles.forEach(item => {
      console.error(`  - Reference: ${item.reference} (Expected at: ${item.diskPath})`);
    });
    process.exit(1);
  }

  console.log('[Verify Assets] Success: All referenced assets in index.html verified and exist on disk.');
}

run();
