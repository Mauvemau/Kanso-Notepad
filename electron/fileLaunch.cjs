const path = require('node:path');
const fs = require('node:fs/promises');

function fileArguments(argv, workingDirectory, paths = path) {
  return [
    ...new Set(
      argv
        .slice(1)
        .filter((argument) => !argument.startsWith('-') && /\.(kwtxt|txt)$/i.test(argument))
        .map((argument) => paths.resolve(workingDirectory, argument)),
    ),
  ];
}

function createFileLaunchQueue() {
  const pending = new Set();
  return {
    add(files) {
      for (const file of files) pending.add(file);
    },
    async take() {
      // Remove only this batch before awaiting I/O, so later launches remain queued.
      const batch = [...pending];
      pending.clear();
      return Promise.all(
        batch.map(async (filePath) => {
          try {
            return {
              path: filePath,
              name: path.basename(filePath),
              content: await fs.readFile(filePath, 'utf8'),
            };
          } catch (error) {
            return { path: filePath, error: String(error) };
          }
        }),
      );
    },
  };
}

module.exports = { fileArguments, createFileLaunchQueue };
