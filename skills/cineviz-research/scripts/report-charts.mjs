import { densityDisplaySeries, densityWindowSeconds } from './density-display.mjs';
import { fingerprintControls } from './report-fingerprint.mjs';
import chartColors from '../assets/chart-colors.json' with {type:'json'};
// All geometry is expressed as HTML or inline SVG so axis labels remain text in print.
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const fmt = n => Number.isFinite(n) ? String(Number(n.toFixed(2))) : '—';
const percent = x => fmt(100*x)+'%';
const table = (heads,rows) => '<div class="content-table-wrap"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';

const svg = (title,h,body) => '<svg role="img" aria-label="'+esc(title)+'" viewBox="0 0 720 '+h+'"><title>'+esc(title)+'</title>'+body+'</svg>';
const txt = (x,y,s,anchor='start') => '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+esc(s)+'</text>';
const rect = (x,y,w,h,fill,label) => '<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+Math.max(0,h)+'" fill="'+fill+'"><title>'+esc(label)+'</title></rect>';
function histogram(h,evidence) {
    const bins=h.bins, peak=Math.max(1,...bins.map(b=>b.value));
    const unit=h.y==='count'?'镜头数':h.y==='share'?'占比':h.y;
    const xunit=h.axisUnit==='shot-order'?'镜头序号':'秒';
    const domain=v=>h.yScale==='log'?Math.log2(1+v):v;
    const cols=656/bins.length, rows=bins.map(b=>[fmt(b.start)+'–'+fmt(b.end),fmt(b.value)]);
    let marks=txt(38,17,unit)+(h.yScale==='log'?txt(698,17,'对数','end'):'');
    for(const v of [0,Math.ceil(peak/2),peak].filter((v,i,a)=>a.indexOf(v)===i)){
        const y=189-147*domain(v)/domain(peak);
        marks+='<path d="M40 '+y+'H700" stroke="'+chartColors.rule+'"/>'+txt(32,y+4,fmt(v),'end');
    }
    for (const [i,b] of bins.entries()) {
        const height=147*domain(b.value)/domain(peak), x=40+i*cols;
        marks+=rect(x,189-height,Math.max(.5,cols-1.3),height,chartColors.accent,rows[i].join(' · '));
        if(x<635 && i%Math.max(1,Math.ceil(bins.length/8))===0)marks+=txt(x,210,fmt(b.start));
    }
    marks+=txt(696,210,fmt(bins.at(-1).end),'end')+txt(696,232,xunit,'end');
    return svg('镜长分布',240,marks)+evidence([xunit,unit],rows);
}
function densityFigure(data, vector) {
    const pts=data.items.filter(i=>i.measurement?.kind==='density' && Number.isFinite(i.measurement.value));
    if(!pts.length)return '';
    const start=data.analysisRange?.start ?? 0,end=data.analysisRange?.end ?? data.duration;
    const peak=pts.reduce((a,b)=>a.measurement.value>=b.measurement.value?a:b);
    const max=Math.max(1,Math.ceil(peak.measurement.value));
    const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    const x=t=>(55+634*(t-start)/(end-start||1)).toFixed(2);
    const y=v=>(160-122*v/max).toFixed(2);
    // Interpolate between measured windows without extending across gaps or overshooting a peak.
    const mode = data.chart.densitySmoothing ?? 'moderate';
    const runs = densityDisplaySeries(pts.map(p=>({start:p.start,end:p.end,value:p.measurement.value})),mode);
    const parts = runs.flatMap(run => run.map((p,i)=>{
        const py=y(p.value);
        if(!i)return 'M'+x(p.start)+' '+py;
        const prev=run[i-1],middle=x((prev.start+p.start)/2);
        return 'C'+middle+' '+y(prev.value)+' '+middle+' '+py+' '+x(p.start)+' '+py;
    }));
    let axes=txt(53,19,'切点／分钟');
    for(const v of [0,max/2,max]) axes+='<path d="M55 '+y(v)+'H689" stroke="'+chartColors.rule+'"/>'+txt(46,Number(y(v))+4,fmt(v),'end');
    for(let i=0;i<=4;i++){const t=start+(end-start)*i/4;axes+=txt(x(t),184,time(t),i===0?'start':i===4?'end':'middle');}
    return (vector || svg('切点密度随原片时码变化',195,axes+'<path fill="none" stroke="'+chartColors.accent+'" stroke-width="1.5" d="'+parts.join(' ')+'"/>'))+
        '<p class="rl-note">'+(mode==='raw'?'原始曲线':'居中 '+densityWindowSeconds[mode]+' 秒平滑')+' · 原始峰值 '+fmt(peak.measurement.value)+' 切点／分，首次出现在 '+time(peak.start)+'。</p>';
}
function strip(items,data,evidence) {
    const start=data.analysisRange?.start ?? 0, end=data.analysisRange?.end ?? data.duration;
    const x=t=>8+704*(t-start)/(end-start || 1);
    const rows=items.map(i=>[i.label,fmt(i.start),fmt(i.end),i.colorMissing?'缺测':i.color]);
    return svg('镜头主色随时间分布',94,items.filter(i=>i.end>start && i.start<end).map(i=>{
        const color=!i.colorMissing && /^#[a-f0-9]{6}$/i.test(i.color)?i.color:'#e3e2e6';
        return rect(x(Math.max(start,i.start)),6,x(Math.min(end,i.end))-x(Math.max(start,i.start)),53,color,i.label+' · '+fmt(i.start)+'–'+fmt(i.end)+' 秒');
    }).join('')+txt(8,82,fmt(start)+' 秒')+txt(712,82,fmt(end)+' 秒','end'))+evidence(['镜头','开始（秒）','结束（秒）','主色'],rows);
}
function framing(d,evidence) {
    const colors=new Map(d.scaleDistribution.map(r=>[r.key,chartColors.scale[r.key] ?? '#9a86b7']));
    let marks='';
    for(const bin of d.ribbon) {
        let y=118;
        const x=8+704*(bin.start-d.start)/(d.end-d.start||1), w=704*(bin.end-bin.start)/(d.end-d.start||1);
        for (const share of bin.shares) {
            const height=106*share.share;y-=height;
            const name=d.scaleDistribution.find(r=>r.key===share.key)?.label ?? share.key;
            marks+=rect(x,y,w,height,colors.get(share.key)??'#e0dfe3',name+' · '+percent(share.share)+' · '+fmt(bin.start)+'–'+fmt(bin.end)+' 秒');
        }
    }
    const legend=d.scaleDistribution.filter(r=>r.seconds>0).map(r=>'<span><i style="background:'+colors.get(r.key)+'"></i>'+esc(r.label)+' '+percent(r.durationShare)+'</span>').join('');
    return '<div class="content-legend">'+legend+'</div>'+svg('各时间窗内的景别时长占比',150,marks+txt(8,142,fmt(d.start)+' 秒')+txt(712,142,fmt(d.end)+' 秒','end'))+evidence(['景别','镜头数','时长（秒）','时长占比'],d.scaleDistribution.map(r=>[r.label,r.count,fmt(r.seconds),percent(r.durationShare)]));
}
function motion(d,basis,evidence) {
    const byCount=basis==='count', key=byCount?'countShare':'durationShare';
    return d.dimensions.map(dim=>{
        const legend=dim.rows.filter(r=>r[key]>0).map(r=>'<span>'+esc(r.label)+' '+percent(r[key])+'</span>').join(' ');
        return '<div class="content-motion"><b>'+esc(dim.label)+'</b><div><div class="content-stacked">'+dim.rows.map((r,i)=>'<span style="width:'+percent(r[key])+';background:'+(r.key==='missing'?chartColors.missing:chartColors.motion[i%chartColors.motion.length])+'" title="'+esc(r.label)+' '+percent(r[key])+'"></span>').join('')+'</div><small>'+legend+'</small></div></div>';
    }).join('')+evidence(['维度','类别','镜头数','秒数'],d.dimensions.flatMap(dim=>dim.rows.map(r=>[dim.label,r.label,r.count,fmt(r.seconds)])));
}
function pairs(d,evidence) {
    const rows=d.pairs.map(p=>[p.a+' × '+p.b,p.shots.length]).sort((a,b)=>b[1]-a[1]);
    const peak=rows[0]?.[1] || 1;
    return rows.slice(0,8).map(([names,n])=>'<div class="content-pair"><span>'+esc(names)+'</span><div><i style="width:'+percent(n/peak)+'"></i></div><b>'+n+' 镜</b></div>').join('')+evidence(['人物组合','共同出现的镜头数'],rows);
}
function lengthMatrix(r,evidence) {
    const labels = r.groups.map(g => esc(g.label));
    const rows = r.counts.map((counts,i) => '<tr><th scope="row">'+labels[i]+'</th>'+counts.map((n,j) => {
        const p = r.probabilities[i][j] ?? 0;
        const tint = p ? 'color-mix(in srgb,'+chartColors.accent+' '+Math.round(12+88*p)+'%,white)' : chartColors.surface;
        return '<td style="background:'+tint+';color:'+(p>.6?'white':'#292e44')+'" title="'+n+' / '+r.totals[i]+'">'+
            (r.totals[i] ? percent(p) : '—')+'</td>';
    }).join('')+'</tr>');
    return '<div class="content-table-wrap content-matrix"><table><caption>行是当前镜头，列是下一镜头。共 '+r.totalPairs+
        ' 对相邻镜头，百分比按行计算。</caption><thead><tr><th>镜长（秒）</th>'+labels.map(l=>'<th scope="col">'+l+'</th>').join('')+
        '</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'+evidence(['当前镜长',...r.groups.map(g=>g.label)],r.counts.map((row,i)=>[r.groups[i].label,...row]));
}
export function nativeFigure(figure,addTable) {
    const evidence=(heads,rows)=>{
        const html=table(heads,rows);
        if(addTable){addTable(html);return '';}
        return '<details class="content-values"><summary>查看数据</summary>'+html+'</details>';
    };
    const d=figure?.data;
    if(!d)return '';
    const kind=d.chart?.kind,r=d.research;
    if(kind==='line' && d.track?.id==='rhythm' && d.items?.some(i=>i.measurement?.kind==='density'))return densityFigure(d,figure.vector);
    if(kind==='length-transition' && r?.probabilities) {
        const view = d.chart.lengthTransitionView;
        if (figure.vector && (view === 'sankey' || view === 'chord')) {
            const caption = view === 'sankey' ? '左列是本镜，右列是下一镜。' : '弦尖指向下一镜的时长组。';
            return figure.vector + '<p class="rl-note">' + caption + '带宽按镜头对数绘制，共 ' + esc(r.totalPairs) + ' 对。</p>' +
                evidence(['本镜时长（秒）', ...r.groups.map(g => g.label)], r.counts.map((row, i) => [r.groups[i].label, ...row]));
        }
        return lengthMatrix(r,evidence);
    }
    if(d.histogram?.bins?.length && d.histogram.coloring==='none' && d.histogram.y==='count' && d.histogram.yScale==='linear' && d.histogram.x==='duration')return histogram(d.histogram,evidence);
    if(kind==='strip' && d.track?.id==='shot-color' && d.items?.length)return strip(d.items,d,evidence);
    if(kind==='scale-ribbon' && r?.data?.ribbon?.length && d.chart.framingBasis!=='count')return framing(r.data,evidence);
    if(kind==='motion-flow' && r?.data?.dimensions?.length)return motion(r.data,d.chart.framingBasis ?? 'duration',evidence);
    if(kind==='person-cooccurrence' && r?.counts?.pairs?.length)return pairs(r.counts,evidence);
    // The vector originates from a mounted CineViz chart, never from imported project fields.
    if(kind==='frames') {
        if(!figure.frames?.length)return '<p>此页尚无可用静帧。关联原片并完成取帧后可导出分镜。</p>';
        return '<div class="content-frames">'+figure.frames.map(frame=>'<div><img src="'+esc(frame.src)+'" alt="镜 '+esc(frame.id)+' 的影片静帧"><small>镜 '+esc(frame.id)+' · '+fmt(frame.time)+' 秒</small></div>').join('')+'</div>';
    }
    if(kind==='ring' && figure.vector)return fingerprintControls(figure);
    if(figure.vector)return figure.vector;
    if(figure.rows?.length)return table(figure.rows[0],figure.rows.slice(1));
    if(d.items?.length)return table(['记录','开始（秒）','结束（秒）','数值或标签'],d.items.map(i=>[i.label,fmt(i.start),fmt(i.end),i.numericValue ?? i.tags?.join('、') ?? i.detail]));
    return '';
}
