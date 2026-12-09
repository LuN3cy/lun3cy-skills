import { reportRanges, reportLanes, soundStatisticViews } from './report-lanes.mjs';
// These records belong to the film, independently of the charts selected for its canvas.
export function filmEvidence(film, {esc, clock, section}) {
    const table = (label, headers, rows, extra='') => '<table class="content-evidence-table '+extra+'" aria-label="'+esc(label)+'"><thead><tr>'+
        headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
        rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    const wide = (id,title,body) => section(id,title,body,'content-ledger-section');
    const sections = [], narrative=[], sound=[];
    const drafts = film.workbench?.draft;
    const changes = drafts?.edits ?? [];
    const hidden = new Set(drafts?.hidden ?? []);
    const suppressed = new Set([...hidden,...changes.map(e=>e.replaces)]);
    const handled = new Set();
    const titles = {dialogue:'对白',ambience:'环境音',bgm:'BGM',sfx:'音效',chapter:'章节段落','key-passage':'关键段落','audience-emotion':'情绪感受'};
    const records = (trackId, originals, seedPrefix) => {
        handled.add(trackId);
        return [...originals.filter(r=>!suppressed.has(seedPrefix+r.id)),...changes.filter(e=>e.trackId===trackId && !hidden.has(e.item.id)).map(e=>e.item)]
            .sort((a,b)=>a.start-b.start || a.end-b.end);
    };
    const interval = r => clock(r.start)+(Number.isFinite(r.end) && r.start!==r.end ? '–'+clock(r.end) : '');
    const span = r => {
        if(Number.isInteger(r.startShot) && Number.isInteger(r.endShot)) return r.startShot===r.endShot ? r.startShot : r.startShot+'–'+r.endShot;
        const overlap = film.shots.filter(s=>r.end>r.start ? s.start<r.end && s.end>r.start : s.start<=r.start && r.start<s.end);
        return overlap.length>1 ? overlap[0].id+'–'+overlap.at(-1).id : overlap[0]?.id ?? '—';
    };
    const renderTrack = (list,key,title,items) => {
        list.push({key,title,items});
        if (!items.length) return;
        const rows=items.map(r=>[interval(r),span(r),[...new Set([r.label,...(r.tags ?? [])].filter(Boolean))].join(' · '),
            [...new Set([r.detail,r.text,r.note,r.numericValue==null?'':String(r.numericValue)+(r.unit??'')].filter(s=>s && s!==r.label))].join('；')]);
        sections.push(wide('evidence-'+esc(key),title,(key==='audience-emotion' ? '<p>以下为案例对观众感受的解释性标注。每段保留原标签、时码和判断依据。</p>' : '')+table(title,['时间区间','镜号','标注','记录'],rows,'content-intervals')));
    };
    const semanticKeys=new Set(['chapter','key-passage','audience-emotion',...Object.keys(film.semanticTracks ?? {})]);
    let audienceEntries=0;
    for (const key of semanticKeys) {
        const group=film.semanticTracks?.[key];
        const items=records('coding:'+key,group?.items ?? [],'seed:'+key+':');
        if(key==='audience-emotion') audienceEntries=items.length;
        renderTrack(narrative,key,group?.label || titles[key] || key,items);
    }
    for (const group of film.customTracks ?? []) renderTrack(narrative,group.trackId,group.label,records(group.trackId,group.items ?? [],'seed:'+group.trackId+':'));
    if (!audienceEntries) {
        // Index explicit wording in shot notes without assigning psychological labels or scores.
        const cues=film.shots.flatMap(s=>{
            const words=s.description?.match(/冷笑|咧嘴笑|眼神发紧|怒目|神色一滞|怒吼|痛苦|惊呆|嘶喊|冷峻笑意/g);
            return words ? [[s.id,interval(s),[...new Set(words)].join('、'),s.description]] : [];
        });
        if(cues.length) sections.push(wide('affect-cues','情绪线索','<p>摘自逐镜记录中对人物表情和声音的描述。本项目未记录观众情绪评分。</p>'+table('情绪线索',['镜号','时间区间','原文用词','逐镜记录'],cues)));
    }
    const nodes=drafts?.visualCanvas?.nodes?.filter(n=>n.kind==='person-relations' && n.personGraph) ?? [];
    const graphs=nodes.length ? nodes.map(n=>n.personGraph) : [film.personGraph];
    const identities=new Map((film.characters ?? []).map(c=>[c.id,c.name]));
    for(const [i,g] of graphs.entries()) {
        if (!g?.edges?.length) continue;
        const title='人物关系'+(graphs.length>1?' '+(i+1):'');
        sections.push(wide('people-relations-'+i,title,table(title,['人物','关联人物','关系标注'],g.edges.map(e=>[identities.get(e.from)??e.from,identities.get(e.to)??e.to,e.label]))));
    }
    for(const key of ['dialogue','sfx','ambience','bgm']) {
        renderTrack(sound,key,titles[key],records('coding:'+key,film.audioTracks?.[key] ?? [],''));
    }
    if (film.actions?.length) {
        const items = records('coding:action', film.actions, 'seed:action:');
        if (items.length) {
            const rows = items.map(r => [interval(r), span(r), r.label || '—', [r.detail, r.note].filter(s => s && s !== r.label).join('；')]);
            sections.push(wide('evidence-action', '动作', table('动作', ['时间区间', '镜号', '标注', '记录'], rows, 'content-intervals')));
        }
    }
    if (film.transitions?.length) {
        const items = records('coding:transition', film.transitions, 'seed:transition:');
        if (items.length) {
            const rows = items.map(r => [interval(r), span(r), [...new Set([r.label, ...(r.tags ?? [])].filter(Boolean))].join(' · '), [r.detail, r.evidenceNote, r.note].filter(s => s && s !== r.label).join('；')]);
            sections.push(wide('evidence-transition', '转场', table('转场', ['时间区间', '镜号', '标注', '记录'], rows, 'content-intervals')));
        }
    }
    let measuredAudio='';
    const points=film.audio?.points;
    if(points?.length) {
        const rows=[];
        const db=v=>Number.isFinite(v)?v.toFixed(2):'—';
        const columns=4;
        for(let i=0;i<points.length;i+=columns) rows.push(Array.from({length:columns},(_,d)=>d).flatMap(d=>{const p=points[i+d];return p?[clock(p.time),db(p.rmsDb),db(p.peakDb)]:['','',''];}));
        const header=Array.from({length:columns},()=>['起始时刻','RMS','峰值']).flat();
        const end=film.source.duration || points.at(-1).time+film.audio.windowSeconds;
        const path=key=>points.filter(p=>Number.isFinite(p[key])).map(p=> (49+658*p.time/end).toFixed(2)+','+(9+Math.min(96,Math.max(0,-p[key]))).toFixed(2)).join(' ');
        const axes=[0,-24,-48,-72,-96].map(db=>'<path d="M48 '+(9-db)+'h660" stroke="#d7dae4" stroke-width=".7"/><text x="41" y="'+(13-db)+'" text-anchor="end">'+db+'</text>').join('');
        const figure='<svg font-size="12" fill="#4a5064"  viewBox="0 0 720 128" role="img" aria-label="混合音轨峰值与均方根时间曲线"><title>混合音轨 · dBFS</title>'+axes+'<text x="48" y="124">0:00</text><text x="708" y="124" text-anchor="end">'+clock(end)+'</text><polyline fill="none" stroke="#adb4d0" points="'+path('peakDb')+'"/><polyline fill="none" stroke="#4b5387" stroke-width="1.8" points="'+path('rmsDb')+'"/></svg>';
        const desc='<p>'+esc(points.length)+' 个采样窗，每窗 '+esc(film.audio.windowSeconds)+' 秒。深色为 RMS，浅色为峰值，单位均为 dBFS。</p>';
        measuredAudio=figure+desc;
        sections.push(wide('audio-samples','混合音轨采样',table('混合音轨采样',header,rows,'content-db')));
    }
    const ordered=narrative.filter(g=>g.items.length && g.key!=='audience-emotion').concat(narrative.filter(g=>g.items.length && g.key==='audience-emotion'));
    const narrativeTimeline=reportLanes(ordered,film,{esc,clock},'叙事与情绪');
    const timeline=reportLanes(sound,film,{esc,clock},'声音分轨');
    const soundViews=soundStatisticViews(sound,reportRanges(film),esc,film.shots);
    if(timeline)soundViews.push({id:'sound-timeline',name:'声音时间轴',html:timeline});
    if(measuredAudio)soundViews.push({id:'audio-levels',name:'混合音轨电平',html:measuredAudio});
    return {html:sections.join(''),narrativeTimeline,soundViews,handled};
}
