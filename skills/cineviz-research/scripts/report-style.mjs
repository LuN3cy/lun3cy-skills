import chartColors from '../assets/chart-colors.json' with {type:'json'};

export const style = `
.content-wordmark{position:relative;display:inline-grid;width:96px;align-items:center}.content-wordmark img,.content-wordmark canvas{width:100%;height:auto}.content-wordmark canvas{position:absolute;inset:0;height:100%;pointer-events:none}.content-wordmark canvas[hidden]{display:none}
.content-intro .content-facts{display:flex;flex-wrap:wrap;gap:12px 24px;margin:18px 0 0}.content-facts dt{font-size:13px;color:var(--atlas-muted)}.content-facts dd{margin:0;font-variant-numeric:tabular-nums}.content-intro .meta p{max-width:50ch}
.content-tree,.content-tree ul{list-style:none;margin:0;padding:0}.content-tree ul{border-left:1px solid var(--atlas-line);margin-left:9px;padding-left:24px}.content-tree li{position:relative}.content-tree ul>li:before{content:"";position:absolute;top:15px;left:-24px;width:18px;border-top:1px solid var(--atlas-line)}.content-tree summary{cursor:pointer;list-style:none;line-height:30px}.content-tree summary::-webkit-details-marker{display:none}.content-tree summary:before{content:"›";display:inline-block;margin-right:8px;color:var(--atlas-muted);transition:transform 200ms var(--ease-out)}.content-tree details[open]>summary:before{transform:rotate(90deg)}.content-tree a{text-underline-offset:4px;font-size:15px}
.content-tree li+li{margin:0}.content-tree>li>details>summary{font-weight:600}.content-tree summary:hover,.content-tree a:hover{color:var(--atlas-ink)}
.content-section figure{margin:24px 0 40px}.content-section figcaption{font-size:14px;line-height:1.55;color:var(--atlas-muted);margin:0 0 13px}.content-section figcaption b{margin-right:.75em;color:var(--atlas-ink)}
.content-frames{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.content-frames small{font-size:13px;color:var(--atlas-muted)}
.content-graphic{color:var(--atlas-ink);width:100%}.content-graphic svg{display:block;width:100%;height:auto;overflow:visible}.content-graphic svg text:not(.dialogue-cloud-word){font-family:var(--sans)!important}.content-graphic>svg>text{font-size:14px;fill:var(--atlas-body)}
.content-legend{display:flex;flex-wrap:wrap;gap:5px 18px;font-size:14px;margin-bottom:12px}.content-legend i{display:inline-block;width:10px;height:10px;margin-right:5px}
.content-motion,.content-pair{display:grid;align-items:baseline;gap:12px;margin:12px 0}.content-motion{grid-template-columns:3.5em 1fr}.content-motion b,.content-pair b{font-size:14px;font-weight:500}.content-motion small{font-size:13px;line-height:1.55;color:var(--atlas-body)}.content-stacked{display:flex;height:12px;margin-bottom:4px}.content-pair{grid-template-columns:minmax(8em,1fr) 1.1fr 3.5em;font-size:14px}.content-pair i{display:block;height:8px;background:#585664}
.content-values summary{cursor:pointer;color:var(--atlas-muted);font-size:14px}.content-table-wrap{overflow-x:auto}.content-table-wrap table{width:100%;border-collapse:collapse;font-size:14px;text-align:left;font-variant-numeric:tabular-nums}.content-table-wrap td,.content-table-wrap th{border-bottom:1px solid var(--atlas-line);padding:6px 8px}
.content-matrix caption{text-align:left;font-size:14px;margin-bottom:10px;color:var(--atlas-body)}.content-matrix th,.content-matrix td{text-align:center}.content-record{padding:14px 0;border-top:1px solid var(--atlas-line);break-inside:avoid}.content-record .record-head{display:flex;align-items:center;gap:12px}.content-record .record-head span,.content-record small{font-size:14px;color:var(--atlas-muted)}.content-record .swatch{margin-left:auto;width:24px;height:9px}.content-record p{margin:5px 0}.content-print-plan{display:none}
@media screen and (min-width:900px){.content-tree>li{width:max-content}.content-tree{overflow-x:auto;padding-bottom:10px}.content-tree details[open]{display:flex;align-items:center}.content-tree ul{position:relative;border:0;padding:0 0 0 20px;margin-left:20px}.content-tree ul:before{content:"";position:absolute;top:50%;left:-20px;width:20px;border-top:1px solid var(--atlas-line)}.content-tree ul>li{padding:4px 0}.content-tree ul>li:before{left:-20px;width:16px;top:50%}.content-tree ul>li:after{content:"";position:absolute;left:-20px;top:0;bottom:0;border-left:1px solid var(--atlas-line)}.content-tree ul>li:first-child:after{top:50%}.content-tree ul>li:last-child:after{bottom:50%}.content-tree summary,.content-tree a{white-space:nowrap}}
.content-report{--report-accent:${chartColors.accent};--report-tint:#e9ecf7;--report-line:#cbd1e5}
.content-print-title,.content-print-brand{display:none}
.content-chart-flow,.content-record-flow{display:contents}
.content-tree{padding:12px 3px 16px}
.content-tree summary,.content-tree a{display:inline-flex;align-items:center;min-height:31px;padding:3px 11px;background:#eef0f8;color:#303956;border:1px solid var(--report-line);border-radius:7px;font-size:14px;text-decoration:none}
.content-tree a{background:#fff;color:var(--report-accent)}
.content-tree>li>details>summary{color:white;background:var(--report-accent);border-color:var(--report-accent)}
.content-tree summary:hover,.content-tree a:hover{box-shadow:0 1px 4px #30395624;color:var(--report-accent);background:#e1e5f4}
.content-tree>li>details>summary:hover{color:white;background:#404875}
.content-tree ul,.content-tree ul::before,.content-tree ul>li::after,.content-tree ul>li::before{border-color:var(--report-line)}
.content-motion small span,.content-legend span,.content-field,.content-pair b{display:inline-block;white-space:nowrap}
.content-motion small{display:flex;flex-wrap:wrap;gap:1px 12px}
.content-pair i{background:var(--report-accent)}
.content-ledger-section{grid-column:1/-1;justify-self:center;width:min(100%,1080px)}
.content-ledger-wrap{overflow-x:auto}
.content-ledger{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;text-align:left}
.content-ledger th,.content-ledger td{font-size:14px;line-height:1.48;padding:7px 6px;vertical-align:top;text-align:start}
.content-ledger thead{border-top:1.5px solid #30354a;border-bottom:1px solid #727990}
.content-ledger tbody tr{border-bottom:1px solid #dee1ed}
.content-ledger td:nth-child(2),.content-ledger td:nth-child(3),.content-ledger td:last-child,.content-ledger thead th{white-space:nowrap}
.content-ledger th:nth-child(3),.content-ledger td:nth-child(3){text-align:right}
.content-swatch{display:inline-block;width:.9em;height:.9em;margin-right:.4em;vertical-align:-.04em;border-radius:2px}
.content-section figcaption{margin:8px 0 0}
.content-evidence-table{width:100%;border-collapse:collapse;font-size:14px;line-height:1.45}.content-evidence-table td,.content-evidence-table th{text-align:left;vertical-align:top;padding:5px 7px}.content-evidence-table thead{border-top:1.4px solid #30354a;border-bottom:1px solid #727990}.content-evidence-table tbody tr{border-bottom:1px solid #dee1ed}.content-intervals td:first-child,.content-db td,.content-db th{white-space:nowrap;font-variant-numeric:tabular-nums}.content-db td,.content-db th{text-align:right}.content-intervals td:nth-child(2){white-space:nowrap}.content-intervals td:nth-child(3){width:33%}.content-db td:nth-child(3n+1){border-left:1px solid #dce0eb}
@page{@bottom-center{content:counter(page);font:8pt Georgia,serif;color:#666}size:A4;margin:15mm 15mm 16mm}
@media print{
.content-report{background:white;color:#191919;font:9.5pt/1.4 "Songti SC","Noto Serif CJK SC",SimSun,serif}
.content-report *{print-color-adjust:exact;-webkit-print-color-adjust:exact}
.content-report .site-header,.content-report .toc-desktop,.content-report .toc-mobile,.content-report .skip,.content-report .site-footer,.content-report .atlas-scrollbar,.content-report [data-atlas-scrollbar],.content-report .content-screen-intro,.content-report .content-tree,.content-report .content-values{display:none!important}
.content-report main,.content-report .article{display:block;width:100%;max-width:none;margin:0;padding:0}
.content-intro{display:block;width:100%;max-width:none;margin:0 0 3mm;padding:0;border-top:1pt solid #30354a}
.content-intro .title-row{position:relative;display:flex;flex-direction:column-reverse;align-items:flex-start;gap:2mm;padding:3mm 0 2mm;border-bottom:.4pt solid #9598a5}
.content-intro h1{max-width:calc(100% - 28mm);font:700 21pt/1.18 "Songti SC",SimSun,serif;letter-spacing:0;color:#16171b;overflow-wrap:anywhere}
.content-print-title{display:inline;margin-left:.35em;font-size:.79em}
.content-print-brand{display:block;position:absolute;right:0;top:4mm;width:20mm;height:auto}
.content-intro .meta{width:100%;max-width:none}
.content-intro .content-facts{display:flex;flex-wrap:wrap;align-items:baseline;gap:1mm 5mm;margin:0}
.content-field dt,.content-field dd{display:inline;color:#363944;font:8.5pt/1.4 "Songti SC",SimSun,serif}.content-field dt{margin-right:1mm}
.content-section{display:block;width:auto;max-width:none;padding:0;margin:0 0 3mm;color:#202020;font:9pt/1.42 "Songti SC",SimSun,serif}
.content-section h2{font:700 12.2pt/1.25 "Songti SC",SimSun,serif;margin:2mm 0 1.4mm;break-after:avoid}
.content-section h3{font:700 10pt/1.35 "Songti SC",SimSun,serif;margin:2mm 0 1mm;break-after:avoid}
.content-report .content-chart-section h3:has(+figure){display:none}
.content-print-plan{display:table;width:auto;border-collapse:collapse;font-size:8pt;margin:0 0 2mm}
.content-print-plan th,.content-print-plan td{padding:.8mm 2mm .8mm 0;vertical-align:top;text-align:left}
.content-print-plan th{white-space:nowrap;color:#343951}
.content-print-plan span{display:inline-block;padding:0 1.3mm;background:#eef0f8;border-radius:1mm;margin:0 .6mm .6mm 0}
.content-print-plan b{font-weight:600;color:var(--report-accent)}
.content-chart-flow,.content-record-flow{display:block;column-count:2;column-gap:6mm}
.content-chart-section:has(.content-matrix),.content-chart-section:has(.content-graphic>.content-table-wrap th:nth-child(7)){column-span:all}
.content-section figure{display:flex;flex-direction:column;margin:0 0 2mm;break-inside:avoid}
.content-section figure svg{width:100%;height:auto;max-height:60mm}
.content-section figcaption{font:8.4pt/1.35 "Songti SC",SimSun,serif;color:#343434;margin:1mm 0 0}
.content-section figcaption b{color:#191919;margin-right:1mm}
.content-section figure:has(.content-matrix) figcaption{order:-1;margin:0 0 1mm}
.content-legend{gap:.4mm 2mm;font-size:8pt;margin:0 0 1mm}
.content-motion,.content-pair{gap:1.5mm;margin:1mm 0;align-items:center}
.content-motion{grid-template-columns:2.3em minmax(0,1fr)}
.content-motion b,.content-pair b{font:600 8pt/1.25 "Songti SC",SimSun,serif}
.content-motion small{font:7.8pt/1.3 "Songti SC",SimSun,serif;gap:0 1.7mm}
.content-stacked{height:2.4mm;margin-bottom:.6mm}
.content-pair{grid-template-columns:minmax(0,max-content) minmax(12mm,1fr) 7mm;font-size:8pt}
.content-pair i{height:1.8mm}.content-pair b{text-align:right}
.content-report .content-graphic:has(.content-pair){display:grid;grid-template-columns:minmax(0,max-content) minmax(14mm,1fr) 7mm;gap:.6mm 1.5mm}
.content-graphic .content-pair{display:contents}
.content-section p,.content-observation,.content-record p{font:9pt/1.43 "Songti SC",SimSun,serif;text-align:justify;orphans:2;widows:2;color:#222}
.content-record{padding:1.2mm 0;line-height:1.4;border-color:#ced1d8}
.content-record .record-head{gap:1.4mm;line-height:1.3}
.content-record p{margin:.45mm 0}
.content-record small,.content-record .record-head span{font:8pt/1.3 "Songti SC",SimSun,serif;color:#444}
.content-ledger-section{display:block;width:100%;margin:3mm 0}
.content-ledger-wrap,.content-table-wrap{overflow:visible}
.content-evidence-table td,.content-evidence-table th{font-size:8pt;line-height:1.3;padding:.8mm 1.3mm}.content-evidence-table tr{break-inside:avoid}.content-evidence-table tbody tr{border:0}.content-evidence-table tbody tr:nth-child(5n){border-bottom:.3pt solid #d9dbe3}.content-evidence-table thead,.content-ledger thead,.content-table-wrap thead{display:table-header-group}
.content-ledger tr,.content-table-wrap tr{break-inside:avoid}
.content-ledger td,.content-ledger th,.content-table-wrap th,.content-table-wrap td{font-size:8pt;line-height:1.34;padding:1mm 1.2mm;border:0}
.content-ledger th{font-weight:600}
.content-ledger td:nth-child(4){width:31%}.content-ledger td:nth-child(5){width:20%}
.content-ledger tbody tr{border:0}.content-ledger tbody tr:nth-child(5n){border-bottom:.3pt solid #d9dbe3}
.content-ledger td,.content-evidence-table td,.content-record p,.content-record small{font-family:"PingFang SC","Microsoft YaHei",var(--sans)}
.content-ledger tbody,.content-table-wrap tbody{border-bottom:.7pt solid #606475}
.content-matrix caption{font-size:8pt;margin-bottom:1mm}
.content-matrix td,.content-matrix th{white-space:nowrap}
.content-frames small{font-size:8pt}
}
`;

