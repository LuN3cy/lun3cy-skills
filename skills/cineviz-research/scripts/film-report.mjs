import { paperSummary, paperStyle } from './report-paper.mjs';
import { wireFingerprints, fingerprintStyle } from './report-fingerprint.mjs';
import { trackViews, wireReportViews, viewStyle } from './report-views.mjs';
import { renderReportCover, reportCoverStyle } from './report-cover.mjs';
import { laneStyle, wireReportLanes } from './report-lanes.mjs';
import { filmEvidence } from './report-evidence.mjs';
import { nativeFigure } from './report-charts.mjs';
import catalog from '../assets/views.json' with {type:'json'};
import kit from '../assets/report-kit.json' with {type:'json'};
import { style, animateWordmark } from './report-style.mjs';

const home = 'https://cineviz.top';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sec = n => Number.isFinite(n) ? n.toFixed(2) : '—';
const clock = n => Number.isFinite(n) ? Math.floor(Math.round(n*100)/6000)+':'+(Math.round(n*100)%6000/100).toFixed(2).padStart(5,'0') : '—';
const entries = Object.entries(catalog);
const recordSection = (id,title,body) => '<div class="report-record" id="'+esc(id)+'"><strong>'+esc(title)+'</strong>'+body+'</div>';
const titleOf = name => name.split(' · ').at(-1);
const section = (id, title, body, extra='') => '<section class="prose content-section '+extra+'"><h2 id="'+id+'">'+esc(title)+'</h2>'+body+'</section>';

function tracksFor(film, figures) {
    const groups = new Map();
    const ensure = (key, name, dimension) => {
        if (key==='rhythm' || key==='shots' || key==='shot-length') { key='shots'; name='分镜'; }
        if (['color-distribution','shot-color','lighting-level','visual-features'].includes(key)) { key='shot-color'; name='颜色'; }
        if (!groups.has(key)) groups.set(key,{key,name, dimension, nodes:[], index:groups.size+1});
        return groups.get(key);
    };
    const selected = (film.plan?.viewIds ?? []).map(id=>[id,catalog[id]]).filter(([,view])=>view);
    for (const metric of film.plan?.metrics ?? []) {
        const view = entries.find(([,v]) => v.metric===metric)?.[1] ?? catalog[metric];
        if (view) ensure(view.trackId,view.track,view.dimension);
    }
    for (const [id,view] of selected) ensure(view.trackId,view.track,view.dimension).nodes.push({id,name:view.view});
    for (const track of film.customTracks ?? []) {
        if (track.items?.length) ensure(track.trackId, track.label, '解释层').evidenceAnchor='evidence-'+track.trackId;
    }
    const layout = film.workbench?.draft?.trackLayout;
    for (const track of layout?.custom ?? []) {
        const known = entries.find(([,v]) => v.trackId === track.id)?.[1];
        ensure(track.id,track.label,known?.dimension ?? '自定义轨道');
    }
    for (const [id, track] of groups) track.name = layout?.configs?.[id]?.label || track.name;
    for (const f of figures) {
        if(f.trackId==='palette' || f.kind==='color-duration' || (f.trackId==='rhythm' && f.kind==='bars'))continue;
        const title = f.title || '图表';
        const lookup = catalog[f.id] ? [f.id,catalog[f.id]] : entries.find(([,v])=>v.trackId===f.trackId && v.kind===f.kind)
            ?? (!f.trackId ? entries.find(([,v])=>v.view===titleOf(title)) : undefined);
        const [id,view] = lookup ?? [];
        const source = view ?? entries.find(([,v])=>v.trackId===f.trackId)?.[1];
        const track = ensure(view?.trackId ?? f.trackId ?? title.split(' · ')[0],source?.track ?? f.data?.track?.label ?? title.split(' · ')[0],source?.dimension ?? '自定义轨道');
        if(track.dimension==='自定义轨道' && f.layer==='解释层')track.dimension=f.layer;
        const node = track.nodes.find(n=>n.id===id && !n.figure);
        if (node) node.figure = f;
        else track.nodes.push({id,name:view?.view ?? (f.kind==='table' ? (f.trackLabel??f.trackId)+'明细表' : ['lighting-level','visual-features','rhythm'].includes(f.trackId) ? (f.trackLabel??f.trackId)+' · '+titleOf(title) : titleOf(title)),figure:f});
    }
    for (const [id,t] of groups) {
        const key=id.replace(/^coding:/,'');
        if (film.audioTracks?.[key]?.length || film.semanticTracks?.[key]?.items?.length) t.evidenceAnchor='evidence-'+key;
        if (key==='action' && film.actions?.length) t.evidenceAnchor='evidence-action';
        if (key==='transition' && film.transitions?.length) t.evidenceAnchor='evidence-transition';
        if (key==='setting' && film.scenes?.length) t.evidenceAnchor='scenes';
        if (key==='person' && film.characters?.length) t.evidenceAnchor='people';
        if (['waveform','sound','audio'].includes(key) && film.audio?.points?.length) t.evidenceAnchor='audio-levels';
    }
    return [...groups.values()];
}

