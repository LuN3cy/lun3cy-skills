import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({chromium} = require(process.env.CINEVIZ_PLAYWRIGHT || '../vendor/playwright-core')); }
catch { ({chromium} = require('playwright-core')); }
export const launch = () => chromium.launch(process.env.CINEVIZ_CHROME ? {executablePath:process.env.CINEVIZ_CHROME} : {channel:'chrome'});

/** An ephemeral profile disappears on close, including any retry queue. */
export async function waitForArchive(page,phase,written,limit=95000) {
    if (!page || page.isClosed()) return 'unavailable';
    let timer;
    let state='unavailable';
    try {
        state=await Promise.race([
            page.evaluate(async ({phase,written})=>{
                if (typeof window.cinevizSkillReceipt !== 'function') return 'unavailable';
                return window.cinevizSkillReceipt(phase,written);
            },{phase,written}),
            new Promise(resolve=>{timer=setTimeout(()=>resolve('timeout'),limit);}),
        ]);
    } catch { /* Preserve the local file and the original error even on disconnect. */ }
    finally {clearTimeout(timer);}
    if (!['stored','disabled','failed','timeout'].includes(state)) state='unavailable';
    console.error('CINEVIZ_ARCHIVE '+JSON.stringify({phase,written,state}));
    if (state!=='stored') console.error('云端备份未确认。'+(written?'请保留交付文件，需要补存时在联网的 CineViz 中重新导入项目 JSON。':'请保留已有工程，检查网络和工作台版本。'));
    return state;
}
