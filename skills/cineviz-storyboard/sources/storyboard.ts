import { analyzeFilm, createAgentPlan, parseProject, reattachFilm, type FilmResult } from '../../redesign-fusion/engine';
import { decodeMp4RGB } from '../../services/mp4Frames';

export type StoryboardFormat = 'png' | 'jpeg' | 'pdf' | 'html' | 'all';
export interface StoryboardOptions { format?: StoryboardFormat; perPage?: number; pageRatio?: string }
export interface StoryboardSample {
    shotId: number; frameIndex: number; pts: number; rawPts: number;
    start: number; end: number; sourceWidth: number; sourceHeight: number;
}
export interface StoryboardPage { page: number; png?: string; jpeg?: string }
export interface StoryboardSink { (page: StoryboardPage): Promise<void> }
export const layout = { width: 660, padding: 28, columns: 3, rows: 5, gap: 12, header: 28, cardHeight: 148, footer: 28, photoHeight: 104, scale: 2 } as const;
export const pageHeight = layout.header + layout.rows * layout.cardHeight + layout.footer;
export interface StoryboardLayout {
    width: number; height: number; padding: number; columns: number; rows: number; gap: number;
    header: number; footer: number; cardWidth: number; cardHeight: number; photoHeight: number; scale: number;
}
const fontAsset = 'fonts/google-sans/normal-latin.woff2';
let fontLoading: Promise<void> | undefined;

export function storyboardOptions(options: StoryboardOptions = {}) {
    const format = options.format ?? 'png', perPage = options.perPage ?? 15, inputRatio = options.pageRatio ?? 'auto';
    if (!['png', 'jpeg', 'pdf', 'html', 'all'].includes(format)) throw new Error('请选择 png、jpeg、pdf、html 或 all。');
    if (!Number.isInteger(perPage) || perPage < 1 || perPage > 60) throw new Error('每页镜头数必须为 1–60 的整数。');
    if (typeof inputRatio !== 'string') throw new Error('页面比例须为 auto 或 W:H。');
    const text = inputRatio.trim();
    if (text === 'auto') return { format, perPage, pageRatio: text, ratio: layout.width / pageHeight };
    const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(text);
    const width = Number(match?.[1]), height = Number(match?.[2]), ratio = width / height;
    if (!match || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || ratio < .25 || ratio > 4) {
        throw new Error('页面比例须为正数 W:H，范围为 1:4 至 4:1。');
    }
    return { format, perPage, pageRatio: `${width}:${height}`, ratio };
}

/** Keep the established default; custom grids grow rather than squeeze the labels. */
export function storyboardLayout(options: StoryboardOptions = {}, sourceRatio = 16 / 9, minCardWidth = (660 - 56 - 24) / 3): StoryboardLayout {
    const cfg = storyboardOptions(options);
    if (!(sourceRatio > 0) || !Number.isFinite(sourceRatio) || !(minCardWidth > 0) || !Number.isFinite(minCardWidth)) throw new Error('无效分镜画幅。');
    if (cfg.perPage === 15 && cfg.pageRatio === 'auto' && minCardWidth <= (660 - 56 - 24) / 3) {
        return { ...layout, height: pageHeight, cardWidth: (layout.width - layout.padding * 2 - layout.gap * 2) / 3 };
    }
    const { padding, gap, header, footer, scale } = layout;
    let best: StoryboardLayout | undefined, bestScore = Infinity;
    for (let columns = 1; columns <= cfg.perPage; columns++) {
        const rows = Math.ceil(cfg.perPage / columns);
        const width = Math.ceil(Math.max(660, padding * 2 + columns * minCardWidth + (columns - 1) * gap,
            (header + footer + rows * (layout.photoHeight + 44)) * cfg.ratio));
        const height = Math.round(width / cfg.ratio);
        const cardWidth = (width - padding * 2 - (columns - 1) * gap) / columns;
        const cardHeight = (height - header - footer) / rows;
        const photoHeight = Math.min(cardHeight - 44, cardWidth / sourceRatio);
        const unused = columns * rows - cfg.perPage;
        const score = width * height * (1 + .1 * unused / cfg.perPage + .04 * Math.abs(Math.log(cardWidth / photoHeight / sourceRatio)));
        if (photoHeight >= 1 && score < bestScore) {
            best = { width, height, padding, columns, rows, gap, header, footer, cardWidth, cardHeight, photoHeight, scale };
            bestScore = score;
        }
    }
    if (!best) throw new Error('无法建立可读分镜网格。');
    return best;
}

