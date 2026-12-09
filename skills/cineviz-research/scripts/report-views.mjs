// Keep every figure in the document so printing and deep links also work offline.
export function trackViews(id,title,views,esc) {
    if (!views.length) return '';
    const multi=views.length>1;
    const buttons=multi ? '<div role="tablist" class="report-toggle" aria-label="'+esc(title)+'">'+views.map((v,i)=>
        '<button type="button" role="tab" id="tab-'+v.id+'" aria-controls="'+v.id+'" aria-selected="'+(i===0)+'" tabindex="'+(i===0?0:-1)+'">'+esc(v.name)+'</button>').join('')+'</div>' : '';
    const panels=views.map((v,i)=>'<div class="report-panel" id="'+v.id+'"'+(multi?' role="tabpanel" aria-labelledby="tab-'+v.id+'"':'')+
        ' data-current="'+(i===0)+'"><h4>'+esc(v.name)+'</h4>'+v.html+'</div>').join('');
    return '<section class="report-track" id="'+id+'"><h3>'+esc(title)+'</h3>'+buttons+panels+'</section>';
}
export function wireReportViews(){
    const activate=tab=>{
        const group=tab.closest('.report-track');
        for(const b of group.querySelectorAll('[role=tab]')){
            const active=b===tab;
            b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;
            document.getElementById(b.getAttribute('aria-controls')).dataset.current=String(active);
        }
    };
    for(const list of document.querySelectorAll('.report-toggle')){
        const tabs=[...list.querySelectorAll('button')];
        list.addEventListener('click',e=>{const b=e.target.closest('button');if(b)activate(b);});
        list.addEventListener('keydown',e=>{
            const i=tabs.indexOf(document.activeElement);
            const next={ArrowLeft:(i-1+tabs.length)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
            if(next===undefined || i<0)return;
            e.preventDefault();activate(tabs[next]);tabs[next].focus();
        });
    }
    function reveal(){
        const target=document.getElementById(location.hash.slice(1));
        if(!target)return;
        const details=target.closest('details.rl-records');
        if(details)details.open=true;
        const panel=target.closest('.report-panel');
        if(panel){const tab=document.getElementById('tab-'+panel.id);if(tab)activate(tab);}
        if(details||panel)target.scrollIntoView({block:'start'});
    }
    addEventListener('hashchange',reveal);
    // Selecting the same link again should also restore its view.
    document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a && a.hash===location.hash)requestAnimationFrame(reveal);});
    if(location.hash)reveal();
}
export const viewStyle=`
.content-report .report-toggle{display:flex;align-items:center;flex-wrap:wrap;gap:3px;padding:4px;width:fit-content;max-width:100%;background:#eff0f5;border-radius:10px;margin:10px 0 16px}
.content-report .report-toggle button{appearance:none;border:0;background:transparent;color:#4c5266;font:inherit;font-size:13px;padding:6px 10px;border-radius:7px;cursor:pointer;line-height:1.4}
.content-report .report-toggle button[aria-selected=true]{background:#484e7e;color:white}
.content-report .report-toggle button:hover:not([aria-selected=true]){background:#e0e2ef}
.content-report .report-toggle button:focus-visible{outline:2px solid #5f6ca3;outline-offset:-2px}
.content-report .report-track{margin:26px 0 40px}
.content-report .report-track>h3{margin:0 0 8px}
.content-report .report-panel,.content-report .report-record,.content-report .report-track{scroll-margin-top:80px}
.content-report .report-panel h4{font-size:1em;margin:10px 0}
.content-report .report-record>strong{display:block;margin:1.25em 0 .5em}
@media screen{.content-report .report-panel[data-current=false]{display:none}.content-report .report-toggle~.report-panel>h4{display:none}}
@media print{.content-report .report-toggle{display:none!important}.content-report .report-panel{display:block!important;margin:0 0 2.5mm}.content-report .report-panel>h4{font:600 9pt/1.3 "Songti SC",serif;margin:1.5mm 0;break-after:avoid}.content-report .report-panel:has(figcaption)>h4{display:none}.content-report .report-track{margin:2mm 0 4mm}.content-report .report-record>strong{break-after:avoid}.content-report .report-panel figure{max-width:100%}.content-report .report-record table{width:100%}.content-report .rl-records>summary{display:block;font-weight:600;margin-bottom:2mm}.content-report .report-panel figure:has(.rl){display:block}.content-report .rl-stats,.content-report .rl-matrix{width:100%}}
`;
