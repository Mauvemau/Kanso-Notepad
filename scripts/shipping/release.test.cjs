const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { selectTargets, parseArguments, artifactName } = require('./config.cjs');
const {
  ownedPath,
  removeOwned,
  checksum,
  writeManifest,
  publishRelease,
} = require('./artifacts.cjs');
const { acquireReleaseLock } = require('./lock.cjs');

test('shipping selects native targets and rejects unsupported host/target combinations', () => {
  assert.deepEqual(selectTargets('all', 'win32'), ['browser', 'windows', 'installer']);
  assert.deepEqual(selectTargets('all', 'linux'), ['browser', 'linux']);
  assert.deepEqual(selectTargets('browser', 'darwin'), ['browser']);
  assert.throws(() => selectTargets('linux', 'win32'), /Build AppImage on Linux/);
  assert.throws(() => selectTargets('windows', 'linux'), /Build Windows portable on Windows/);
  assert.deepEqual(selectTargets('installer', 'win32'), ['installer']);
  assert.throws(() => selectTargets('installer', 'linux'), /Windows/);
  assert.equal(
    artifactName('installer', '0.1.27', 'x64'),
    'Kanso-Notepad-0.1.27-windows-x64-setup.exe',
  );
  assert.equal(
    artifactName('windows', '0.2.0', 'x64'),
    'Kanso-Notepad-0.2.0-windows-x64-portable.exe',
  );
  assert.throws(() => parseArguments(['browser', '--unknown']), /Usage/);
  assert.equal(parseArguments(['linux', '--arch=arm64']).arch, 'arm64');
  assert.equal(artifactName('browser', '0.2.0', 'x64'), 'Kanso-Notepad-0.2.0-browser.zip');
  assert.throws(() => artifactName('browser', '../outside', 'x64'), /Invalid app version/);
});

test('release directories are replaced only when a prepared artifact is ready', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'kanso-shipping-test-'));
  try {
    assert.throws(() => ownedPath(root, path.dirname(root)), /outside/);
    assert.throws(() => ownedPath(root, root), /outside/);
    const destination = path.join(root, '0.2.0/browser');
    await fs.mkdir(destination, { recursive: true });
    await fs.writeFile(path.join(destination, 'previous'), 'preserve me');
    await assert.rejects(publishRelease(root, path.join(root, 'missing'), destination));
    assert.equal(await fs.readFile(path.join(destination, 'previous'), 'utf8'), 'preserve me');
    const prepared = path.join(root, 'prepared');
    await fs.mkdir(prepared);
    await fs.writeFile(path.join(prepared, 'release.zip'), 'new artifact');
    await writeManifest(prepared, {
      version: '0.2.0',
      target: 'browser',
      arch: 'x64',
      artifact: 'release.zip',
    });
    await publishRelease(root, prepared, destination);
    const manifest = JSON.parse(await fs.readFile(path.join(destination, 'release.json'), 'utf8'));
    assert.equal(manifest.sha256, await checksum(path.join(destination, 'release.zip')));
    assert.equal(manifest.bytes, 12);
    assert.match(
      await fs.readFile(path.join(destination, 'SHA256SUMS'), 'utf8'),
      /  release.zip\n$/,
    );
    await assert.rejects(fs.access(path.join(destination, 'previous')));
    await removeOwned(root, destination);
  } finally {
    // The root is a unique directory created by this test, never a project/output folder.
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('concurrent shipping jobs cannot overwrite the shared build output', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'kanso-shipping-lock-'));
  try {
    const unlock = await acquireReleaseLock(root);
    await assert.rejects(acquireReleaseLock(root), /Another shipping job/);
    await unlock();
    const unlockAgain = await acquireReleaseLock(root);
    await unlockAgain();
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
