const fs = require('node:fs/promises');
const path = require('node:path');
const { getIconsToolsetPath } = require('app-builder-lib/out/toolsets/icons');

/** Reuse the PNG encoder bundled with our locked icon tool; no extra image dependency. */
async function generateBrowserIcons(appDirectory) {
  const toolset = await getIconsToolsetPath();
  const wasm = await fs.readFile(path.join(toolset, 'vips.wasm'));
  const vips = await require(path.join(toolset, 'vips-node.js'))({
    dynamicLibraries: [],
    instantiateWasm(imports, receive) {
      WebAssembly.instantiate(wasm, imports).then((result) =>
        receive(result.instance, result.module),
      );
      return {};
    },
  });
  const input = await fs.readFile(path.join(appDirectory, 'assets/native/icon.png'));
  for (const [file, size, opaque] of [
    ['favicon-96x96.png', 96, false],
    ['apple-touch-icon.png', 180, true],
    ['web-app-icon-192.png', 192, false],
    ['web-app-icon-512.png', 512, false],
  ]) {
    const resized = vips.Image.thumbnailBuffer(input, size, { height: size, size: vips.Size.both });
    const image = opaque ? resized.flatten({ background: [41, 63, 55] }) : resized;
    try {
      await fs.writeFile(path.join(appDirectory, 'public', file), image.writeToBuffer('.png'));
    } finally {
      if (image !== resized) image.delete();
      resized.delete();
    }
  }
}

module.exports = { generateBrowserIcons };
