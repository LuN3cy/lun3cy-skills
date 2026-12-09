// Cover media is embedded so the shared report remains readable offline.
export const reportCoverStyle = `
.content-report-cover{margin:0}
.content-report-cover .hero-art{width:100%;margin:0;aspect-ratio:2.35/1;overflow:hidden}
.content-report-cover img{display:block;width:100%;height:100%;object-fit:cover}
.content-report-cover figcaption{margin:7px 0 0;font:13px/1.45 var(--sans);color:var(--atlas-muted)}
@media print{
  .content-report-cover{width:100%;margin:1.5mm 0 3mm;break-inside:avoid}
  .content-report-cover .hero-art{aspect-ratio:2.35/1;max-height:none;border-radius:0}
  .content-report-cover img{border-radius:0}
  .content-report-cover figcaption{font-size:8pt;color:#444}
}`;
const embeddedImage = src => typeof src === 'string' && src.length < 8_000_000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src);
const escape = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clock = s => {
  const ticks=Math.round(s*100);
  return Math.floor(ticks/6000)+':'+((ticks%6000)/100).toFixed(2).padStart(5,'0');
};
export function renderReportCover(film) {
  const cover=film.reportCover;
  if (!cover || !embeddedImage(cover.src)) return '';
  const shot=Number.isInteger(cover.shotId) ? '镜 '+cover.shotId : '';
  const time=Number.isFinite(cover.time) && cover.time>=0 ? (cover.exactTime ? '' : '约 ')+clock(cover.time) : '';
  const caption=['《'+film.title+'》',shot,time,cover.origin==='project'?'项目留存静帧':'原片静帧'].filter(Boolean).join(' · ');
  return '<figure class="content-report-cover"><div class="hero-art"><img class="hero-image" src="'+cover.src+'" width="1504" height="640" decoding="async" alt="'+escape(cover.description || caption)+'"></div><figcaption>'+escape(caption)+'</figcaption></figure>';
}
