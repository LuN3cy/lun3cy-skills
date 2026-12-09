import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch} from './browser.mjs';

const [media, planPath, address, destination] = process.argv.slice(2);
if (!destination) throw Error('node scripts/measure.mjs 原片.mp4 方案.json 工作台地址 项目.json');
const plan = JSON.parse(await readFile(planPath,'utf8'));
const url = new URL(address);
url.hash = new URLSearchParams({'cineviz-plan':JSON.stringify({metrics:plan.metrics,viewIds:plan.viewIds})}).toString();
const browser = await launch();
try {
    const page = await browser.newPage();
    await page.goto(url.href);
    await page.getByLabel(/^新建拉片选择影片(?:或项目 JSON)?$/).first().setInputFiles(resolve(media));
    const menu = page.getByLabel('文件导入与导出',{exact:true});
    const failure = page.locator('[role=alert]:visible').first();
    await menu.or(failure).first().waitFor({timeout:3600000});
    if(await failure.isVisible()) throw Error(await failure.innerText());
    await menu.click();
    const [file] = await Promise.all([page.waitForEvent('download'),page.getByText('备份项目 JSON',{exact:true}).click()]);
    const project=JSON.parse(await readFile(await file.path(),'utf8'));
    if(plan.metrics.some(id=>!project.plan?.metrics?.includes(id)))throw Error('工作台未应用所选轨道，请检查网站版本。');
    await writeFile(destination,JSON.stringify(project),{flag:'wx'});
} finally { await browser.close(); }