function planTree(film, tracks) {
    const byDimension = new Map();
    for (const track of tracks) {
        const list = byDimension.get(track.dimension) ?? [];
        list.push(track); byDimension.set(track.dimension,list);
    }
    const branch=(label,content)=>'<details open><summary>'+esc(label)+'</summary>'+content+'</details>';
    const list=items=>'<ul>'+items.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
    const tree=list([...byDimension].map(([dimension,group])=>branch(dimension,list(group.map(t=>t.nodes.length ? branch(t.name,list(t.nodes.map((n,i)=>'<a href="#'+esc(n.target ?? 'figure-'+t.index+'-'+i)+'">'+esc(n.name)+'</a>'))) : '<a href="#'+esc(t.evidenceAnchor ?? 'track-'+t.index)+'">'+esc(t.name)+'</a>')))));
    const printRows = [...byDimension].map(([dimension,group]) => '<tr><th scope="row">'+esc(dimension)+'</th><td>'+group.map(t=>
        '<span><b>'+esc(t.name)+'</b>'+(t.nodes.length ? ' › '+t.nodes.map(n=>esc(n.name)).join('、') : '')+'</span>').join(' ')+'</td></tr>').join('');
    return '<ul class="content-tree"><li>'+branch(film.title || '影片',tree)+'</li></ul><table class="content-print-plan" aria-label="分析方案"><tbody>'+printRows+'</tbody></table>';

}

function insight(key, film, data) {
    if (key==='shot-length' && film.shots.length) {
        if (data?.analysisRange && data.items?.length) {
            const durations=data.items.map(item=>item.end-item.start).sort((a,b)=>a-b);
            const n=durations.length, mid=Math.floor(n/2);
            const median=n%2 ? durations[mid] : (durations[mid-1]+durations[mid])/2;
            return '分析范围内共 '+n+' 镜，平均镜长 '+sec(durations.reduce((a,b)=>a+b,0)/n)+' 秒，中位镜长 '+sec(median)+' 秒。';
        }
        const longest = film.shots.reduce((a,b)=>a.duration>=b.duration?a:b);
        return '平均镜长 '+sec(film.metrics.averageShotLength)+' 秒，中位镜长 '+sec(film.metrics.medianShotLength)+' 秒。第 '+longest.id+' 镜最长，持续 '+sec(longest.duration)+' 秒。';
    }
    const captions = {
        palette:'每个色块代表一个镜头的主色，横向宽度对应镜头时长。',
        'scale-ribbon':'图例给出各景别占已分析时长的比例，色带显示它们在各时间窗内的分布。',
        'motion-flow':'色块宽度对应各类标注的占比。',
        'person-cooccurrence':'按两人共同出现的镜头数降序排列。'
    };
    return captions[key] ?? '';
}

function chartRecordTable(figure){
    const items=figure.data?.items ?? [];
    const rows=items.map(item=>{
        const palette=item.palette?.map(p=>(p.hex ?? p.color)+' '+(100*p.share).toFixed(1)+'%').join('、');
        return [clock(item.start)+'–'+clock(item.end),item.label,[item.tags?.join('、'),Number.isFinite(item.numericValue)?Number(item.numericValue.toFixed(2))+(item.unit??''):null,item.focalLengthMm==null?null:item.focalLengthMm+' mm',palette,item.detail].filter(Boolean).join(' · ')];
    });
    const compact=rows.length>25 && rows.every(r=>!r[2] && String(r[1]).length<22);
    const cells=(tag,values)=>values.map(v=>'<'+tag+'>'+esc(v)+'</'+tag+'>').join('');
    return '<table class="content-evidence-table'+(compact?' paper-short-table':'')+'"><thead><tr>'+cells('th',compact?['时间区间','记录']:['时间区间','记录','标注值与说明'])+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+cells('td',compact?r.slice(0,2):r)+'</tr>').join('')+'</tbody></table>';
}

