const fs = require('node:fs/promises');
const path = require('node:path');
const {
  appDirectory,
  releaseRoot,
  selectTargets,
  parseArguments,
  artifactName,
} = require('./shipping/config.cjs');
const {
  ensureDependencies,
  prepareBuild,
  buildBrowser,
  buildDesktop,
} = require('./shipping/build.cjs');
const { removeOwned, writeManifest, publishRelease } = require('./shipping/artifacts.cjs');
const { acquireReleaseLock } = require('./shipping/lock.cjs');

async function ship() {
  if (process.argv.includes('--help')) {
    console.log(
      'Usage: node scripts/ship.cjs [all|browser|windows|installer|linux] [--arch=x64|--arch=arm64]\nall builds the browser and the desktop target for this OS. Outputs: release/<app-version>/<target>/.',
    );
    return;
  }
  const { target, arch } = parseArguments(process.argv.slice(2));
  const targets = selectTargets(target);
  const { version } = JSON.parse(
    await fs.readFile(path.join(appDirectory, 'package.json'), 'utf8'),
  );
  artifactName('browser', version, arch); // Validate version before constructing output paths.
  console.log(`Preparing Kanso Notepad ${version}: ${targets.join(', ')} (${arch})`);
  const unlock = await acquireReleaseLock(releaseRoot);
  let workspace;
  try {
    await ensureDependencies();
    await prepareBuild(targets.some((value) => value !== 'browser'));
    workspace = await fs.mkdtemp(path.join(releaseRoot, '.ship-'));
    for (const target of targets) {
      const directoryName = target === 'browser' ? 'browser' : `${target}-${arch}`;
      const prepared = path.join(workspace, directoryName);
      await fs.mkdir(prepared);
      const artifact =
        target === 'browser'
          ? await buildBrowser(prepared, version, arch)
          : await buildDesktop(prepared, workspace, target, version, arch);
      await writeManifest(prepared, { version, target, arch, artifact });
      const destination = path.join(releaseRoot, version, directoryName);
      await publishRelease(releaseRoot, prepared, destination);
      console.log(`Ready to ship: ${path.join(destination, artifact)}`);
      if (target === 'browser')
        console.log(`Deploy this folder: ${path.join(destination, 'site')}`);
    }
  } finally {
    try {
      if (workspace) await removeOwned(releaseRoot, workspace);
    } finally {
      await unlock();
    }
  }
}

ship().catch((error) => {
  console.error(`Release build failed: ${error.message}`);
  process.exitCode = 1;
});
