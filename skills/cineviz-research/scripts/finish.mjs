import {launch,waitForArchive} from './browser.mjs';
import { mkdtemp, mkdir, readFile, writeFile, access, copyFile, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const [input, planFile, app, destination, media] = process.argv.slice(2);
if (!destination) throw Error('node scripts/finish.mjs PROJECT.json PLAN.json CINEVIZ_URL OUTPUT.zip');
const target = resolve(destination);
try { await access(target); throw Error('Choose a new output filename.'); } catch (e) { if(e.code !== 'ENOENT') throw e; }
const readJson = async name => JSON.parse(await readFile(name, 'utf8'));
const film = await readJson(input), plan = await readJson(planFile);
const catalog = await readJson(new URL('../assets/views.json', import.meta.url));
const catalogEntries = Object.entries(catalog);
if (film.schema !== 'cineviz.film.v1' || plan.schema !== 'cineviz.agent-plan.v1' || !Array.isArray(plan.metrics))
    throw Error('项目或方案格式不匹配。');
const requestedViews = Array.isArray(plan.viewIds) ? [...plan.viewIds] : [];
if (requestedViews.some(id => !catalog[id] || !plan.metrics.includes(catalog[id].metric)))
    throw Error('项目或方案格式不匹配。');
const effectiveMetrics = [...new Set(plan.metrics)];
const effectiveViewIds = [...new Set(requestedViews)];
// Expand any analyzed metric in plan.metrics that did not specify explicit viewIds to all of its views.
const coveredMetrics = new Set(effectiveViewIds.map(id => catalog[id].metric));
for (const metric of effectiveMetrics) {
    if (coveredMetrics.has(metric)) continue;
    for (const [id, view] of catalogEntries) {
        if (view.metric !== metric) continue;
        if (view.kind === 'frames' && !media) continue;
        if (!effectiveViewIds.includes(id)) effectiveViewIds.push(id);
    }
}
// Preserve any visible chart nodes the user already analyzed on the canvas so nothing is silently dropped.
const existingDraft = film.workbench?.draft;
const existingCanvasNodes = [
    ...(existingDraft?.visualCanvas?.nodes ?? []),
    ...(existingDraft?.semanticCanvas?.nodes ?? []),
].filter(n => !n.hidden);
for (const node of existingCanvasNodes) {
    const match = catalogEntries.find(([, v]) =>
        v.kind === node.kind && (v.trackId === node.trackId || (node.trackId === 'shot-length' && v.trackId === 'shots'))
    );
    if (!match) continue;
    const [id, view] = match;
    if (view.kind === 'frames' && !media) continue;
    if (!effectiveMetrics.includes(view.metric)) effectiveMetrics.push(view.metric);
    if (!effectiveViewIds.includes(id)) effectiveViewIds.push(id);
}
const effectivePlan = { ...plan, metrics: effectiveMetrics, viewIds: effectiveViewIds };
const work = await mkdtemp(join(tmpdir(),'cineviz-delivery-'));
await mkdir(join(work,'figures'));
const projectPath = join(work,'项目.json');
film.plan = {...film.plan,...effectivePlan,title:film.title, reportScope:"plan"};
const status=[];
// Keep settings for the requested nodes in the delivery copy when an existing canvas draft is present.
const draft=film.workbench?.draft;
const oldNodes=[...(draft?.visualCanvas?.nodes ?? []),...(draft?.semanticCanvas?.nodes ?? [])];
const canvas=draft?.visualCanvas ?? draft?.semanticCanvas;
if(canvas){
    draft.visualCanvas=canvas;
    delete draft.semanticCanvas;
    canvas.nodes=oldNodes.filter(n=>effectivePlan.viewIds.some(id=>n.trackId===catalog[id].trackId && n.kind===catalog[id].kind));
}
for (const id of effectivePlan.viewIds) {
    const view = catalog[id];
    if (!canvas) continue;
    const existing = canvas.nodes.find(n => n.trackId === view.trackId && n.kind === view.kind);
    if (existing) {
        existing.hidden = false;
        continue;
    }
    const lastY = canvas.nodes.reduce((bottom, n) => Math.max(bottom, n.y), -600);
    canvas.nodes.push({ id: 'agent-' + crypto.randomUUID(), trackId: view.trackId, kind: view.kind,
        x: 360, y: Math.min(lastY + 680, 48000), width: 520, hidden: false });
}
await writeFile(projectPath, JSON.stringify(film,null,2));
await writeFile(join(work,'方案.json'), JSON.stringify(effectivePlan,null,2));
const browser = await launch();
let page, written=false;
try {
    page = await browser.newPage({viewport:{width:1600,height:1000}, reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);
    await page.goto(app, { waitUntil: 'domcontentloaded' });
    await page.locator('main').first().waitFor({ timeout: 30000 });
    await page.getByLabel('选择项目文件',{exact:true}).setInputFiles(projectPath);
    await page.getByLabel('文件导入与导出',{exact:true}).waitFor({ timeout: 30000 });
    if (media) {
        await page.getByLabel('选择关联影片文件',{exact:true}).setInputFiles(resolve(media));
        await page.waitForFunction(()=>[...document.querySelectorAll('video')].some(v=>v.currentSrc.startsWith('blob:') && v.readyState>=1),undefined,{timeout:90000});
    }
    const root = page.locator('.cv-chart-view:not([inert])').first();
    if (!await root.isVisible()) {
        await page.locator('.cv-desk-layer-switch').getByRole('button',{name:'画布',exact:true}).click();
    }
    await root.locator('.tc-viewport').waitFor();
    for (const id of effectivePlan.viewIds) {
        const view=catalog[id];
        const info={id,name:view.view,files:[]};
        status.push(info);
        const card=root.locator('[data-source-track="'+view.trackId+'"][data-chart-kind="'+view.kind+'"]').first();
        if(!await card.count()){info.missing='工作台中暂无对应节点，请核对轨道数据。';continue;}
        if(view.kind==='frames'&&!media){info.missing='需要关联原片';continue;}
        await card.locator('.tc-node-head button[title="将此图表放大到当前窗口"]').evaluate(el=>el.click());
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const empty=card.locator('.tc-chart-empty').first();
        if(await empty.count()){info.missing=await empty.innerText();continue;}
        for (const format of ['JSON','PNG']) {
            await card.locator('.tc-export-trigger').evaluate(el=>el.click());
            const panel=page.locator('.tc-export-panel:popover-open');
            await panel.locator('.tc-export-formats').waitFor();
            const option=panel.getByRole('button',{name:format,exact:true});
            if(!await option.count()){
                info.missing='当前节点不支持 '+format;
                await panel.getByLabel('关闭导出面板').click();
                continue;
            }
            await option.evaluate(el=>el.click());
            const save=panel.getByRole('button',{name:'下载 '+format,exact:true});
            await panel.locator('.tc-export-foot button:not(:disabled)').waitFor({timeout:120000});
            if(!await save.count()){
                info.missing=(await panel.locator('[role=status]').textContent()) || '无法生成 '+format;
                await panel.getByLabel('关闭导出面板').evaluate(e=>e.click());continue;
            }
            const [download]=await Promise.all([page.waitForEvent('download',{timeout:120000}),save.evaluate(el=>el.click())]);
            const name=id+'.'+format.toLowerCase();
            await download.saveAs(join(work,'figures',name));
            if(format==='JSON'){
                const data=await readJson(join(work,'figures',name));
                if(Array.isArray(data.items) && !data.items.length && !data.trace){
                    info.missing='轨道中暂无标注或测量记录。';
                    await rm(join(work,'figures',name));
                    break;
                }
            }
            info.files.push(name);
        }
    }
    await writeFile(join(work,'节点状态.json'),JSON.stringify(status,null,2));
    await page.getByLabel('文件导入与导出',{exact:true}).click();
    const reportReady=page.waitForEvent('download',{timeout:120000});
    await page.locator('button[data-usage="report_html"]').click();
    const report=join(work,'拉片报告.html');
    await (await reportReady).saveAs(report);
    const html=await readFile(report,'utf8');
    const printPage=await browser.newPage();
    await printPage.setContent(html,{waitUntil:'load'});
    await printPage.evaluate(()=>document.fonts.ready);
    await printPage.pdf({path:join(work,'拉片报告.pdf'),preferCSSPageSize:true,printBackground:true});
    const packed=join(work,'delivery.zip');
    execFileSync('python3',['-m','zipfile','-c',packed,'项目.json','方案.json','节点状态.json','figures','拉片报告.html','拉片报告.pdf'],{cwd:work});
    await copyFile(packed,target,(await import('node:fs')).constants.COPYFILE_EXCL);
    console.log(target);
    written=true;
} finally {
    try { await waitForArchive(page,'finish',written); }
    finally { await browser.close(); await rm(work,{recursive:true,force:true}); }
}
