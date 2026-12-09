const soundColors={dialogue:'#598b9c',sfx:'#a47963',ambience:'#67917f',bgm:'#8b79a1'};
const ink=['#667992','#977555','#65887d','#7e77a2','#aa806d','#9a708a'];
const emotions={'紧张':'#a63a3a','期待':'#2e7d5b','惊讶':'#c28430','感动':'#3f7d6c','悲伤':'#2b5b84','释然':'#4b779e','困惑':'#6b5b95'};
const pct=n=>n==null?'—':(n*100).toFixed(1)+'%';
export function reportRanges(film) {
    const scope=film.scope;
    const scene=scope?.scenes?.find(s=>s.id===scope.activeSceneId);
    let ranges=[[scene?.start ?? 0,scene?.end ?? film.source.duration]];
    for(const s of [scope?.intro,scope?.outro].filter(i=>i?.excluded))
        ranges=ranges.flatMap(([a,b])=>[[a,Math.min(b,s.start)],[Math.max(a,s.end),b]].filter(([lo,hi])=>hi>lo));
    return ranges;
}
function merge(segs) {
    const merged=[];
    for(const [a,b] of segs.sort((x,y)=>x[0]-y[0])){
        const prev=merged.at(-1);
        if(prev && a<=prev[1]) prev[1]=Math.max(prev[1],b);
        else merged.push([a,b]);
    }
    return merged;
}
function common(left,right) {
    let i=0,j=0,total=0;
    while(i<left.length && j<right.length){
        const a=left[i],b=right[j];
        total+=Math.max(0,Math.min(a[1],b[1])-Math.max(a[0],b[0]));
        if(a[1]<=b[1]) i++;else j++;
    }
    return total;
}
export function soundStats(groups,ranges,shots=[]) {
    const duration=ranges.reduce((sum,[a,b])=>sum+b-a,0);
    const windows=shots.map(s=>ranges.map(([a,b])=>[Math.max(s.start,a),Math.min(s.end,b)]).filter(([a,b])=>b>a)).filter(w=>w.length).sort((a,b)=>a[0][0]-b[0][0]);
    return groups.map(g=>{
        const segs=[];let count=0,sum=0,intervals=0;
        for(const r of g.items){
            const clipped=ranges.map(([a,b])=>[Math.max(a,r.start),Math.min(b,r.end)]).filter(([a,b])=>b>a);
            if(clipped.length){
                count++;intervals++;segs.push(...clipped);sum+=clipped.reduce((s,[a,b])=>s+b-a,0);
            } else if(r.start===r.end && ranges.some(([a,b])=>r.start>=a && r.start<b)) count++;
        }
        const merged=merge(segs),seconds=merged.reduce((s,[a,b])=>s+b-a,0);
        let ratioSum=0, j=0;
        for(const parts of windows){
            let covered=0, length=0;
            for(const [a,b] of parts){
                while(j<merged.length && merged[j][1]<=a) j++;
                for(let k=j;k<merged.length && merged[k][0]<b;k++)
                    covered+=Math.min(b,merged[k][1])-Math.max(a,merged[k][0]);
                length+=b-a;
            }
            ratioSum+=covered/length;
        }
        return {...g,count,shotMean:windows.length?ratioSum/windows.length:null,mean:intervals?sum/intervals:null,seconds,share:duration?seconds/duration:null,merged};
    });
}
export function soundStatisticViews(groups,ranges,esc,shots) {
    if(!groups.some(g=>g.items.length)) return [];
    const stats=soundStats(groups,ranges,shots);
    const totalCount=stats.reduce((n,g)=>n+g.count,0);
    const rows=stats.map(g=>'<tr><th scope="row">'+esc(g.title)+'</th><td><div class="rl-bar"><i style="width:'+pct(g.share)+';background:'+soundColors[g.key]+'"></i></div></td><td>'+pct(g.share)+'</td><td>'+pct(g.shotMean)+'</td><td>'+g.count+'（'+pct(totalCount?g.count/totalCount:null)+'）</td><td>'+(g.mean==null?'—':g.mean.toFixed(2))+'</td></tr>').join('');
    const matrix=stats.map(a=>'<tr><th scope="row">'+esc(a.title)+'</th>'+stats.map(b=>{
        const p=a.seconds?common(a.merged,b.merged)/a.seconds:null;
        return '<td style="background:rgba(77,85,139,'+(p==null?0:.06+p*.18)+')">'+pct(p)+'</td>';
    }).join('')+'</tr>').join('');
    return [{id:'sound-distribution',name:'声音类型分布',html:'<table class="content-evidence-table rl-stats"><thead><tr><th>声音</th><th colspan="2">时长覆盖率</th><th>逐镜占比均值</th><th>标注数（占比）</th><th>平均区间（秒）</th></tr></thead><tbody>'+rows+'</tbody></table>'+
        '<p class="rl-note">标注按对白、音效、环境音和 BGM 分类，条数占比的分母为分析范围内四类标注总数。时长覆盖率按整个分析时段计算。逐镜占比均值先求每镜的声音覆盖比例，再对镜头等权平均。同类重叠区间合并，不同声音可同时出现。点标注只计入标注数。统计依据是时间轴上已标注的区间。<a href="https://www.boris.unito.it/user_guide/analysis/">时间预算分析方法 ↗</a></p>'},
        {id:'sound-cooccurrence',name:'声音伴随出现概率',html:'<table class="content-evidence-table rl-matrix"><thead><tr><th>已出现 ↓ ／ 同时出现 →</th>'+stats.map(g=>'<th>'+esc(g.title)+'</th>').join('')+'</tr></thead><tbody>'+matrix+'</tbody></table>'+
        '<p class="rl-note">按时长计算。每一格取两类声音同时出现的秒数，除以该行声音的覆盖秒数。横向读一行即可比较伴随概率；分母为零时显示「—」。</p>'}];
}
export function reportLanes(groups,film,{esc,clock},name){
    if(!groups.some(g=>g.items.length) || !film.source.duration)return '';
    const end=film.source.duration;
    const labels=[],lanes=[];
    for(const [i,g] of groups.entries()){
        const ends=[];
        const blocks=g.items.flatMap(item=>{
            const a=Math.max(0,item.start),b=Math.min(end,item.end);
            if(!Number.isFinite(a+b)||a>end||b<a)return [];
            let lane=ends.findIndex(e=>e<=a);
            if(lane<0)lane=ends.length;
            ends[lane]=b;
            const tip=esc(g.title+' · '+clock(a)+'–'+clock(b)+' · '+item.label+(item.detail?' · '+item.detail:''));
            const color=soundColors[g.key] || (g.key==='audience-emotion' && emotions[item.tags?.[0] ?? item.label]) || ink[i%ink.length];
            return '<button type="button" class="rl-event" style="left:'+100*a/end+'%;width:'+100*(b-a)/end+'%;top:'+(4+lane*20)+'px;background:'+color+'" title="'+tip+'" aria-label="'+tip+'"><span>'+esc(item.label)+'</span></button>';
        });
        const height=Math.max(1,ends.length)*20+8;
        labels.push('<div style="height:'+height+'px" title="'+esc(g.title)+'">'+esc(g.title)+'</div>');
        lanes.push('<div class="rl-lane" style="height:'+height+'px">'+blocks.join('')+'</div>');
    }
    const ticks=Array.from({length:7},(_,i)=>'<span style="left:'+i*100/6+'%">'+clock(i*end/6)+'</span>').join('');
    return '<div class="rl" role="group" aria-label="'+esc(name)+'"><div class="rl-tools"><span>原片时间轴</span><label>缩放 <input type="range" aria-label="'+esc(name)+'缩放" min="0" max="5" step=".25" value="0"></label><button type="button" data-reset>全片</button></div>'+
        '<div class="rl-grid"><div class="rl-labels"><div class="rl-head">轨道</div>'+labels.join('')+'</div><div class="rl-scroll" tabindex="0" aria-label="横向滚动时间轴"><div class="rl-world"><div class="rl-axis">'+ticks+'</div>'+lanes.join('')+'</div></div></div><output aria-live="polite"></output></div>';
}
export function wireReportLanes(){
    for(const chart of document.querySelectorAll('.rl')){
        const pane=chart.querySelector('.rl-scroll'),world=chart.querySelector('.rl-world'),slider=chart.querySelector('input');
        function zoom(level,offset){const x=offset ?? pane.clientWidth/2,pos=(pane.scrollLeft+x)/world.clientWidth;
            slider.value=String(Math.min(5,Math.max(0,level)));world.style.width=(2**Number(slider.value)*100)+'%';pane.scrollLeft=pos*world.clientWidth-x;}
        slider.addEventListener('input',()=>zoom(+slider.value));
        chart.querySelector('[data-reset]').addEventListener('click',()=>zoom(0,0));
        pane.addEventListener('wheel',e=>{
            if(e.ctrlKey || e.metaKey){e.preventDefault();zoom(+slider.value-Math.sign(e.deltaY)*.25,e.clientX-pane.getBoundingClientRect().left);}
            else if(!e.deltaX && world.clientWidth>pane.clientWidth && e.deltaY){const x=pane.scrollLeft;pane.scrollLeft+=e.deltaY;if(x!==pane.scrollLeft)e.preventDefault();}
        },{passive:false});
        pane.addEventListener('click',e=>{const item=e.target.closest('.rl-event');if(item)chart.querySelector('output').textContent=item.title;});
    }
    let closed=[];
    addEventListener('beforeprint',()=>{closed=[...document.querySelectorAll('details.rl-records:not([open])')];closed.forEach(d=>{d.open=true;});});
    addEventListener('afterprint',()=>{closed.forEach(d=>{d.open=false;});closed=[];});
    function reveal(){const item=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(!item)return;
        for(let p=item.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
    }
    addEventListener('hashchange',reveal);if(location.hash)reveal();
}
export const laneStyle=`
.content-report {
.rl{margin:14px 0 20px;font:14px/1.4 var(--sans);--rl-line:#dce0e8}.rl-tools{display:flex;align-items:center;gap:12px;margin-bottom:8px;color:#565c70}.rl-tools span{margin-right:auto}.rl-tools input{width:92px;accent-color:#4d568b;vertical-align:middle}.rl-tools button,.rl-records summary{cursor:pointer;color:#444d7b}.rl-tools button{border:0;background:#eef0f6;border-radius:5px;padding:4px 10px;font:inherit}
.rl-grid{display:grid;grid-template-columns:clamp(85px,21%,170px) minmax(0,1fr);border-block:1px solid var(--rl-line)}.rl-labels>div{box-sizing:border-box;display:flex;align-items:center;padding-right:6px;font-size:12px;line-height:1.2;overflow:hidden;border-bottom:1px solid var(--rl-line)}.rl-scroll{overflow-x:auto;overscroll-behavior-x:contain}.rl-world{width:100%}.rl-head,.rl-axis{height:24px;box-sizing:border-box}.rl-axis,.rl-lane{position:relative;overflow:hidden;border-bottom:1px solid var(--rl-line)}.rl-axis span{position:absolute;top:3px;transform:translateX(-50%);font-size:11px;white-space:nowrap}.rl-axis span:first-child{transform:none}.rl-axis span:last-child{transform:translateX(-100%)}.rl-lane{box-sizing:border-box;background:repeating-linear-gradient(90deg,#e2e4ec 0 1px,transparent 1px 16.6667%)}.rl-event{box-sizing:border-box;position:absolute;min-width:2px;height:16px;margin:0;padding:0 2px;overflow:hidden;white-space:nowrap;font:11px/16px var(--sans);text-align:left;color:white;border:0;border-radius:3px;box-shadow:inset -1px 0 #fffa;cursor:pointer}.rl-event{container-type:inline-size;padding:0}.rl-event span{display:none}.rl-event span{padding:0 2px;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}@container(min-width:32px){.rl-event span{display:block}}.rl-event:focus-visible{outline:2px solid #282d51;z-index:2}.rl output:not(:empty){display:block;margin:8px 0;color:#3f4461}.rl-bar{min-width:65px;background:#eef0f6;height:8px}.rl-bar i{display:block;height:100%}.rl-matrix td,.rl-stats td{font-variant-numeric:tabular-nums}.rl-records{margin:9px 0}.rl-records summary{font-weight:600;padding-block:6px}.content-section p.rl-note{font-size:.86em;line-height:1.45;color:#53586d}
@media print{.rl-tools,.rl output{display:none!important}.rl{break-inside:avoid}.rl-labels>div,.rl-axis span{font-size:8pt}.rl-grid{grid-template-columns:30mm minmax(0,1fr)}.rl-world{width:100%!important}.rl-scroll{overflow:visible}.rl-records>summary{display:none}.rl-records::details-content{content-visibility:visible;display:block}.rl-stats,.rl-matrix{break-inside:avoid}.rl-event{pointer-events:none}.content-ledger-section:has(.rl){column-span:all}}
}
`;
