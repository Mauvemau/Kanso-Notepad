const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { LinuxTargetHelper } = require('app-builder-lib/out/targets/LinuxTargetHelper');
const { convertIcon } = require('app-builder-lib/out/util/iconConverter');
const root = path.resolve(__dirname, '..');
const { build } = require('../package.json');

test('native icons have explicit paths and correctly sized PNG assets', () => {
  for (const platform of ['win', 'mac', 'linux']) {
    assert.ok(fs.existsSync(path.join(root, build[platform].icon)), platform);
  }
  for (const size of [16, 24, 32, 48, 64, 128, 256, 512]) {
    const png = fs.readFileSync(path.join(root, build.linux.icon, `${size}x${size}.png`));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});

test('browser and home-screen icons have the declared PNG resolutions', () => {
  const files = {
    'favicon-96x96.png': 96,
    'apple-touch-icon.png': 180,
    'web-app-icon-192.png': 192,
    'web-app-icon-512.png': 512,
  };
  for (const [name, size] of Object.entries(files)) {
    const png = fs.readFileSync(path.join(root, 'public', name));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), size, name);
    assert.equal(png.readUInt32BE(20), size, name);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/site.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'Kanso Notepad');
  for (const icon of manifest.icons) {
    assert.equal(icon.sizes, `${files[path.basename(icon.src)]}x${files[path.basename(icon.src)]}`);
    assert.equal(icon.type, 'image/png');
  }
});

test('the real Linux icon helper resolves our app icons instead of the toolbar SVG directory', async () => {
  const helper = new LinuxTargetHelper({
    config: build,
    platformSpecificBuildOptions: build.linux,
    getDefaultFrameworkIcon: () => null,
    resolveIcon: async (sources, fallbackSources, format) => {
      const result = await convertIcon({
        sources,
        fallbackSources,
        roots: [path.join(root, 'assets'), root],
        format,
        outDir: path.join(root, 'release/.icon-regression-check'),
      });
      assert.equal(result.isFallback, false);
      return result.icons;
    },
  });
  const icons = await helper.icons;
  assert.equal(icons.length, 8);
  assert.equal(helper.maxIconPath, path.join(root, build.linux.icon, '512x512.png'));
});
