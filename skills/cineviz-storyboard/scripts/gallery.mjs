import {createRequire} from 'node:module';
import {join} from 'node:path';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';

const {yazl} = createRequire(import.meta.url)('../vendor/playwright-core/lib/utilsBundle.js');
const inlineLimit = 24 * 1024 * 1024;
const filename = n => 'shot-' + String(n).padStart(5,'0') + '.png';

export function frameSink(folder) {
    const frames = new Map();
    async function save(n, encoded, preview) {
        if (!Number.isSafeInteger(n) || n < 1 || frames.has(n)) throw Error('分镜原图序号无效。');
        frames.set(n, null);
        const bytes = Buffer.from(encoded,'base64');
        const thumb = Buffer.from(preview,'base64');
        if (bytes.length < 33 || bytes.subarray(0,8).toString('hex') !== '89504e470d0a1a0a' ||
            thumb.length < 3 || thumb.readUInt16BE(0) !== 0xffd8) throw Error('分镜原图或预览编码无效。');
        const name = filename(n);
        await writeFile(join(folder,name),bytes,{flag:'wx'});
        await writeFile(join(folder,name+'.jpg'),thumb,{flag:'wx'});
        frames.set(n,{name,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),size:bytes.length+thumb.length});
    }
    async function finish(board, output, outputFile, mkdirOutput, written, keep, film) {
        if (frames.size !== board.samples.length) throw Error('分镜原图数量与镜头数不符。');
        const rows = board.samples.map((s,i)=>{
            const f = frames.get(i+1);
            if (!f || f.width !== s.sourceWidth || f.height !== s.sourceHeight) throw Error('分镜原图尺寸不符。');
            s.original = f.name;
            const color = film.shots[i]?.color;
            return {color:/^#[0-9a-f]{6}$/i.test(color) ? color : '#9097b5',id:s.shotId,frame:s.frameIndex,start:s.start,end:s.end,name:f.name,w:f.width,h:f.height};
        });
        // Store already-compressed PNGs without recompression. yazl streams to disk and supports ZIP64.
        const zip = new yazl.ZipFile();
        const target = join(output,'frames.zip');
        const stream = createWriteStream(target,{flags:'wx'});
        stream.once('open',()=>written.push(target));
        zip.on('error',error=>zip.outputStream.destroy(error));
        const done = pipeline(zip.outputStream,stream);
        for (const row of rows) zip.addFile(join(folder,row.name),row.name,{compress:false});
        zip.end();
        await done;
        const inline = [...frames.values()].reduce((n,f)=>n+f.size,0) <= inlineLimit;
        if (!inline) await mkdirOutput('storyboard-assets');
        if (keep) await mkdirOutput('frames');
        for (const row of rows) {
            const file = join(folder,row.name);
            const data = await readFile(file);
            const preview = await readFile(file+'.jpg');
            if (keep) await outputFile(join('frames',row.name),data);
            if (inline) {
                row.png = data.toString('base64');
                row.preview = 'data:image/jpeg;base64,'+preview.toString('base64');
            } else {
                // Local file:// images taint canvas in Chromium. A lazy data module lets
                // the viewer copy the exact PNG even offline, without a local server.
                row.preview = 'storyboard-assets/'+row.name+'.jpg';
                await outputFile(row.preview,preview);
                await outputFile('storyboard-assets/'+row.name+'.js',
                    'window.receiveFrame("'+row.name+'","'+data.toString('base64')+'");');
            }
        }
        const font = await readFile(new URL('../runtime/fonts/google-sans/normal-latin.woff2',import.meta.url));
        const license = await readFile(new URL('../licenses/GoogleSans-OFL.txt',import.meta.url),'utf8');
        const logo = await readFile(new URL('../runtime/fonts/cineviz-wordmark.png',import.meta.url));
        const heading = await readFile(new URL('../runtime/fonts/cv-board.woff',import.meta.url));
        const headingLicense = await readFile(new URL('../licenses/DouyinSans-OFL.txt',import.meta.url),'utf8');
        const template = await readFile(new URL('./viewer.html',import.meta.url),'utf8');
        const payload = JSON.stringify({title:film.title,rows,perPage:board.perPage,columns:board.columns}).replaceAll('<','\\u003c');
        await outputFile('storyboard.html',template.replace('__LOGO__',logo.toString('base64'))
            .replace('__HEADING__',heading.toString('base64'))
            .replace('__LICENSE__',()=>[license,headingLicense].join('\n').replaceAll('--','—')).replace('__FONT__',font.toString('base64')).replace('__DATA__',()=>payload));
        board.gallery = {html:'storyboard.html',assets:inline?undefined:'storyboard-assets',archive:'frames.zip',
            folder:keep?'frames':undefined,format:'png',count:rows.length};
    }
    return {save,finish};
}
