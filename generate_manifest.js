const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const excludedFiles = new Set(['manifest.json', 'settings.json', 'module.config.json']);
const excludedDirs = new Set(['.git', 'node_modules']);

function walk(dir, relative = '') {
    const result = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            if (excludedDirs.has(entry.name)) continue;
            const childRelative = relative ? `${relative}/${entry.name}` : entry.name;
            result.push(...walk(path.join(dir, entry.name), childRelative));
        } else if (entry.isFile()) {
            const fileRelative = relative ? `${relative}/${entry.name}` : entry.name;
            if (!excludedFiles.has(fileRelative)) result.push(fileRelative);
        }
    }
    return result;
}

const files = {};
for (const relative of walk(root).sort()) {
    const data = fs.readFileSync(path.join(root, relative));
    files[relative] = crypto.createHash('sha256').update(data).digest('hex').toUpperCase();
}

fs.writeFileSync(path.join(root, 'manifest.json'), `${JSON.stringify({ files }, null, 4)}\n`);
console.log(`Wrote manifest.json with ${Object.keys(files).length} files.`);
