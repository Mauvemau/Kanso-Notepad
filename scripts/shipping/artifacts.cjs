const fs = require('node:fs/promises');
const path = require('node:path');
const { createReadStream } = require('node:fs');
const { createHash, randomUUID } = require('node:crypto');

function ownedPath(root, target) {
  const absolute = path.resolve(target);
  const relative = path.relative(path.resolve(root), absolute);
  if (
    !relative ||
    relative.startsWith(`..${path.sep}`) ||
    relative === '..' ||
    path.isAbsolute(relative)
  )
    throw new Error(`Refusing to alter a path outside the release directory: ${absolute}`);
  return absolute;
}

async function removeOwned(root, target) {
  await fs.rm(ownedPath(root, target), { recursive: true, force: true });
}

async function checksum(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function writeManifest(directory, { version, target, arch, artifact }) {
  const file = path.join(directory, artifact);
  const sha256 = await checksum(file);
  const { size } = await fs.stat(file);
  await fs.writeFile(path.join(directory, 'SHA256SUMS'), `${sha256}  ${artifact}\n`);
  await fs.writeFile(
    path.join(directory, 'release.json'),
    JSON.stringify(
      {
        app: 'Kanso Notepad',
        version,
        target,
        ...(target === 'browser' ? {} : { arch }),
        artifact,
        bytes: size,
        sha256,
      },
      null,
      2,
    ) + '\n',
  );
}

/** Replace a previous build only after the complete new release is ready. */
async function publishRelease(root, preparedDirectory, destination) {
  ownedPath(root, preparedDirectory);
  ownedPath(root, destination);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const backup = `${destination}.previous-${randomUUID()}`;
  let hadPrevious = false;
  try {
    await fs.rename(destination, backup);
    hadPrevious = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await fs.rename(preparedDirectory, destination);
  } catch (error) {
    if (hadPrevious) await fs.rename(backup, destination);
    throw error;
  }
  if (hadPrevious) await removeOwned(root, backup);
}

module.exports = { ownedPath, removeOwned, checksum, writeManifest, publishRelease };
