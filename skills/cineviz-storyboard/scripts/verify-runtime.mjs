import { readFile, readdir, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve, sep } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const inventory = JSON.parse(await readFile(new URL('../runtime-integrity.json', import.meta.url), 'utf8'));
if (inventory.schema !== 'cineviz.public-skill-integrity.v1') throw Error('Unsupported runtime inventory');
let count = 0;
for (const [relative, expected] of Object.entries(inventory.files)) {
    const path = resolve(root, relative);
    if (!path.startsWith(root) || !/^[a-f0-9]{64}$/.test(expected) || (await lstat(path)).isSymbolicLink()) throw Error('Unsafe integrity entry');
    const actual = createHash('sha256').update(await readFile(path)).digest('hex');
    if (actual !== expected) throw Error('Runtime integrity check failed: ' + relative);
    count++;
}
async function checkWeights(folder) {
    for (const entry of await readdir(folder, {withFileTypes:true})) {
        const path = resolve(folder, entry.name);
        if (entry.isSymbolicLink()) throw Error('Unexpected symlink in Skill');
        if (entry.isDirectory()) await checkWeights(path + sep);
        else if (/\.(onnx|mp4|mov|mkv|zip)$/i.test(entry.name)) throw Error('Model or film data must remain outside the public Skill');
    }
}
await checkWeights(root);
console.log(JSON.stringify({verifiedFiles:count, modelWeightsIncluded:false}));
