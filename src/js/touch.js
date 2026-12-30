// 휴대폰·태블릿 조작(가로 전용): 닿은 곳에 생기는 조이스틱 + 떨림 없는 시점 밀기 + 상황에 맞는 버튼
import { ICON } from './icons.js';
import { WEAPONS } from './data.js';
import { clamp, VP, px, loc } from './util.js';
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
/* 버튼 자리: 오른쪽 아래 모서리에서 [가로, 세로, 지름]. 엄지가 도는 호를 따라 놓았다 */
const POS = { fire: [78, 92, 84], jump: [176, 62, 62], roll: [166, 138, 54], aim: [100, 184, 54], gun: [34, 176, 48], cam: [240, 114, 50], low: [244, 48, 48], rel: [36, 236, 46] };
const R = 56, RUN = R * 1.26, LOCK = 118; // 조이스틱 반지름, 달리기 시작 거리, 달리기 고정 거리(px)
export class Touch {
  constructor(g) {
    this.g = g; const Q = this.root = document.getElementById('touch'); Q.hidden = false; Q.innerHTML = '<div id="look"></div><div id="stick"></div><div id="sg"><i></i><u></u></div>'; [this.look, this.stick, this.base] = Q.children; this.knob = this.base.children[0]; this.lk = this.base.children[1]; this.lk.innerHTML = ICON.lock || ICON.up || ''; this.v = { x: 0, y: 0 }; this.B = {}; this.ax = this.ay = this.ix = this.iy = 0; this.t = 0; this.tl = performance.now(); this.lookT = 0; this.use_ = null;
    this.joy(); this.drag(this.look);
    for (const k in POS) { const b = this.B[k] = el('button', 'tb k-' + k + (k === 'fire' ? ' main' : '')), [x, y, d] = POS[k]; b.style.cssText = `--x:${x};--y:${y};--d:${d}`; Q.append(b); this.press(b, k); if (k === 'fire' || k === 'aim') this.drag(b, true); }
    const U = this.useB = el('button'); U.id = 'use'; U.hidden = true; Q.append(U); this.hold(U);
    const tq = el('div'); tq.id = 'tq'; for (const [k, i, n] of [['med', 'med', '구급약'], ['food', 'berry', '먹을 것'], ['bomb', 'bomb', '폭약'], ['tank', 'tank', '공기통']]) { const b = this.B[k] = el('button', 'tb', ICON[i] + '<small></small>'); b.setAttribute('aria-label', n); this.tap(b, () => g.use(k)); tq.append(b); } Q.append(tq);
    const tt = el('div'); tt.id = 'tt'; for (const [k, i, n, f] of [['book', 'book', '조사 일지', () => g.ui.toggle('book')], ['bag', 'bag', '가방', () => g.ui.toggle('bag')], ['chat', 'chat', '대화', () => g.ui.openChat()], ['menu', 'pause', '일시 정지', () => g.pause()]]) { const b = this.B[k] = el('button', 'tb', ICON[i]); b.setAttribute('aria-label', n); this.tap(b, f); tt.append(b); } Q.append(tt);
    this.zoomer(); this.pinch();
    Q.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // 가장자리 쓸기로 뒤로 가기·돋보기 막기
    document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); }); document.addEventListener('dblclick', e => e.preventDefault()); this.sync(true); this.wake(); addEventListener('blur', () => this.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
  }
  /* 화면이 꺼지지 않게 */
  async wake() { const f = async () => { try { if (document.visibilityState === 'visible') this.wl = await navigator.wakeLock?.request('screen'); } catch { } }; document.addEventListener('visibilitychange', f); f(); }
  /* 안드로이드: 전체 화면 + 가로 고정. 아이폰은 이 기능이 없어 화면 자체를 눕혀 그린다(index.html) */
  full() { try { const d = document.documentElement, L = () => screen.orientation?.lock?.('landscape')?.catch?.(() => { }); if (!document.fullscreenElement && d.requestFullscreen && !matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches) d.requestFullscreen({ navigationUI: 'hide' }).then(L).catch(() => { }); else L(); } catch { } }
  /* ── 조이스틱 ── */
  joy() {
    const Z = this.stick, S = this.base; let id = null, bx = 0, by = 0, sy = 0; const rest = () => { S.className = this.lock ? 'lock' : ''; S.style.transform = ''; this.knob.style.transform = this.lock ? `translate(0,${-R * .8}px)` : ''; };
    const put = (x, y) => {
      let dx = x - bx, dy = y - by, d = Math.hypot(dx, dy); const up = -dy > Math.abs(dx); if (d > R * 1.5 && !up) { const k = (d - R * 1.5) / d; bx += dx * k; by += dy * k; dx = x - bx; dy = y - by; d = R * 1.5; } // 옆·뒤로 멀리 밀면 바닥이 따라온다
      const m = clamp((d - 7) / (R * .86 - 7), 0, 1); this.v.x = d ? dx / d * m : 0; this.v.y = d ? -dy / d * m : 0; this.run = this.run ? d > R * 1.04 : d > RUN; this.near = this.run && sy - y > LOCK && -dy > Math.abs(dx) * 1.2; const q = Math.min(d, R) / (d || 1);
      S.className = 'on' + (this.run ? ' run' : '') + (this.near ? ' near' : ''); S.style.transform = `translate(${bx}px,${by}px)`; this.knob.style.transform = `translate(${dx * q}px,${dy * q}px)`;
    };
    Z.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; Z.setPointerCapture?.(id); this.lock = false; this.latch = 0; const [x, y] = px(e); bx = Math.max(x, R + 14); by = clamp(y, R + 14, VP.h - R - 10); sy = y; this.run = false; put(x, y); this.g.audio.wake?.(); });
    Z.addEventListener('pointermove', e => { if (e.pointerId === id) put(...px(e)); });
    const up = e => { if (e.pointerId !== id) return; id = null; this.lock = this.near && e.type === 'pointerup'; if (this.lock) navigator.vibrate?.(14); this.v.x = 0; this.v.y = this.lock ? 1 : 0; this.run = this.lock; this.near = false; rest(); }; Z.addEventListener('pointerup', up); Z.addEventListener('pointercancel', up); this.rest = () => { id = null; this.lock = this.run = this.near = false; this.v.x = this.v.y = 0; rest(); };
  }
  /* ── 시점: 손가락 1px = 0.26도. 빠르게 밀 때만 조금 더 돌고, 떼면 살짝 미끄러지며 멈춘다 ── */
  drag(e, btn) {
    let id = null, x = 0, y = 0, t = 0, vx = 0, vy = 0; e.addEventListener('pointerdown', v => { if (id !== null) return; if (!btn) v.preventDefault(); id = v.pointerId;[x, y] = px(v); t = v.timeStamp; vx = vy = 0; this.ix = this.iy = 0; e.setPointerCapture?.(id); this.g.audio.wake?.(); });
    e.addEventListener('pointermove', v => { if (v.pointerId !== id || this.pinching) return; const [X, Y] = px(v), dx = X - x, dy = Y - y, dt = Math.max(1, v.timeStamp - t); x = X; y = Y; t = v.timeStamp; const s = Math.hypot(dx, dy) / dt, k = (btn ? 1.9 : 2.15) * (1 + clamp((s - .7) * .5, 0, .5)); this.ax += dx * k; this.ay += dy * k * .8; const q = Math.min(1, dt / 40); vx += (dx * k / dt - vx) * q; vy += (dy * k * .8 / dt - vy) * q; this.lookT = performance.now(); });
    const up = v => { if (v.pointerId !== id) return; id = null; if (v.type === 'pointerup' && v.timeStamp - t < 45 && Math.hypot(vx, vy) > .5) { this.ix = clamp(vx, -3, 3); this.iy = clamp(vy, -2, 2); } }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
  }
  /* 두 손가락: 사진기는 확대, 평소에는 카메라 거리 */
  pinch() { const T = new Map(), L = this.look; let d0 = 0; L.addEventListener('pointerdown', e => { T.set(e.pointerId, px(e)); this.pinching = T.size > 1; d0 = 0; }); const up = e => { T.delete(e.pointerId); d0 = 0; this.pinching = T.size > 1; }; L.addEventListener('pointerup', up); L.addEventListener('pointercancel', up); L.addEventListener('pointermove', e => { if (!T.has(e.pointerId)) return; T.set(e.pointerId, px(e)); if (T.size !== 2) return; const [a, b] = [...T.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), X = this.g.explore, C = this.g.player.cam; if (d0) { if (X.scope) { X.fov = clamp(X.fov * d0 / d, 4, 58); this.zset(); } else C.dist = clamp(C.dist * d0 / d, 1.6, 8); } d0 = d; }); }
  zoomer() { const z = this.zoom = el('div', '', '<i></i>'); z.id = 'zoom'; z.setAttribute('role', 'slider'); z.setAttribute('aria-label', '확대'); let id = null; const f = e => { const [, y] = loc(e, z), h = z.offsetHeight; this.g.explore.fov = 58 * Math.pow(4 / 58, clamp(1 - (y - 14) / (h - 28), 0, 1)); this.zset(); }; z.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; z.setPointerCapture?.(id); f(e); }); z.addEventListener('pointermove', e => { if (e.pointerId === id) f(e); }); z.addEventListener('pointerup', () => { id = null; }); z.addEventListener('pointercancel', () => { id = null; }); this.root.append(z); }
  zset() { this.zoom.style.setProperty('--v', Math.log(this.g.explore.fov / 58) / Math.log(4 / 58)); }
  tap(b, f) { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('dn'); navigator.vibrate?.(6); }); b.addEventListener('pointerup', e => { if (b.classList.contains('dn')) { b.classList.remove('dn'); f(); } }); b.addEventListener('pointercancel', () => b.classList.remove('dn')); b.addEventListener('click', e => { if (e.detail === 0) f(); }); }
  /* 손 버튼: 한 번 톡 치면 끝까지 알아서 진행한다(누르고 있어도 된다) */
  hold(b) { const K = this.g.inp; let id = null, t = 0; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (this.latch) { this.latch = 0; K.k.KeyE = 0; return; } id = e.pointerId; t = performance.now(); b.classList.add('dn'); b.setPointerCapture?.(id); K.k.KeyE = 1; K.hit.KeyE = 1; navigator.vibrate?.(6); }); const up = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('dn'); if (this.useH && e.type === 'pointerup' && performance.now() - t < 700 && !this.useB.hidden) this.latch = performance.now() + 2800; else K.k.KeyE = 0; }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); }
  /* 버튼별 동작은 지금 상태(mode)에 따라 달라진다 */
  press(b, k) { const K = this.g.inp; let c = null; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const a = this.act?.[k]; if (!a) return; b.classList.add('dn'); navigator.vibrate?.(6); b.setPointerCapture?.(e.pointerId); if (a.f) { a.f(); return; } c = a.c; if (c === 'M0') { K.mb[0] = 1; K.mhit[0] = 1; } else if (c === 'M2') { K.mb[2] = K.mb[2] ? 0 : 1; K.mhit[2] = 1; b.classList.toggle('sel', !!K.mb[2]); c = null; } else if (a.tog) { K.k[c] = K.k[c] ? 0 : 1; b.classList.toggle('sel', !!K.k[c]); c = null; } else { K.k[c] = 1; K.hit[c] = 1; } }); const up = () => { b.classList.remove('dn'); if (c === 'M0') K.mb[0] = 0; else if (c) K.k[c] = 0; c = null; }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); }
  clear() { const K = this.g.inp; K.k = {}; K.mb = [0, 0, 0]; this.rest(); this.latch = 0; this.ax = this.ay = this.ix = this.iy = 0; for (const k in this.B) this.B[k].classList.remove('sel', 'dn'); }
  mode() { const g = this.g, P = g.player; return g.explore.scope ? 'cam' : P.veh ? 'car' : P.mount ? P.mount.sea ? 'msea' : P.mount.flying ? 'mfly' : 'mount' : P.climb ? 'climb' : P.gliding ? 'glide' : P.swim ? 'swim' : 'foot'; }
  /* 필요한 버튼만 보여 준다 */
  sync(force) {
    const g = this.g, P = g.player, K = g.inp, m = this.mode(); if (m !== this.m) { this.m = m; force = true; K.mb[2] = 0; K.k.KeyC = 0; K.mb[0] = 0; this.B.aim.classList.remove('sel'); this.B.low.classList.remove('sel'); if (m === 'cam') this.zset(); if (this.lock && (m === 'cam' || m === 'climb')) this.rest(); } const w = P.weapon, gun = P.w > 0 && P.w !== 3; const hv = (P.weapon.mag && P.mag[w.id] < w.mag && g.inv[w.ammo] > 0) ? 1 : 0; const key = m + P.w + hv + (P.mount && !P.mount.sp.flyer ? 0 : 1); if (force || key !== this.key) {
      this.key = key; const A = this.act = {}; const D = (k, i, n, a) => { A[k] = { i, n, ...a }; }; const next = () => { const L = [0, ...g.loot.guns(), 2, ...(g.loot.has('hook') ? [3] : [])]; P.setWeapon(L[(L.indexOf(P.w) + 1) % L.length]); };
      if (m === 'foot' || m === 'swim') { D('fire', P.w ? w.ico : 'axe', '공격', { c: 'M0' }); D('gun', 'swap', '도구 바꾸기', { f: next }); if (gun) D('aim', 'aim', '조준', { c: 'M2' }); if (hv) D('rel', 'reload', '장전', { c: 'KeyR' }); D('cam', 'cam', '사진기', { c: 'KeyZ' }); if (m === 'foot') { D('jump', 'jump', '점프·활강', { c: 'Space' }); D('roll', 'roll', '구르기', { c: 'KeyQ' }); D('low', 'crouch', '앉기', { c: 'KeyC', tog: true }); } else { D('jump', 'up', '올라가기', { c: 'Space' }); D('low', 'down', '내려가기', { c: 'KeyC' }); } }
      else if (m === 'mount' || m === 'mfly' || m === 'msea') { D('fire', 'bite', '공격', { c: 'M0' }); D('roll', 'skill', '고유 기술', { c: 'KeyQ' }); D('cam', 'cam', '사진기', { c: 'KeyZ' }); D('jump', P.mount.sp.flyer || m === 'msea' ? 'up' : 'jump', '위로', { c: 'Space' }); if (m !== 'mount') D('low', 'down', '아래로', { c: 'KeyC' }); }
      else if (m === 'car') { D('fire', 'boost', '가속', { c: 'ShiftLeft' }); D('jump', 'brake', '브레이크', { c: 'Space' }); D('roll', 'horn', '경적', { c: 'KeyH' }); D('aim', 'light', '전조등', { c: 'KeyL' }); D('low', 'reload', '바로 세우기', { c: 'KeyR' }); }
      else if (m === 'glide') { D('jump', 'x', '날개 접기', { c: 'Space' }); D('cam', 'cam', '사진기', { c: 'KeyZ' }); } else if (m === 'climb') D('jump', 'jump', '뛰어내리기', { c: 'Space' }); else if (m === 'cam') { D('fire', 'cam', '촬영', { c: 'M0' }); D('jump', 'x', '사진기 넣기', { c: 'KeyZ' }); D('roll', 'pin', '지도에 표시', { f: () => g.explore.pinHere() }); D('low', 'crouch', '앉기', { c: 'KeyC', tog: true }); }
      for (const k in POS) { const b = this.B[k], a = A[k]; b.hidden = !a; if (a && b._i !== a.i) { b._i = a.i; b.innerHTML = ICON[a.i]; } if (a) b.setAttribute('aria-label', a.n); } this.zoom.hidden = m !== 'cam';
    }
    for (const [k, n] of [['med', g.inv.med], ['food', g.inv.can + g.inv.berry], ['bomb', g.inv.bomb], ['tank', g.inv.tank]]) { const b = this.B[k], h = m === 'cam' || !n || k === 'bomb' && m !== 'foot' && m !== 'mount' || k === 'tank' && m !== 'swim' || k === 'med' && P.hp > P.maxHp * .92 || k === 'food' && P.food > 80 && P.water > 80; if (b.hidden !== h) b.hidden = h; if (b._n !== n) { b._n = n; b.lastChild.textContent = n; } }
    if (this.B.chat.hidden === g.net.on) this.B.chat.hidden = !g.net.on;
  }
  use(t, k, q, kind, hold) { const U = this.useB; if (!t) { if (!U.hidden) { U.hidden = true; this.use_ = null; this.latch = 0; if (this.g.inp.k.KeyE) this.g.inp.k.KeyE = 0; } return; } if (this.use_ !== t) { if (this.latch) { this.latch = 0; this.g.inp.k.KeyE = 0; } this.use_ = t; U.hidden = false; U.className = q ? 'q' : ''; U.innerHTML = `${ICON[{ feed: 'heart', ride: 'friend', loot: 'chest', meat: 'meat', car: 'car', fix: 'wrench', off: 'off', rest: 'rest', berry: 'berry', water: 'water', look: 'search' }[kind] || 'hand']}<span></span>`; U.lastChild.textContent = t; } this.useH = hold; k ||= 0; if (this.latch && (this.uk || 0) - k > .4 && kind !== 'water') { this.latch = 0; this.g.inp.k.KeyE = 0; } if (k !== this.uk) { this.uk = k; U.style.setProperty('--k', k.toFixed(3)); } }
  badge(v) { this.B.book.classList.toggle('new', v); }
  /* 입력 합치기 */
  mix(o) {
    const n = performance.now(), dt = clamp((n - this.tl) / 1000, .001, .05); this.tl = n; const v = this.v, m = this.m, K = this.g.inp; let x = v.x, z = v.y; if (m === 'car') { x = Math.sign(x) * Math.pow(Math.abs(x), 1.2); if (Math.abs(z) > .2) z = Math.sign(z) * Math.min(1, .25 + Math.abs(z)); } // 차: 옆으로 꺾어도 속도가 죽지 않게
    o.x = clamp(o.x + x, -1, 1); o.z = clamp(o.z + z, -1, 1); if (this.run) o.run = true;
    if (this.latch && (n > this.latch || Math.hypot(v.x, v.y) > .35)) { this.latch = 0; K.k.KeyE = 0; }
    const f = 1 - Math.exp(-dt / .012); let dx = this.ax * f, dy = this.ay * f; this.ax -= dx; this.ay -= dy; if (this.ix || this.iy) { dx += this.ix * dt * 1000; dy += this.iy * dt * 1000; const q = Math.exp(-dt / .075); this.ix *= q; this.iy *= q; if (Math.hypot(this.ix, this.iy) < .03) this.ix = this.iy = 0; } o.dx += dx; o.dy += dy;
    // 옆으로 걸으면 시점이 천천히 그쪽을 본다(오른손을 쉬어도 된다)
    if (this.g.set.acam !== false && (m === 'foot' || m === 'swim' || m === 'mount') && !K.mb[2] && n - this.lookT > 450 && v.y > -.35) { const a = Math.min(1, (n - this.lookT - 450) / 600); if (Math.abs(v.x) > .12) o.dx += v.x * a * (this.run ? .8 : .5) * dt / (.0021 * this.g.set.sens); }
    if (n > this.t) { this.t = n + 120; this.sync(); const q = this.g.player.mount; const c = !!q && (q.skCd || 0) > 0; if (c !== this.cool) { this.cool = c; this.B.roll.classList.toggle('cool', c); } } return o;
  }
}