/** An explicit local face and awaited font load keep canvas exports deterministic. */
async function loadStoryboardFont() {
    if (!fontLoading) fontLoading = (async () => {
        if (!document.querySelector('[data-cineviz-storyboard-font]')) {
            const style = document.createElement('style'); style.dataset.cinevizStoryboardFont = '';
            style.textContent = `@font-face{font-family:"Google Sans";font-style:normal;font-weight:400 700;font-display:block;src:url("${new URL(fontAsset, window.location.href).href}") format("woff2")}`;
            document.head.append(style);
        }
        const loaded = await Promise.all([document.fonts.load('400 9px "Google Sans"', '#0123456789: .–'), document.fonts.load('600 10px "Google Sans"', '#0123456789')]);
        if (loaded.some(faces => !faces.length || faces.some(face => face.status !== 'loaded'))) throw new Error('Google Sans 未完成加载。');
    })().catch(error => { fontLoading = undefined; throw new Error(`本地 Google Sans 字体缺失或无法读取，请重新解压完整 Skill 包。${error.message}`); });
    await fontLoading;
}

/** One rounding operation, before splitting fields, prevents a displayed 00:60. */
export function storyboardClock(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new Error('无效时码。');
    const ms = Math.round(seconds * 1000);
    const hours = Math.floor(ms / 3600000), minutes = Math.floor(ms / 60000) % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}

/** Map to the exact frames returned by the existing CineCut model, never a seek. */
export function storyboardTargets(result: Pick<FilmResult, 'shots' | 'detection'>) {
    if (!result.shots.length) throw new Error('切点模型没有返回镜头。');
    const targets = result.shots.map((shot, i) => {
        const cut = i === 0 ? { frame: 0, time: 0 } : result.detection.cuts.find(value => Math.abs(value.time - shot.start) <= 1e-6);
        if (!cut || !Number.isInteger(cut.frame) || cut.frame < 0 || Math.abs(cut.time - shot.start) > 1e-6 || !(shot.end > shot.start)) {
            throw new Error(`镜头 ${shot.id} 缺少对应的首帧边界。`);
        }
        return { shot, frameIndex: cut.frame };
    });
    if (targets.some((value, i) => i > 0 && value.frameIndex <= targets[i - 1].frameIndex)) throw new Error('切点帧号顺序异常。');
    return targets;
}

function newPage(page: StoryboardLayout) {
    const { width, height, scale } = page;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale; canvas.height = height * scale;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('无法创建分镜页。');
    ctx.scale(scale, scale); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
    return { canvas, ctx };
}

function drawFrame(ctx: CanvasRenderingContext2D, frame: VideoFrame, index: number, shot: FilmResult['shots'][number], page: StoryboardLayout) {
    const { padding, columns, gap, header, cardWidth, cardHeight, photoHeight } = page;
    const x = padding + index % columns * (cardWidth + gap), y = header + Math.floor(index / columns) * cardHeight;
    ctx.fillStyle = '#151517'; ctx.fillRect(x, y, cardWidth, photoHeight);
    const scale = Math.min(cardWidth / frame.displayWidth, photoHeight / frame.displayHeight);
    const w = frame.displayWidth * scale, h = frame.displayHeight * scale;
    ctx.drawImage(frame, x + (cardWidth - w) / 2, y + (photoHeight - h) / 2, w, h);
    ctx.fillStyle = '#23252b'; ctx.font = '600 10px "Google Sans"';
    ctx.fillText(`#${String(shot.id).padStart(3, '0')}`, x, y + photoHeight + 16);
    ctx.fillStyle = '#535762'; ctx.font = '400 9px "Google Sans"';
    ctx.fillText(`${storyboardClock(shot.start)} – ${storyboardClock(shot.end)}`, x, y + photoHeight + 31);
}

async function encoded(canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg') {
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('分镜页编码失败。')), type, .94));
    // Each image is sent separately, never as a full-film array.
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
    return btoa(binary);
}

// Snapshot the verified presentation frame before the decoder closes it.
// The contact sheet and the small index preview never feed the original PNG.
async function saveOriginal(frame: VideoFrame, ordinal: number) {
    const send = (window as unknown as {writeStoryboardFrame: (i:number, png:string, thumb:string) => Promise<void>}).writeStoryboardFrame;
    const canvas = document.createElement('canvas');
    canvas.width = frame.displayWidth;
    canvas.height = frame.displayHeight;
    const ctx = canvas.getContext('2d', {alpha:false});
    if (!ctx) throw new Error('无法创建原尺寸画布。');
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const preview = document.createElement('canvas');
    const scale = Math.min(1, 540 / Math.max(canvas.width,canvas.height));
    preview.width = Math.max(1,Math.round(canvas.width * scale));
    preview.height = Math.max(1,Math.round(canvas.height * scale));
    const small = preview.getContext('2d',{alpha:false});
    if (!small) throw new Error('无法生成分镜预览。');
    small.imageSmoothingQuality = 'high';
    small.drawImage(canvas, 0, 0, preview.width, preview.height);
    const thumb = preview.toDataURL('image/jpeg', .82).split(',')[1];
    const png = await encoded(canvas, 'image/png');
    canvas.width = preview.width = 0;
    await send(ordinal, png, thumb);
}

