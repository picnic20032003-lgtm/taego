// 시작: 제목 화면은 바로 쓸 수 있고, 섬은 뒤에서 준비된다
import { Game } from './game.js';
const $ = s => document.querySelector(s), fail = m => { const e = $('#err'); e.hidden = false; e.textContent = m; };
addEventListener('error', e => { if (e.message) console.error(e.message, e.filename, e.lineno); });
(async () => {
  try {
    const g = window.game = new Game(); g.showFps = location.hash === '#fps'; const bar = $('#bar u'), msg = $('#msg'); await g.boot($('#c'), (k, t) => { bar.style.width = k * 100 + '%'; msg.textContent = `${t} ${Math.round(k * 100)}%`; }); g.ui.saveLabel(); document.body.dataset.s = 'title'; const w = window.__want; window.__want = null; if (w) { document.body.classList.remove('wait'); $('#' + w).click(); }
  } catch (e) { console.error(e); fail('게임을 불러오지 못했습니다: ' + (e?.message || e) + ' 새로고침해 주세요.'); }
})();
if ('serviceWorker' in navigator && globalThis.__ASSETS) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
