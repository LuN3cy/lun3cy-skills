#!/usr/bin/env node
import {cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {validateContent} from '../assets/starter/content-model.mjs';

const values = new Map();
for (let i=2;i<process.argv.length;i++) {
  const key=process.argv[i];
  if (key==='--help') { console.log('node create-site.mjs --output <new-or-empty-directory> [--content <content.json>]\nCopies the complete standalone site without changing the skill. Custom JSON must use assets already present in the starter; add your own media and revalidate after creation.'); process.exit(0); }
  if (!['--output','--content'].includes(key) || !process.argv[i+1] || values.has(key)) throw new Error('Use --output <directory> and optional --content <json-file>.');
  values.set(key,process.argv[++i]);
}
if (!values.has('--output')) throw new Error('--output is required. No files were written.');
const destination=resolve(values.get('--output'));
const empty=async()=>{try { if ((await readdir(destination)).length) throw new Error('Output directory is not empty; refusing to overwrite it.'); } catch(error) {if(error.code!=='ENOENT')throw error;}};
await empty();
const custom=values.has('--content')?validateContent(JSON.parse(await readFile(resolve(values.get('--content')),'utf8'))):null;
const source=fileURLToPath(new URL('../assets/starter/',import.meta.url));
const stagingRoot=await mkdtemp(join(tmpdir(),'portfolio-create-'));
const staging=join(stagingRoot,'site');
try {
  await cp(source,staging,{recursive:true,errorOnExist:true,force:false});
  if(custom) await writeFile(join(staging,'content.json'),JSON.stringify(custom,null,2)+'\n');
  const identity=custom||validateContent(JSON.parse(await readFile(join(staging,'content.json'),'utf8')));
  const text=value=>typeof value==='string'?value:value?.[identity.defaultLanguage]||value?.zh||value?.en||'';
  const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  let html=await readFile(join(staging,'index.html'),'utf8');
  html=html.replace(/<title>[\s\S]*?<\/title>/,()=>`<title>${escape(identity.name)}</title>`)
    .replace(/(<html\b[^>]*\blang=")[^"]*/,(_,prefix)=>prefix+(identity.defaultLanguage==='zh'?'zh-CN':'en'))
    .replace(/(<meta\s+name="description"\s+content=")[^"]*/,(_,prefix)=>prefix+escape(text(identity.about||identity.motto)));
  const wordmark=identity.wordmarkCase==='preserve'?identity.name:identity.name.toUpperCase();
  for(const id of ['header-name','footer-name']) html=html.replace(new RegExp(`(<a\\b[^>]*\\bid="${id}"[^>]*>)[\\s\\S]*?(<\\/a>)`),(_,start,end)=>start+escape(wordmark)+end);
  const action=identity.headerAction||{label:identity.defaultLanguage==='zh'?'联系':'Contact',url:'#contact'};
  html=html.replace(/(<a\b[^>]*\bid="header-contact"[^>]*>)[\s\S]*?(<\/a>)/,(_,start,end)=>start.replace(/href="[^"]*"/,()=>`href="${escape(action.url)}"`)+escape(text(action.label))+end);
  await writeFile(join(staging,'index.html'),html);
  const report=execFileSync(process.execPath,[join(staging,'validate-content.mjs'),join(staging,'content.json')],{encoding:'utf8'}).trim();
  await empty();
  await mkdir(destination,{recursive:true});
  for (const entry of await readdir(staging)) await cp(join(staging,entry),join(destination,entry),{recursive:true,errorOnExist:true,force:false});
  console.log(JSON.stringify({created:destination,validation:JSON.parse(report),preview:'Serve this folder over HTTP; open index.html. Edit content.json and customize.css.'},null,2));
} finally {await rm(stagingRoot,{recursive:true,force:true});}