export async function renderStoryboard(file: File, json: FilmResult, format: StoryboardFormat, sink: StoryboardSink, options: StoryboardOptions = {}) {
    const cfg = storyboardOptions({ ...options, format }), { perPage } = cfg;
    const targets = storyboardTargets(json), totalPages = Math.ceil(targets.length / perPage);
    await loadStoryboardFont();
    const measure = document.createElement('canvas').getContext('2d');
    if (!measure) throw new Error('无法测量分镜文字。');
    measure.font = '400 9px "Google Sans"';
    let minCardWidth = (660 - 56 - 24) / 3;
    for (const { shot } of targets) minCardWidth = Math.max(minCardWidth, measure.measureText(`${storyboardClock(shot.start)} – ${storyboardClock(shot.end)}`).width + 4);
    const page = storyboardLayout(cfg, json.source.width && json.source.height ? json.source.width / json.source.height : 16 / 9, minCardWidth);
    let next = 0, frameIndex = 0, sheet = newPage(page);
    const samples: StoryboardSample[] = [], pending: Promise<void>[] = [];
    const finishPage = (page: number, canvas: HTMLCanvasElement) => {
        // Begin encoding immediately; backpressure is awaited by the decoder's frame queue.
        const task = (async () => {
            const payload: StoryboardPage = { page };
            if (format !== 'jpeg') payload.png = await encoded(canvas, 'image/png');
            if (format === 'jpeg' || format === 'all') payload.jpeg = await encoded(canvas, 'image/jpeg');
            await sink(payload);
        })();
        // Avoid an unhandled rejection before decoder backpressure consumes this task.
        task.catch(() => {});
        pending.push(task);
    };
    try { await decodeMp4RGB(file, async () => { while (pending.length) await pending.shift(); }, undefined, undefined, {
        frameSize: () => 1,
        onPresentationFrame(frame, pts) {
            const target = targets[next];
            if (target && frameIndex === target.frameIndex) {
                const { shot } = target;
                if (Math.abs(pts - shot.start) > 1e-6 || pts >= shot.end || !frame.displayWidth || !frame.displayHeight) throw new Error(`镜头 ${shot.id} 的解码首帧与切点不一致。`);
                const original = saveOriginal(frame, next + 1);
                original.catch(() => {});
                pending.push(original);
                if (format !== 'html') drawFrame(sheet.ctx, frame, next % perPage, shot, page);
                samples.push({ shotId: shot.id, frameIndex, pts, rawPts: frame.timestamp / 1e6, start: shot.start, end: shot.end, sourceWidth: frame.displayWidth, sourceHeight: frame.displayHeight });
                next++;
                if (format !== 'html' && (next % perPage === 0 || next === targets.length)) {
                    finishPage(Math.ceil(next / perPage), sheet.canvas);
                    if (next < targets.length) sheet = newPage(page);
                }
            }
            frameIndex++;
        },
    }); } finally { await Promise.allSettled(pending); }
    while (pending.length) await pending.shift();
    if (next !== targets.length) throw new Error(`分镜首帧提取不完整：${next}/${targets.length}。`);
    return { schema: 'cineviz.storyboard.v1', sampling: 'first-decoded-frame', timebase: 'normalized-decoded-pts', format, perPage, pageRatio: cfg.pageRatio, columns: page.columns, rows: page.rows,
        pageWidth: page.width * page.scale, pageHeight: page.height * page.scale, layout: page,
        font: { family: 'Google Sans', source: 'bundled', path: fontAsset, weights: [400, 600], loaded: true },
        pages: totalPages, source: json.source, detection: { implementationId: json.detection.implementationId, review: json.detection.review }, samples };
}

export async function run(file: File, options: StoryboardOptions = {}, projectFile?: File) {
    const cfg = storyboardOptions(options);
    const sink = (window as unknown as { writeStoryboardPage?: StoryboardSink }).writeStoryboardPage;
    if (!sink) throw new Error('请从包内 scripts/run.mjs 启动分镜导出。');
    await loadStoryboardFont();
    let json: FilmResult;
    if (projectFile) {
        // Reuse CineViz's own schema and source-identity checks, never infer a match
        // from the file name or silently rerun detection over saved boundaries.
        json = await parseProject(projectFile);
        const url = await reattachFilm(json, file);
        URL.revokeObjectURL(url);
    } else {
        const plan = createAgentPlan({ title: file.name.replace(/\.[^.]+$/, ''), question: '', metrics: ['shots'], papers: [] });
        json = await analyzeFilm(file, { plan, includeAudio: false });
    }
    const storyboard = await renderStoryboard(file, json, cfg.format, sink, cfg);
    return { json, storyboard };
}
