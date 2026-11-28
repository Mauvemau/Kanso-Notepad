const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { repositoryRoot, appDirectory, artifactName } = require('./config.cjs');

function run(command, args, cwd = repositoryRoot, shell = false) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, shell, stdio: 'inherit', windowsHide: true });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(command)} failed (${signal ?? code}).`));
    });
  });
}

function dependencyEntry(name, relativeEntry) {
  return path.join(path.dirname(require.resolve(`${name}/package.json`)), relativeEntry);
}

async function ensureDependencies() {
  try {
    dependencyEntry('vite', 'bin/vite.js');
    dependencyEntry('electron-builder', 'cli.js');
  } catch {
    console.log('Installing locked build dependencies…');
    // The Windows shell is only used for this fixed npm command, never for paths or CLI input.
    await run(
      process.platform === 'win32' ? 'npm.cmd' : 'npm',
      ['ci'],
      repositoryRoot,
      process.platform === 'win32',
    );
  }
}

async function prepareBuild(hasDesktop) {
  if (hasDesktop) await require('../generate-app-icons.cjs').generateAppIcons();
  const typescript = dependencyEntry('typescript', 'bin/tsc');
  await run(process.execPath, [typescript, '-p', path.join(appDirectory, 'tsconfig.json')]);
  await run(process.execPath, [dependencyEntry('vite', 'bin/vite.js'), 'build'], appDirectory);
}

async function buildBrowser(directory, version, arch) {
  const site = path.join(directory, 'site');
  await fs.cp(path.join(appDirectory, 'dist'), site, { recursive: true });
  await fs.cp(path.join(appDirectory, 'licenses'), path.join(site, 'licenses'), {
    recursive: true,
  });
  await fs.copyFile(path.join(repositoryRoot, 'LICENSE'), path.join(site, 'LICENSE'));
  const artifact = artifactName('browser', version, arch);
  const { archive } = require('app-builder-lib/out/targets/archive');
  // ZIP opens directly to index.html, assets/, vendor/, and licenses/ for static hosting.
  await archive('zip', path.join(directory, artifact), site, {
    withoutDir: true,
    compression: 'normal',
  });
  return artifact;
}

async function buildDesktop(directory, workDirectory, target, version, arch) {
  const artifact = artifactName(target, version, arch);
  const output = path.join(workDirectory, 'packager');
  await run(
    process.execPath,
    [
      dependencyEntry('electron-builder', 'cli.js'),
      target === 'linux' ? '--linux' : '--win',
      target === 'installer' ? 'nsis' : target === 'windows' ? 'portable' : 'AppImage',
      `--${arch}`,
      '--publish',
      'never',
      `--config.directories.output=${output}`,
      `--config.artifactName=${artifact}`,
    ],
    appDirectory,
  );
  await fs.copyFile(path.join(output, artifact), path.join(directory, artifact));
  if (target === 'linux') await fs.chmod(path.join(directory, artifact), 0o755);
  return artifact;
}

module.exports = { ensureDependencies, prepareBuild, buildBrowser, buildDesktop };
