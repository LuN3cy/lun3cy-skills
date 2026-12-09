// Print composition for both the workbench's print action and the packaged PDF.
export function paperSummary(film, tracks, figureCount, esc, clock) {
    const soundCount = Object.values(film.audioTracks ?? {}).reduce((n,items)=>n+items.length,0);
    const sentence = '原片时长 '+clock(film.source.duration)+'，共 '+film.shots.length+' 个镜头。'+
        '本次方案收录 '+tracks.length+' 条轨道，按计量与解释两个层次整理'+(figureCount?'，共绘制 '+figureCount+' 幅图':'')+'。'+
        (soundCount?'原始声音记录共 '+soundCount+' 条，按对白、音效、环境音和背景音乐归类。':'')+
        '各图使用所选分析范围，附录保留原片时码，供逐镜核查。';
    return '<div class="paper-abstract"><h2>摘要</h2><p>'+esc(sentence)+'</p></div>';
}

export const paperStyle = `
.paper-abstract{display:none}
@media print{
 @page{size:A4;margin:17mm 18mm 16mm;
   @top-left{content:"CineViz";font:9pt Georgia,serif;color:#414457}
   @top-right{content:"计量电影分析";font:8pt "Songti SC",serif;color:#414457}
   @bottom-center{content:counter(page);font:8pt Georgia,serif}
 }
 @page:first{@top-left{content:none}@top-right{content:none}}
 body.content-report{--paper-serif:"Songti SC","Noto Serif CJK SC",SimSun,serif;--paper-rule:#393c48}
 .content-report .content-intro{border-top:1.4pt solid var(--paper-rule);margin:0 0 3mm}
 .content-report .content-intro .title-row{padding:4mm 0 3mm;gap:2mm;border-bottom:.55pt solid var(--paper-rule)}
 .content-report .content-intro h1{font:700 24pt/1.2 var(--paper-serif);margin:0}
 .content-report .content-print-title{font:inherit}
 .content-report .paper-front{display:grid;grid-template-columns:1.05fr 1fr;gap:7mm;align-items:start;margin:4mm 0 2mm}
 .content-report .paper-front:not(:has(figure)){display:block}
 .content-report .paper-abstract{display:block}
 .content-report .paper-abstract h2{font:700 10pt/1.3 var(--paper-serif);margin:0 0 1.3mm}
 .content-report .paper-abstract p{font:9pt/1.65 var(--paper-serif);text-align:justify;color:#24242a;margin:0;max-width:none}
 .content-report .paper-front figure{margin:0}.content-report .paper-front figcaption{font:7.5pt/1.3 var(--paper-serif);margin:1mm 0 0}
 .content-report .content-section h2{counter-increment:paper-section;font:700 14pt/1.25 var(--paper-serif);margin:4mm 0 2.5mm;border-top:.65pt solid var(--paper-rule);padding-top:2mm}
 .content-report .content-section h2:before{content:counter(paper-section) ". ";font-family:Georgia,serif}
 .content-report .article{counter-reset:paper-section}
 .content-report .content-print-plan{width:100%;table-layout:auto;border-block:.8pt solid var(--paper-rule)}
 .content-report .content-print-plan tr+tr{border-top:.3pt solid #c0c2c7}
 .content-report .content-print-plan th,.content-report .content-print-plan td{font:8pt/1.48 var(--paper-serif);padding:1mm 1.6mm 1mm 0}
 .content-report .content-print-plan th{font-weight:700;white-space:nowrap}
 .content-report .content-print-plan span{display:inline;background:none;padding:0;margin:0;border:0}
 .content-report .content-print-plan span+span:before{content:"　"}
 .content-report .content-print-plan b{color:#202128}
 .paper-flow{column-count:2;column-gap:6mm;column-fill:balance}
 .paper-flow .report-track{display:block;margin:0 0 3mm;break-inside:auto}
 .paper-flow .report-track>h3{font:700 10pt/1.4 var(--paper-serif);margin:0 0 1mm;break-after:avoid}
 .paper-flow .report-panel{margin:0 0 3mm;break-inside:avoid}
 .paper-flow .report-panel figure{display:block;margin:0}
 .paper-flow .content-graphic{min-width:0}
 .paper-flow figure figcaption{font:8pt/1.45 var(--paper-serif);text-align:left;margin:1.2mm 0 0}
 .paper-flow .report-track:has(.rl),.paper-flow .report-panel:has(.content-frames){column-span:all}
 .paper-flow .report-track:has(.rl) .report-panel{max-width:100%}
 .paper-flow figure svg{width:100%;height:auto;max-height:62mm}
 .paper-flow .content-graphic svg text{font-weight:400}
 .paper-flow .rl-note{font:8pt/1.45 var(--paper-serif);margin:1mm 0}
 .content-report .content-ledger-section:has(#record-appendix){break-before:page}
 .content-report .report-record{break-inside:auto}
 .content-report .report-record>strong{font:700 10pt/1.4 var(--paper-serif);margin:3mm 0 1.5mm}
 .content-report .report-record:has(>.paper-short-table){column-count:2;column-gap:6mm}
 .content-report .report-record:has(>.paper-short-table)>strong{column-span:all}
 .content-report .report-record table{width:100%;border-collapse:collapse;border-block:.8pt solid var(--paper-rule)}
 .content-report .report-record thead{display:table-header-group;border-bottom:.55pt solid var(--paper-rule)}
 .content-report .report-record td,.content-report .report-record th{font:8pt/1.38 var(--paper-serif);padding:.9mm 1.3mm;vertical-align:top}
 .content-report .report-record th{font-weight:600}
 .content-report .report-record tr{break-inside:avoid}
}
`;
