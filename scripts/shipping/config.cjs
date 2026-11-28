const path = require('node:path');

const repositoryRoot = path.resolve(__dirname, '../..');
const appDirectory = repositoryRoot;
const releaseRoot = path.join(repositoryRoot, 'release');

function selectTargets(target, platform = process.platform) {
  if (!['all', 'browser', 'windows', 'installer', 'linux'].includes(target))
    throw new Error('Choose all, browser, windows, installer, or linux.');
  if (target === 'all') {
    const desktop = platform === 'win32' ? 'windows' : platform === 'linux' ? 'linux' : null;
    return desktop === 'windows'
      ? ['browser', 'windows', 'installer']
      : desktop
        ? ['browser', desktop]
        : ['browser'];
  }
  if (['windows', 'installer'].includes(target) && platform !== 'win32')
    throw new Error('Build Windows portable on Windows. Use the browser target on this OS.');
  if (target === 'linux' && platform !== 'linux')
    throw new Error('Build AppImage on Linux. Use the Windows or browser target on this OS.');
  return [target];
}

function parseArguments(args) {
  const target = args[0] ?? 'all';
  const options = args.slice(1);
  if (options.some((option) => !/^--arch=(x64|arm64)$/.test(option)) || options.length > 1)
    throw new Error(
      'Usage: node scripts/ship.cjs [all|browser|windows|installer|linux] [--arch=x64|--arch=arm64]',
    );
  const arch = options[0]?.slice('--arch='.length) ?? process.arch;
  if (!['x64', 'arm64'].includes(arch))
    throw new Error('Supported release architectures: x64, arm64.');
  return { target, arch };
}

function artifactName(target, version, arch) {
  if (!/^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][0-9A-Za-z.+-]+)?$/.test(version))
    throw new Error(`Invalid app version: ${version}`);
  const suffix =
    target === 'browser'
      ? 'browser.zip'
      : target === 'windows'
        ? `windows-${arch}-portable.exe`
        : target === 'installer'
          ? `windows-${arch}-setup.exe`
          : `${target}-${arch}.AppImage`;
  return `Kanso-Notepad-${version}-${suffix}`;
}

module.exports = {
  repositoryRoot,
  appDirectory,
  releaseRoot,
  selectTargets,
  parseArguments,
  artifactName,
};
