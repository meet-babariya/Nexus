import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const releaseDir = path.join(rootDir, 'release');

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = pkg.version || '1.0.0';

if (!fs.existsSync(distDir)) {
  throw new Error('dist/ does not exist. Run "npm run build" first.');
}

// Remove leftover OS metadata and unbundled raw copy of public/sidepanel.html
for (const junk of ['.DS_Store', 'sidepanel.html']) {
  const junkPath = path.join(distDir, junk);
  if (fs.existsSync(junkPath)) {
    fs.rmSync(junkPath, { force: true });
  }
}

const requiredFiles = [
  'manifest.json',
  'public/sidepanel.html',
  'public/sidepanel.js',
  'sidepanel.css',
  'src/background/service_worker.js',
  'src/content/detector.js',
  'pdf.worker.min.mjs',
  'icons/icon16.png',
  'icons/icon32.png',
  'icons/icon48.png',
  'icons/icon128.png',
];

for (const rel of requiredFiles) {
  const full = path.join(distDir, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing required build output: dist/${rel}`);
  }
}

function addDirToZip(zip, dir, base = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const fullPath = path.join(dir, entry.name);
    const zipPath = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      addDirToZip(zip, fullPath, zipPath);
    } else if (entry.isFile()) {
      zip.file(zipPath, fs.readFileSync(fullPath));
    }
  }
}

const zip = new JSZip();
addDirToZip(zip, distDir);

fs.mkdirSync(releaseDir, { recursive: true });
const outFile = path.join(releaseDir, `nexus-v${version}.zip`);
const buffer = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 9 },
});

fs.writeFileSync(outFile, buffer);

const entries = Object.keys(zip.files).filter((k) => !zip.files[k].dir);
console.log(`Packaged ${entries.length} files into ${path.relative(rootDir, outFile)} (${(buffer.length / 1024).toFixed(1)} KB)`);