// Use the same pixel grid, start-time field and easing curve as the workbench logo.
export function animateWordmark() {
    const logo = document.querySelector('.content-wordmark');
    const img = logo.querySelector('img'), surface = logo.querySelector('canvas');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    img.decode().then(() => {
        const bounds = img.getBoundingClientRect(), ratio = Math.min(3, window.devicePixelRatio || 1);
        const w = surface.width = Math.ceil(bounds.width * ratio), h = surface.height = Math.ceil(bounds.height * ratio);
        if (!w || !h) return;
        const ctx = surface.getContext('2d', {willReadFrequently:true});
        ctx.drawImage(img, 0, 0, w, h);
        const pixels = ctx.getImageData(0,0,w,h), marks = [], block = Math.round(ratio);
        for (let p = 0; p < w*h; p++) {
            const index = p*4+3, alpha = pixels.data[index];
            if (!alpha) continue;
            const x = Math.floor((p%w)/block), y = Math.floor(p/w/block);
            const mix = Math.imul(x ^ Math.imul(y+1,0x9e3779b1),0x85ebca6b);
            marks.push([index,alpha,36+x/(w/block)*235+y/(h/block)*38+((mix^(mix>>>13))>>>0)/0x100000000*464]);
            pixels.data[index] = 0;
        }
        ctx.putImageData(pixels,0,0);
        img.style.opacity = '0';
        const start = performance.now();
        function paint(now) {
            const elapsed = now-start;
            if (elapsed >= 960) { img.style.opacity = '1'; surface.hidden = true; return; }
            for (const [index,alpha,delay] of marks) {
                const progress = Math.max(0,Math.min(1,(elapsed-delay)/163));
                pixels.data[index] = alpha*progress*(2-progress);
            }
            ctx.putImageData(pixels,0,0);
            requestAnimationFrame(paint);
        }
        requestAnimationFrame(paint);
    }).catch(()=>{ img.style.opacity='1'; surface.hidden=true; });
}
