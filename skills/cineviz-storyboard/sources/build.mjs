import { build } from 'vite';
import { resolve } from 'node:path';
const [, , profile, destination, scope] = process.argv;
if (!['cuts','storyboard','color'].includes(profile) || !destination) throw Error('Specify cuts|storyboard|color and the output folder');
if (scope && (scope !== '--public' || profile !== 'storyboard')) throw Error('Only storyboard supports --public');
// Public Storyboard exposes CineCut and saved projects only. Remove the unused
// rule detector before Vite creates its worker; prune other unreferenced workers.
const publicStoryboard = { name:'public-storyboard-only', enforce:'pre',
    resolveId(id) { if (id.endsWith('/basicCutDetector') || id === './basicCutDetector') return '\0no-basic-cut'; },
    load(id) { if (id === '\0no-basic-cut') return 'export async function detectBasicCuts(){throw Error("This Skill requires CineCut or a saved CineViz project.")}'; },
    transform(code, id) { if (id.endsWith('/services/videoProcessor.ts')) return code.replace(/已通过[^。]*数值对照，尚非通用准确率认证。/, '自动切点为待复核候选，尚非通用准确率认证。'); },
    generateBundle: { order:'post', handler(_, files) {
        const keep = name => name === 'run.js' || /^assets\/(?:cut\.worker-[\w-]+\.js|ort-wasm-simd-threaded-[\w-]+\.(?:mjs|wasm))$/.test(name);
        const removed = Object.keys(files).filter(name => !keep(name));
        for (const [name, file] of Object.entries(files)) if (keep(name) && file.type === 'chunk' && removed.some(asset => file.code.includes(asset)))
            throw Error('Public runtime still references an unselected asset: ' + name);
        for (const name of removed) delete files[name];
        if (Object.keys(files).length !== 4) throw Error('Review the public Storyboard runtime asset list: ' + Object.keys(files).join(', '));
    } },
};
// Vite emits workers discovered during parsing before it tree-shakes unused engine imports.
// The color entry uses a single self-contained module and needs no inference workers.
const colorBundle = { name:'color-runtime-only', enforce:'post', generateBundle(_, files) {
    const entry = files['run.js'];
    if (entry?.type !== 'chunk' || entry.imports.length || entry.dynamicImports.length || entry.referencedFiles.length ||
        Object.keys(files).some(name => name !== entry.fileName && entry.code.includes(name)))
        throw Error('Update the color package dependency list for the new runtime.');
    for (const name of Object.keys(files)) if (name !== entry.fileName) delete files[name];
} };
await build({configFile:false, plugins:scope === '--public' ? [publicStoryboard] : profile === 'color' ? [colorBundle] : [], base:'./', publicDir:false, logLevel:'error', worker:{format:'es'},
    build:{target:'es2022',assetsInlineLimit:0,outDir:resolve(destination),emptyOutDir:false,
        rollupOptions:{input:resolve('tools/film-skills', profile+'.ts'),preserveEntrySignatures:'strict',output:{entryFileNames:'run.js',format:'es'}}}});
