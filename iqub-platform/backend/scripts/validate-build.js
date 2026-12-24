const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function collectJavaScript(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectJavaScript(file);
    return entry.isFile() && file.endsWith('.js') ? [file] : [];
  });
}

const roots = ['src', 'api'].filter((directory) => fs.existsSync(directory));
const files = [
  ...roots.flatMap(collectJavaScript),
  'app.js',
  ...collectJavaScript('scripts'),
];
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], {
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    process.stderr.write(
      result.stderr || result.error?.message || `Failed to check ${file}\n`,
    );
    process.exit(1);
  }
}
process.stdout.write(`Validated ${files.length} JavaScript files.\n`);