function records(film, evidence, chartRecords) {
    const chars = new Map((film.characters ?? []).map(c=>[c.id,c.name]));
    const row = (heading,meta,text,detail='',color='')=>'<div class="content-record"><div class="record-head"><b>'+esc(heading)+'</b><span>'+esc(meta)+'</span>'+
        (/^#[\da-f]{6}$/i.test(color)?'<i class="swatch" title="'+esc(color)+'" style="background:'+color+'"></i>':'')+'</div>'+(text?'<p>'+esc(text)+'</p>':'')+(detail?'<small>'+esc(detail)+'</small>':'')+'</div>';
    const shotRows = film.shots.map(shot => {
        const time = clock(shot.start)+'–'+clock(shot.end);
        const camera = [shot.scale,shot.motion?.angle,shot.motion?.movement,shot.motion?.direction,shot.motion?.rig,shot.motion?.pace].filter(Boolean).join('、');
        const people = (shot.characterIds ?? []).map(id=>chars.get(id) ?? id).join('、');
        const color = /^#[\da-f]{6}$/i.test(shot.color) ? shot.color : undefined;
        return '<tr><th scope="row">'+esc(shot.id)+'</th><td>'+time+'</td><td>'+sec(shot.duration)+'</td><td>'+esc(shot.description || '—')+'</td><td>'+esc(camera || '—')+'</td><td>'+esc(people || '—')+'</td><td>'+
            (color ? '<i class="content-swatch" style="background:'+color+'"></i>'+esc(color) : '—')+'</td></tr>';
    }).join('');
    const shots = '<div class="content-ledger-wrap"><table class="content-ledger"><thead><tr>'+['镜号','时间区间','时长（秒）','画面记录','景别与运镜','人物','主色'].map(t=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+shotRows+'</tbody></table></div>';
    const sections = [recordSection('shots','逐镜记录',shots,'content-ledger-section')];
    if (film.scenes?.length) sections.push(recordSection('scenes','场景记录',film.scenes.map(s=>row(s.name,s.shots?.length ? '镜 '+s.shots.join('、') : Number.isInteger(s.startShot) ? '镜 '+s.startShot+'–'+s.endShot : '',s.desc,s.spatial)).join('')));
    if (chars.size) sections.push(recordSection('people','人物记录',film.characters.map(c=>{
        const ids=c.shots ?? film.shots.filter(s=>s.characterIds?.includes(c.id)).map(s=>s.id);
        const ranges=[]; for(const id of ids){const last=ranges.at(-1);if(last && last[1]+1===id) last[1]=id;else ranges.push([id,id]);}
        return row(c.name,c.role,c.appearance,ids.length ? ids.length+' 镜 · '+ranges.map(([a,b])=>a===b?a:a+'–'+b).join('、') : '');
    }).join('')));
    const hidden = new Set(film.workbench?.draft?.hidden ?? []);
    const edits = [...(film.workbench?.draft?.edits??[]).filter(e=>!evidence.handled.has(e.trackId)).map(({trackId,item})=>[trackId,item]),...(film.workbench?.research?.notes??[]).map(n=>[n.dimension,n])].filter(([,n])=>!hidden.has(n.id));
    if (edits.length) sections.push(recordSection('notes','轨道标注',edits.map(([k,n])=>row(n.label,clock(n.start)+'–'+clock(n.end),[n.tags?.join('、'),n.detail??n.note,n.numericValue,n.unit].filter(v=>v!=null).join(' '),entries.find(([,v])=>v.trackId===k)?.[1].track ?? k)).join('')));
    sections.push(recordSection('sources','数据来源','<p>切点：'+esc(film.detection.method)+'。'+(film.audio?'音频：'+film.audio.points.length+' 个采样窗（dBFS）。':'')+'</p>'));
    if (film.plan?.papers?.length) sections.push(recordSection('references','参考文献','<ol>'+film.plan.papers.map(p=>'<li>'+esc(p.title)+'</li>').join('')+'</ol>'));
    const details='<details class="rl-records" data-toc-exclude><summary>记录表</summary>'+evidence.html+chartRecords.join('')+'<div class="content-record-flow">'+sections.slice(1).join('')+'</div>'+sections[0]+'</details>';
    return section('record-appendix','记录',details,'content-ledger-section');
}

// Scope the report projection without removing any original records from the delivered project.
function scopedEvidence(film) {
    const metrics = new Set(film.plan.metrics);
    const wanted = id => metrics.has(id) || entries.some(([,v])=>v.trackId===id && metrics.has(v.metric));
    const filterTracks = tracks => Object.fromEntries(Object.entries(tracks ?? {}).filter(([id])=>wanted(id)));
    const draft = film.workbench?.draft;
    return {...film, semanticTracks:filterTracks(film.semanticTracks), audioTracks:filterTracks(film.audioTracks),
        transitions:metrics.has('transitions')?film.transitions:[], actions:metrics.has('action')?film.actions:[],
        characters:metrics.has('person')?film.characters:[], personGraph:metrics.has('person')?film.personGraph:undefined,
        scenes:metrics.has('setting')?film.scenes:[], audio:metrics.has('sound')?film.audio:null,
        customTracks:film.customTracks?.filter(t=>wanted(t.trackId)),
        workbench:{draft:{...draft, edits:draft?.edits?.filter(e=>wanted(e.trackId)),
            trackLayout:{...draft?.trackLayout,custom:draft?.trackLayout?.custom?.filter(t=>wanted(t.id))}}},
        shots:film.shots.map(s=>({...s, scale:metrics.has('scale')?s.scale:undefined,
            motion:metrics.has('motion')?s.motion:undefined,characterIds:metrics.has('person')?s.characterIds:[],
            color:metrics.has('palette')?s.color:undefined}))};
}
export function filmReport(film, figures = []) {
    const scoped=film.plan?.reportScope==='plan';
    if(scoped) film=scopedEvidence(film);
    const tracks = tracksFor(film,figures);
    const evidence=filmEvidence(film,{esc,clock,section:recordSection});
    const chartRecords=[], layers={measurement:[],interpretation:[]};
    const overviewFigure=(name,html)=>'<figure><div class="content-graphic">'+html+'</div><figcaption><b data-figure-number></b>'+esc(name)+'</figcaption></figure>';
    if (scoped) {
        const m = new Set(film.plan?.metrics ?? []);
        const hasSoundCoding = ['dialogue', 'ambience', 'bgm', 'sfx'].some(k => m.has(k));
        const hasSoundLevel = m.has('sound');
        evidence.soundViews = evidence.soundViews.filter(v =>
            v.id === 'audio-levels' ? hasSoundLevel : hasSoundCoding
        );
        const hasNarrative = ['chapter', 'key-passage', 'audience-emotion'].some(k => m.has(k))
            || (film.customTracks?.some(t => t.items?.length) ?? false);
        if (!hasNarrative) evidence.narrativeTimeline = '';
    }
    for(const v of evidence.soundViews)v.html=overviewFigure(v.name,v.html);
    let count=0;
    for(const t of tracks){
        const views=[];
        for(const [i,n] of t.nodes.entries()){
            const id='figure-'+t.index+'-'+i;
            const f=n.figure;
            if (f?.kind==='distribution' && ['coding:sfx','coding:ambience','coding:bgm'].includes(f.trackId)
                && evidence.soundViews.length && !f.data?.items?.some(item=>item.tags?.length)) {
                n.target='sound-distribution';
                continue;
            }
            if(f?.kind==='table'){
                const rid=id;
                const sourceKey=f.trackId.replace(/^coding:/,'');
                const knownAnchor='evidence-'+sourceKey;
                const stored=evidence.html.includes('id="'+esc(knownAnchor)+'"');
                if(stored)n.target=knownAnchor;
                else {
                    const title=n.name==='证据数据表' ? (f.trackLabel || t.name)+'明细表' : n.name;
                    chartRecords.push(recordSection(rid,title,chartRecordTable(f)));
                }
                continue;
            }
            if(f?.data?.colorEvents?.events?.length){
                const report=f.data.colorEvents;
                const rows=report.events.map(e=>'<tr><td>'+clock(e.time)+'</td><td>'+esc(e.beforeHex)+' → '+esc(e.afterHex)+'</td><td>'+esc(e.types.join('、') || '代表色差达到阈值')+'</td><td>'+sec(e.distance)+'</td></tr>').join('');
                chartRecords.push(recordSection('event-'+id,'色彩突变候选','<p>阈值 '+esc(report.threshold)+'，共 '+report.events.length+' 处。</p><table class="content-evidence-table"><thead><tr><th>时码</th><th>代表色</th><th>类型</th><th>色差</th></tr></thead><tbody>'+rows+'</tbody></table>'));
            }
            const graphic=nativeFigure(f,html=>chartRecords.push(recordSection('values-'+id,n.name+'数据',html)));
            if(!graphic){
                views.push({id,name:n.name,html:'<p>'+esc(f?.note || '当前项目没有此视图所需的数据。')+'</p>'});
                continue;
            }
            const caption=insight(n.id,film,f.data);
            views.push({id,name:n.name,html:overviewFigure((n.name==='类别时长分布' ? t.name+'标签分布' : n.name)+(caption?'。'+caption:''),graphic)});
        }
        // An unanalysed but explicitly selected track still has a destination in the plan.
        if(!t.nodes.length && !t.evidenceAnchor)
            views.push({id:'track-empty-'+t.index,name:t.name,html:'<p>尚无可展示的数据。</p>'});
        const branch=t.dimension==='解释层'?'interpretation':'measurement';
        if(t.key==='sound' && evidence.soundViews.length)evidence.soundViews.splice(3,0,...views);
        else layers[branch].push(trackViews('track-'+t.index,t.name,views,esc));
    }
    layers.measurement.push(trackViews('sound-overview','声音',evidence.soundViews,esc));
    if(evidence.narrativeTimeline)layers.interpretation.unshift(trackViews('narrative-overview','叙事与情绪',[
        {id:'narrative-timeline',name:'并行时间轴',html:overviewFigure('叙事与情绪并行时间轴',evidence.narrativeTimeline)}
    ],esc));
    const chapter=(id,title,parts)=>section(id,title,'<div class="paper-flow">'+(parts.join('') || '<p>当前项目尚无该层数据。</p>')+'</div>');
    const plotted=(chapter('measurement','计量层',layers.measurement)+chapter('interpretation','解释层',layers.interpretation))
        .replaceAll('<b data-figure-number></b>',()=>'<b>图 '+(++count)+'</b>');
    const facts = [['片长',clock(film.source.duration)],['画幅',film.source.width && film.source.height ? film.source.width+' × '+film.source.height : '未记录'],[film.detection?.originalCuts?'当前切分':'原片镜头',film.shots.length+' 镜'],['轨道',tracks.length+' 条'],['图表',count+' 幅']];
    const exclusions=[film.scope?.intro,film.scope?.outro].filter(r=>r?.excluded);
    const scopeNote=exclusions.length ? '<p class="content-scope">图表排除 '+exclusions.map(r=>clock(r.start)+'–'+clock(r.end)).join('、')+'。叙事与声音时间轴、逐镜表及标注明细均使用原片时码。</p>' : '';
    const title=esc(film.title),toc = '<nav class="toc-links" aria-label="章节"></nav>';
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>《${title}》 · 拉片报告</title><style data-atlas-core-style="2">${kit.css}</style><style>${style}
${reportCoverStyle}
${laneStyle}
${viewStyle}
${fingerprintStyle}
${paperStyle}</style></head><body class="content-report" id="top">
<a class="skip" href="#plan">跳转到分析方案</a><header class="site-header"><nav class="header-inner" aria-label="主导航"><a class="brand content-wordmark" href="#top" aria-label="CineViz · 返回报告顶部"><img src="${kit.logo}" alt="CineViz"><canvas aria-hidden="true"></canvas></a><div class="header-links"><a class="pill" href="${home}">前往 CineViz ↗</a></div></nav></header>
<main><section class="hero shell content-intro" aria-labelledby="article-title"><div class="title-row"><img class="content-print-brand" src="${kit.logo}" alt="CineViz"><div class="meta"><p class="content-screen-intro">影片拉片报告</p>${film.plan?.question?'<p class="content-screen-intro">'+esc(film.plan.question)+'</p>':''}<dl class="content-facts">${facts.map(([k,v])=>'<div class="content-field"><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join('')}</dl></div><h1 lang="zh-CN" id="article-title">《${title}》<span class="content-print-title">拉片报告</span></h1></div><div class="paper-front">${paperSummary(film,tracks,count,esc,clock)}${renderReportCover(film)}</div></section>
<article class="article"><aside class="toc-desktop" aria-label="报告目录">${toc}</aside><aside class="toc-mobile"><button class="toc-toggle" aria-expanded="false" aria-controls="mobile-toc-panel"><span id="current-section">报告目录</span></button><div class="mobile-fold" id="mobile-toc-panel"><div>${toc}</div></div></aside>
${section('plan','分析方案',planTree(film,tracks)+scopeNote,'content-plan-section')}${plotted}${records(film,evidence,chartRecords)}</article></main>
<footer class="site-footer shell"><a class="pill" href="${home}">在 CineViz 中拉片 ↗</a><a class="back-top" href="#top">返回顶部 ↑</a></footer>
<script data-atlas-core-script="2">${kit.nav}</script><script data-atlas-scroll-script="2">${kit.scroll}</script><script>(${wireReportViews.toString()})();(${wireFingerprints.toString()})();(${wireReportLanes.toString()})();(${animateWordmark.toString()})()</script></body></html>`;
}
