// The static SVG remains the source of the print figure and each shot's time interval.
export function fingerprintControls(figure) {
    const svg = figure.vector;
    if (!svg?.includes('data-fp-start=')) return svg;
    const node = figure.data.chart;
    function setting(label, on, amount) {
        const percent = Math.round(100 * Math.min(1,Math.max(0,amount)));
        return '<div><button type="button" role="switch" aria-label="'+label+'" aria-checked="'+on+'">'+label+' · '+(on?'开':'关')+'</button>'+
            '<input type="range" aria-label="'+label+'幅度" min="0" max="100" step="1" value="'+percent+'"'+(on?'':' disabled')+'><output>'+percent+'%</output></div>';
    }
    return '<div class="fp-report"><div class="fp-controls">'+setting('镜长起伏',node.fingerprintMode==='duration',node.radialAmplitude??1)+
        setting('剪辑节奏波动',!!node.animate,node.pulseAmplitude??.25)+'</div>'+svg+'</div>';
}

export function wireFingerprints() {
    const ns='http://www.w3.org/2000/svg';
    for(const root of document.querySelectorAll('.fp-report')) {
        const svg=root.querySelector('svg'), controls=[...root.querySelectorAll('.fp-controls>div')];
        const [shape,motion]=controls.map(el=>({toggle:el.querySelector('button'),range:el.querySelector('input'),out:el.querySelector('output')}));
        const enabled=control=>control.toggle.getAttribute('aria-checked')==='true';
        const slices=[...svg.querySelectorAll('path[data-fp-start]')].map((el,i)=>{
            const start=Number(el.dataset.fpStart)*2*Math.PI-Math.PI/2, end=Number(el.dataset.fpEnd)*2*Math.PI-Math.PI/2;
            return {el,start,end,length:Number(el.dataset.fpLength),density:Number(el.dataset.fpDensity),phase:i*.1,color:el.getAttribute('fill')};
        });
        if(!slices.length)continue;
        const overlay=document.createElementNS(ns,'foreignObject');
        for(const [name,v] of Object.entries({x:0,y:0,width:640,height:400}))overlay.setAttribute(name,v);
        const canvas=document.createElement('canvas');canvas.style.cssText='width:100%;height:100%;display:block';
        overlay.append(canvas);slices.at(-1).el.after(overlay);
        overlay.setAttribute('pointer-events','none');overlay.setAttribute('aria-hidden','true');
        const ctx=canvas.getContext('2d');
        const reduced=matchMedia('(prefers-reduced-motion: reduce)');
        let visible=false,printing=false,frame=0,origin=0,last=0,radial=false,amount=1,pulse=.25,scale=1;
        const point=(r,a)=>(320+r*Math.cos(a)).toFixed(3)+','+(180+r*Math.sin(a)).toFixed(3);
        function path(a,b,r){
            if(b-a>=2*Math.PI-.000001){const m=(a+b)/2;return path(a,m,r)+' '+path(m,b,r);}
            const big=Number(b-a>Math.PI);
            return 'M'+point(r,a)+'A'+r+' '+r+' 0 '+big+' 1 '+point(r,b)+'L'+point(82,b)+'A82 82 0 '+big+' 0 '+point(82,a)+'Z';
        }
        function radius(s,t,wave) {
            const base=radial?104+50*amount*s.length:122;
            if(!wave)return base;
            const offset=Math.min(s.density*164*.12,(164-base)/2);
            return Math.min(164,Math.max(87,base+offset+Math.sin(t*(.002+s.density*.006)+s.phase)*(4+s.density*16)*164/320*pulse/.25));
        }
        const tile=document.createElement('canvas');tile.width=tile.height=8;
        const brush=tile.getContext('2d');brush.fillStyle='#e9e7ed';brush.fillRect(0,0,8,8);brush.strokeStyle='#aaa3b6';brush.beginPath();brush.moveTo(0,8);brush.lineTo(8,0);brush.stroke();
        const missing=ctx?.createPattern(tile,'repeat');
        function paint(t){
            if(!origin)origin=t;
            if(t-last>=30){
                last=t;ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,640,400);
                for(const s of slices){
                    const r=radius(s,t-origin,true);
                    ctx.fillStyle=s.color.startsWith('url(')?missing:s.color;
                    ctx.beginPath();ctx.arc(320,180,r,s.start,s.end);ctx.arc(320,180,82,s.end,s.start,true);ctx.closePath();ctx.fill();
                }
            }
            frame=requestAnimationFrame(paint);
        }
        function schedule(){
            cancelAnimationFrame(frame);
            const moving=!!ctx && visible && !document.hidden && !printing && !reduced.matches && enabled(motion) && pulse>0;
            root.toggleAttribute('data-moving',moving);
            overlay.style.display=moving?'':'none';
            if(moving){
                scale=Math.max(1,Math.min(4,svg.getBoundingClientRect().width/640*(devicePixelRatio||1)));
                const w=Math.ceil(640*scale),h=Math.ceil(400*scale);
                if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
                frame=requestAnimationFrame(paint);
            }
        }
        function sync(){
            radial=enabled(shape);amount=Number(shape.range.value)/100;pulse=Number(motion.range.value)/100;
            for(const c of [shape,motion]){
                const on=enabled(c);c.toggle.textContent=c.toggle.getAttribute('aria-label')+' · '+(on?'开':'关');
                c.range.disabled=!on;c.out.value=c.range.value+'%';
            }
            const staticWave=printing && enabled(motion) && pulse>0;
            for(const s of slices)s.el.setAttribute('d',path(s.start,s.end,radius(s,0,staticWave)));
            const gaps=svg.querySelector('[data-fingerprint-gaps]');
            if(gaps && gaps.getAttribute('d')){
                const base=radial?104:122,parts=[];let cursor=-Math.PI/2;
                for(const s of slices){if(s.start>cursor)parts.push(path(cursor,s.start,base));cursor=Math.max(cursor,s.end);}
                if(cursor<1.5*Math.PI)parts.push(path(cursor,1.5*Math.PI,base));
                gaps.setAttribute('d',parts.join(' '));
            }
            const caption=svg.querySelector('text:last-child');
            if(caption)caption.textContent='00:00 开始 · 顺时针 · '+(radial?'半径随镜长变化 · 起伏 '+shape.range.value+'%':'角度对应时长');
            schedule();
        }
        for(const c of [shape,motion]){
            c.toggle.addEventListener('click',()=>{c.toggle.setAttribute('aria-checked',String(!enabled(c)));sync();});
            c.range.addEventListener('input',sync);
        }
        new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule();}).observe(svg);
        new ResizeObserver(schedule).observe(svg);
        reduced.addEventListener('change',schedule);document.addEventListener('visibilitychange',schedule);
        addEventListener('beforeprint',()=>{printing=true;sync();});addEventListener('afterprint',()=>{printing=false;sync();});
        sync();
    }
}
export const fingerprintStyle=`
.fp-controls{display:flex;flex-wrap:wrap;gap:8px 20px;margin:6px 0 12px;color:#494e73;font:13px var(--sans)}
.fp-controls>div{display:flex;align-items:center;gap:7px}.fp-controls button{border:0;border-radius:6px;background:#eff0f6;color:inherit;padding:5px 9px;font:inherit;cursor:pointer}.fp-controls button[aria-checked=true]{background:#484e7e;color:white}.fp-controls input{width:86px;accent-color:#484e7e}.fp-controls output{min-width:3em;font-variant-numeric:tabular-nums}
.fp-report[data-moving] path[data-fp-start]{visibility:hidden}
@media print{.fp-controls,.fp-report foreignObject{display:none!important}.fp-report path[data-fp-start]{visibility:visible!important}}
`;
