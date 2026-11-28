const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

/** Vite's dist directory is shared by targets, so allow one shipping job at a time. */
async function acquireReleaseLock(root) {
  await fs.mkdir(root, { recursive: true });
  const file = path.join(root, '.ship-lock.json');
  let handle;
  try {
    handle = await fs.open(file, 'wx');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error(
      `Another shipping job is running. If a previous job was interrupted, remove ${file} and retry.`,
    );
  }
  await handle.writeFile(JSON.stringify({ pid: process.pid, host: os.hostname() }));
  return async () => {
    await handle.close();
    await fs.unlink(file);
  };
}

module.exports = { acquireReleaseLock };
