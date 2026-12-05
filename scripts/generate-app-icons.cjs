const fs = require('node:fs/promises');
const path = require('node:path');
const { runIconsTool } = require('app-builder-lib/out/toolsets/icons');
const { generateBrowserIcons } = require('./generate-browser-icons.cjs');

/** Keep native packaging assets separate from the SVG toolbar icon collection. */
async function generateAppIcons() {
  const appDirectory = path.resolve(__dirname, '..');
  const inputFile = path.join(appDirectory, 'assets/icon.svg');
  const outDir = path.join(appDirectory, 'assets/native');
  const linuxDirectory = path.join(outDir, 'linux');
  await fs.mkdir(linuxDirectory, { recursive: true });
  // Use the icon tool shipped with our locked electron-builder dependency.
  await runIconsTool({ inputFile, outputFormat: 'set', outDir: linuxDirectory });
  await runIconsTool({ inputFile, outputFormat: 'ico', outDir });
  await runIconsTool({ inputFile, outputFormat: 'icns', outDir });
  await fs.copyFile(path.join(linuxDirectory, '512x512.png'), path.join(outDir, 'icon.png'));
  await fs.copyFile(path.join(outDir, 'icon.ico'), path.join(appDirectory, 'public/favicon.ico'));
  await generateBrowserIcons(appDirectory);
  console.log(
    'Generated native app icons, browser favicons, and home-screen icons from assets/icon.svg.',
  );
}

if (require.main === module) {
  generateAppIcons().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { generateAppIcons };
