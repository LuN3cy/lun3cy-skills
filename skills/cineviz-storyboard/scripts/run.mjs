import { frameSink } from './gallery.mjs';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { open, lstat, stat, writeFile, readFile, mkdir, mkdtemp, rm, rmdir, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { extname, resolve, sep, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../runtime/', import.meta.url));
const require = createRequire(import.meta.url);
const profile = require('../profile.json').profile;
if (!['cuts', 'color', 'storyboard'].includes(profile)) throw Error('不支持的 Skill 配置。');
const isColor = profile === 'color', isStoryboard = profile === 'storyboard';
const { positionals, values } = parseArgs({ allowPositionals: true, options: { help: {type:'boolean'}, ...(isColor ? {
    project: {type:'string'}, svg: {type:'string'}, interval: {type:'string',default:'5'}, mode: {type:'string',default:'flat'},
    amplitude: {type:'string',default:'1'}, pulse: {type:'string',default:'0'}
} : isStoryboard ? {'keep-frames':{type:'boolean'},project:{type:'string'},format:{type:'string',default:'png'},'per-page':{type:'string',default:'15'},'page-ratio':{type:'string',default:'auto'}} : {}) } });
if (values.help || positionals.length !== 2) {
    console.error('node scripts/run.mjs INPUT_VIDEO ' + (isStoryboard ? 'NEW_OUTPUT_DIRECTORY [--project CINEVIZ_JSON] [--format png|jpeg|pdf|html|all] [--keep-frames] [--per-page 1..60] [--page-ratio auto|W:H]' : 'OUTPUT_JSON') + (isColor ? ' [--project CINEVIZ_JSON] [--svg OUTPUT_SVG] [--mode flat|duration] [--amplitude 0..1] [--pulse 0..1] [--interval SECONDS]' : ''));
    process.exit(values.help ? 0 : 2);
}
const [film, output] = positionals.map(value => resolve(value));
const svgOutput = values.svg && resolve(values.svg);
const options = isStoryboard ? {format:values.format, perPage:Number(values['per-page']), pageRatio:values['page-ratio'].trim()} : {interval:Number(values.interval), mode:values.mode, amplitude:Number(values.amplitude), pulse:Number(values.pulse)};
if (isStoryboard && !['png','jpeg','pdf','html','all'].includes(options.format)) throw Error('导出格式必须为 png、jpeg、pdf、html 或 all。');
if (isStoryboard) {
    if (!/^\d+$/.test(values['per-page']) || !Number.isSafeInteger(options.perPage) || options.perPage < 1 || options.perPage > 60) throw Error('每页镜头数必须为 1–60 的整数。');
    if (options.pageRatio !== 'auto') {
        const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(options.pageRatio);
        const width = Number(match?.[1]), height = Number(match?.[2]), ratio = width / height;
        if (!match || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || ratio < .25 || ratio > 4) throw Error('页面比例须为正数 W:H，范围为 1:4 至 4:1。');
        options.pageRatio = `${width}:${height}`;
    }
}
if (isColor && (!['flat','duration'].includes(options.mode) || !Number.isFinite(options.interval) || options.interval < .25 ||
    ![options.amplitude, options.pulse].every(value => Number.isFinite(value) && value >= 0 && value <= 1))) throw Error('检查间隔（至少 0.25 秒）、样式及幅度。');
if (!(await stat(film)).isFile() || svgOutput === output) throw Error('请指定影片文件和不同的输出路径。');
if (values.project && !(await stat(resolve(values.project))).isFile()) throw Error('请指定 CineViz 项目 JSON 文件。');
for (const file of [output, svgOutput].filter(Boolean)) {
    try { await lstat(file); throw Error('输出文件已存在：' + file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
}
const modelFiles = new Map();
if (isStoryboard && !values.project) {
    try {
        const base = process.env.CINECUT_MODEL_DIR ? resolve(process.env.CINECUT_MODEL_DIR) : join(root, 'models.local');
        const manifest = JSON.parse(await readFile(join(root, 'models.local', 'manifest.json'), 'utf8'));
        const expected = {
            backbone: '9e073a8c6011586b3eb97534f094f0a593bc32b268a6f5ef414f76be10e02fc5',
            temporal: 'e542b93b166a9ba6cfe9405affd63c4b87f74f8d78d2f1b377ba9ed50682c1a3',
        };
        for (const part of ['backbone', 'temporal']) {
            const asset = manifest[part];
            if (!asset || asset.url !== part + '.onnx' || asset.sha256 !== expected[part]) throw Error('模型清单与固定的 CineCut 版本不符。');
            const path = join(base, asset.url);
            if (createHash('sha256').update(await readFile(path)).digest('hex') !== expected[part]) throw Error('模型校验失败。');
            modelFiles.set('/models.local/' + asset.url, path);
        }
    } catch (error) { throw Error('CineCut 模型缺失或损坏。请设置 CINECUT_MODEL_DIR，指向自行合法取得的兼容权重目录；或用 --project 读取已有 CineViz 项目。' + error.message); }
}
const types = {'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.html':'text/html','.png':'image/png','.jpeg':'image/jpeg','.woff2':'font/woff2'};
const printablePages = new Map();
const server = createServer(async (req, res) => {
    try {
        const relative = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        if (modelFiles.has(relative)) {
            res.writeHead(200, {'Content-Type':'application/octet-stream'});
            createReadStream(modelFiles.get(relative)).on('error', () => res.destroy()).pipe(res);
            return;
        }
        if (printablePages.has(relative)) {
            res.writeHead(200, {'Content-Type':'image/png'});
            createReadStream(printablePages.get(relative)).on('error', () => res.destroy()).pipe(res);
            return;
        }
        const path = resolve(root, '.' + (relative === '/' ? '/index.html' : relative));
        if (!path.startsWith(resolve(root) + sep) || !(await stat(path)).isFile()) throw Error();
        res.writeHead(200, {'Content-Type':types[extname(path)] || 'application/octet-stream'});
        createReadStream(path).on('error', () => res.destroy()).pipe(res);
    } catch { res.writeHead(404).end(); }
});
let browser, staging;
let reserved = false, complete = false;
const written = [], directories = [];
async function mkdirOutput(name) {
    const dir = join(output,name);
    await mkdir(dir);
    directories.push(dir);
}
async function outputFile(name, data) {
    const path = join(output, name);
    const handle = await open(path,'wx');
    written.push(path);
    try { await handle.writeFile(data); } finally { await handle.close(); }
    return path;
}
try {
    if (isStoryboard) {
        await mkdir(output);
        reserved = true;
        staging = await mkdtemp(join(tmpdir(), 'cineviz-storyboard-'));
    }
    await new Promise((accept,reject) => server.once('error', reject).listen(0, '127.0.0.1', accept));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const { chromium } = require('../vendor/playwright-core');
    browser = await chromium.launch({headless:true, ...(process.env.CINEVIZ_CHROME ? {executablePath:process.env.CINEVIZ_CHROME} : {channel:'chrome'})});
    const context = await browser.newContext({serviceWorkers:'block'});
    await context.route('**/*', route => {
        const url = new URL(route.request().url());
        return url.origin === origin || ['blob:','data:'].includes(url.protocol) ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    const pages = new Map();
    const frames = frameSink(staging);
    if (isStoryboard) await page.exposeFunction('writeStoryboardFrame',frames.save);
    if (isStoryboard) await page.exposeFunction('writeStoryboardPage', async payload => {
        if (!Number.isSafeInteger(payload.page) || payload.page < 1 || pages.has(payload.page)) throw Error('分镜页编号重复或无效。');
        pages.set(payload.page, true);
        const base = `storyboard-${String(payload.page).padStart(3, '0')}`;
        const files = [];
        if (payload.png) {
            const png = Buffer.from(payload.png, 'base64');
            if (!png.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw Error('分镜 PNG 编码无效。');
            if (['png','all'].includes(options.format)) files.push(await outputFile(base + '.png', png));
            if (['pdf','all'].includes(options.format)) {
                const image = join(staging, base + '.png');
                await writeFile(image, png, {flag:'wx'});
                printablePages.set('/__storyboard/' + base + '.png', image);
            }
        }
        if (payload.jpeg) {
            const jpeg = Buffer.from(payload.jpeg, 'base64');
            if (jpeg[0] !== 255 || jpeg[1] !== 216) throw Error('分镜 JPEG 编码无效。');
            files.push(await outputFile(base + '.jpeg', jpeg));
        }
        pages.set(payload.page, files);
        console.error(`已导出分镜页 ${payload.page}`);
    });
    await page.goto(origin);
    await page.locator('#film').setInputFiles(film);
    if (values.project) await page.locator('#project').setInputFiles(resolve(values.project));
    const result = await page.evaluate(async cfg => {
        const runtime = await import('./run.js');
        return runtime.run(document.querySelector('#film').files[0], cfg, document.querySelector('#project').files[0]);
    }, options);
    if (isStoryboard) {
        const { storyboard } = result;
        if (options.format === 'html') {
            for (let i=1; i<=storyboard.pages; i++) pages.set(i,[]);
        }
        if (pages.size !== storyboard.pages || Array.from({length:storyboard.pages}, (_, i) => i + 1).some(number => !Array.isArray(pages.get(number)))) throw Error('分镜导出页不完整。');
        const exports = Array.from({length:storyboard.pages}, (_, i) => ({page:i + 1, files:pages.get(i + 1).map(path => path.slice(output.length + 1))}));
        if (['pdf','all'].includes(options.format)) {
            const print = await context.newPage();
            const width = storyboard.pageWidth / 2, height = storyboard.pageHeight / 2;
            const images = Array.from({length:storyboard.pages}, (_, i) => `${origin}/__storyboard/storyboard-${String(i + 1).padStart(3, '0')}.png`);
            await print.setContent(`<!doctype html><meta charset="utf-8"><style>@page{size:${width}px ${height}px;margin:0}html,body{margin:0}img{display:block;width:${width}px;height:${height}px;break-after:page}img:last-child{break-after:auto}</style>` + images.map(src => `<img src="${src}">`).join(''));
            await print.evaluate(async () => { await Promise.all([...document.images].map(image => image.decode())); });
            const pdf = await print.pdf({printBackground:true,preferCSSPageSize:true,margin:{top:0,right:0,bottom:0,left:0}});
            await outputFile('storyboard.pdf', pdf);
            await print.close();
        }
        await frames.finish(storyboard,output,outputFile,mkdirOutput,written,values['keep-frames'],result.json);
        await outputFile('film.cineviz.json', JSON.stringify(result.json));
        await outputFile('storyboard.json', JSON.stringify({...storyboard,exports,pdf:['pdf','all'].includes(options.format) ? 'storyboard.pdf' : undefined}, null, 2) + '\n');
        console.log(JSON.stringify({output, format:options.format, perPage:storyboard.perPage, pageRatio:storyboard.pageRatio, columns:storyboard.columns, rows:storyboard.rows, font:storyboard.font.family, cuts:result.json.detection.cuts.length, shots:result.json.shots.length, pages:storyboard.pages, samples:storyboard.samples.length,gallery:storyboard.gallery}));
    } else {
        await writeFile(output, JSON.stringify(result.json), {flag:'wx'});
        if (svgOutput) await writeFile(svgOutput, result.svg, {flag:'wx'});
        console.log(JSON.stringify({output, svg:svgOutput, cuts:result.json.detection?.cuts?.length, intervals:result.json.intervals?.length}));
    }
    complete = true;
} finally {
    if (browser) await browser.close(); server.close();
    if (staging) await rm(staging, {recursive:true,force:true});
    if (reserved && !complete) {
        for (const path of written) await unlink(path).catch(() => {});
        for (const dir of directories) await rmdir(dir).catch(() => {});
        await rmdir(output).catch(() => {});
    }
}
