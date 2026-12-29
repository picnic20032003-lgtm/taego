// 조사 일지: 사진기로 기록 → 가까이서 관찰 → 특별한 행동 목격. 오늘의 조사 목표와 본부 보급까지
import * as THREE from 'three';
import { SPECIES } from './species.js';
import { roll } from './data.js';
import { clamp, angd } from './util.js';
const V = () => new THREE.Vector3(), _a = V(), _b = V(), _c = V();
/* g: 무리, r: 실제 기록(시대·크기·발견지), n: 현장 소견, a: 가까이서 알게 된 것, b: 특별한 행동 */
export const BOOK = {
  ovi: { g: '초식', r: '백악기 후기 · 약 2m · 몽골', n: '깃털이 풍성한 작은 이웃. 낯선 사람을 겁내지 않는다', a: '열매 한 번이면 마음을 연다. 화석에서는 알을 품은 자세로 발견되었다', b: ['보물 찾기', '친구가 되면 근처의 버려진 짐을 냄새로 찾아 준다'] },
  compy: { g: '육식', r: '쥐라기 후기 · 약 1m · 유럽', n: '떼로 따라다니는 장난꾸러기. 물지는 않는다', a: '사람의 가방에 관심이 아주 많다', b: ['좀도둑', '고기나 열매를 훔쳐 달아난다'] },
  para: { g: '초식', r: '백악기 후기 · 약 9m · 북아메리카', n: '긴 볏으로 노래하듯 운다. 무리의 귀 역할을 한다', a: '볏 속은 비어 있어 소리를 울리는 관처럼 쓰인다', b: ['경고음', '맹수를 가장 먼저 알아채고 방향을 알려 준다'] },
  galli: { g: '초식', r: '백악기 후기 · 약 6m · 몽골', n: '섬에서 가장 빠른 다리', a: '이빨 없는 부리로 열매를 집어 먹는다', b: ['나란히 달리기', '차나 공룡을 타고 달리면 무리가 함께 달린다'] },
  iguan: { g: '초식', r: '백악기 전기 · 약 10m · 유럽', n: '엄지에 달린 가시로 스스로를 지킨다', a: '두 발과 네 발을 번갈아 쓰며 걷는다', b: ['무리 지키기', '작은 맹수가 다가오면 앞장서서 쫓아낸다'] },
  pachy: { g: '초식', r: '백악기 후기 · 약 4.5m · 북아메리카', n: '두꺼운 머리뼈로 힘을 겨룬다', a: '머리뼈 두께가 20cm를 넘는다', b: ['박치기 내기', '땅을 차고 달려든다. 구르기로 피하면 금세 친해진다'] },
  trike: { g: '초식', r: '백악기 후기 · 약 9m · 북아메리카', n: '세 개의 뿔을 가진 듬직한 수호자', a: '열매 세 번이면 등을 내어 준다', b: ['맞서기', '맹수가 보이면 도망치지 않고 뿔을 세운다'] },
  stego: { g: '초식', r: '쥐라기 후기 · 약 9m · 북아메리카', n: '등의 골판이 햇빛에 붉게 물든다', a: '앞이나 옆에서 다가가면 태평하다', b: ['꼬리 경고', '뒤에 서면 꼬리 가시를 휘두른다'] },
  anky: { g: '초식', r: '백악기 후기 · 약 8m · 북아메리카', n: '걸어 다니는 바위. 웬만한 일에는 꿈쩍하지 않는다', a: '눈꺼풀까지 갑옷으로 덮여 있다', b: ['느긋한 산책', '가만히 있으면 천천히 다가와 냄새를 맡는다'] },
  theri: { g: '초식', r: '백악기 후기 · 약 10m · 몽골', n: '무서운 낫발톱의 주인이지만 잎을 먹는다', a: '총을 집어넣고 다가가면 온순하다', b: ['총 노려보기', '총을 든 사람을 보면 발톱을 세워 경고한다'] },
  brachio: { g: '초식', r: '쥐라기 후기 · 약 22m · 북아메리카', n: '지나가면 땅이 울린다', a: '사람이 발밑에 있으면 걸음을 늦춘다', b: ['내려다보기', '가만히 있으면 먼저 다가와 고개를 숙인다'] },
  ptera: { g: '하늘', r: '백악기 후기 · 날개폭 약 6m · 북아메리카', n: '공룡이 아니라 하늘을 나는 파충류, 익룡이다', a: '고기를 건네면 하늘을 함께 날 수 있다', b: ['내려앉기', '고기를 들고 가만히 기다리면 곁에 내려온다'] },
  quetz: { g: '하늘', r: '백악기 후기 · 날개폭 약 10m · 북아메리카', n: '날개를 펴면 작은 비행기만 하다', a: '땅에서는 네 발로 걷는다', b: ['내려앉기', '고기를 들고 가만히 기다리면 곁에 내려온다'] },
  raptor: { g: '육식', r: '백악기 전기 · 약 6m · 북아메리카', n: '낮에는 거리를 두고 지켜보고 밤에는 사냥한다', a: '깃털로 덮여 있고 뒷발에 큰 갈고리발톱이 있다', b: ['에워싸기', '눈을 마주치면 물러서고, 등을 돌리면 다가온다'] },
  dilo: { g: '육식', r: '쥐라기 전기 · 약 7m · 북아메리카', n: '두 줄의 볏. 낮에는 겁이 많다', a: '화석에는 독의 흔적이 없다. 이 섬의 무리는 다르다', b: ['밤과 낮', '낮에는 달아나고 밤에는 독을 뱉는다'] },
  carno: { g: '육식', r: '백악기 후기 · 약 8m · 남아메리카', n: '눈 위의 두 뿔. 직선으로는 따를 자가 없다', a: '팔이 놀랄 만큼 짧다', b: ['헛돌진', '돌진이 빗나가면 한동안 어지러워한다. 마취탄이 두 배로 듣는다'] },
  allo: { g: '육식', r: '쥐라기 후기 · 약 9m · 북아메리카', n: '사람보다 큰 먹잇감에 관심이 있다', a: '멀찍이 있으면 먼저 덤비지 않는다', b: ['사냥', '초식 공룡 무리를 노리고 숨어 있다 덮친다'] },
  spino: { g: '육식', r: '백악기 · 약 14m · 북아프리카', n: '등의 돛. 물을 떠나지 않는다', a: '악어처럼 긴 주둥이로 물고기를 잡는다', b: ['물가의 주인', '물가에 들어온 것만 쫓는다. 언덕으로 오르면 포기한다'] },
  yuty: { g: '육식', r: '백악기 전기 · 약 9m · 중국', n: '눈 덮인 산의 깃털 폭군. 짝을 지어 산다', a: '화석에서 20cm에 이르는 깃털이 확인되었다', b: ['경고 포효', '영역에 들어서면 먼저 포효로 알린다. 물러나면 쫓지 않는다'] },
  rex: { g: '육식', r: '백악기 후기 · 약 12m · 북아메리카', n: '섬에서 가장 센 턱', a: '턱 힘은 뼈를 부술 정도였다', b: ['놓치기', '이 섬의 개체는 움직이지 않는 것을 보지 못한다'] },
  ichth: { g: '바다', r: '쥐라기 전기 · 약 3m · 유럽', n: '돌고래를 닮은 바다 파충류', a: '새끼를 낳는 모습 그대로 화석이 되었다', b: ['맴돌기', '헤엄치는 사람 곁을 빙글빙글 돈다'] },
  elas: { g: '바다', r: '백악기 후기 · 약 10m · 북아메리카', n: '몸길이의 절반이 넘는 목', a: '목뼈가 70개가 넘는다', b: ['맴돌기', '헤엄치는 사람을 호기심 어린 눈으로 살핀다'] },
  arche: { g: '바다', r: '백악기 후기 · 약 4m · 북아메리카', n: '지금까지 알려진 거북 가운데 가장 큰 축에 든다', a: '등은 뼈 갑옷보다 가죽에 가까웠을 것으로 본다', b: ['동행', '느긋하게 곁에서 함께 헤엄친다'] },
  mosa: { g: '바다', r: '백악기 후기 · 약 12m · 유럽', n: '바다의 지배자. 깊은 곳에서 솟아오른다', a: '공룡보다 도마뱀이나 뱀과 가까운 친척이다', b: ['추격', '물속에서 사람을 발견하면 곧장 다가온다'] },
  dunk: { g: '바다', r: '데본기 후기 · 약 4m · 북아메리카', n: '이빨 대신 칼날 같은 뼈로 문다', a: '공룡보다 1억 년 넘게 먼저 살았다', b: ['추격', '시야가 좁아 가까이 가야만 덤빈다'] },
};
export const KEYS = Object.keys(BOOK), STEP = 12;
export const QUESTS = [
  { k: 'crate', n: 1, t: '야영지의 보급 상자 열기', d: '상자 옆에서 {E} 길게', p: { x: 205, z: 737.5 } },
  { k: 'photo', n: 1, t: '사진기로 공룡 한 종 기록하기', d: '{Z} 사진기를 들고 {촬영}' },
  { k: 'feed', n: 1, t: '초식 공룡에게 열매 주기', d: '걸어서 다가가 {E}' },
  { k: 'tame', n: 1, t: '공룡과 친구 되기', d: '하트가 다 찰 때까지 열매 주기' },
  { k: 'ride', n: 1, t: '친구의 등에 올라타기', d: '옆에서 {E}' },
  { k: 'tower', n: 1, t: '해안 전망탑의 봉화 켜기', d: '사다리를 타고 꼭대기로', p: { x: 108, z: 628 } },
  { k: 'gun', n: 1, t: '버려진 무기 찾기', d: '야영지와 길가의 상자를 뒤지기' },
  { k: 'photo', n: 10, t: '서로 다른 종 10가지 기록하기', d: '{J} 조사 일지에서 확인' },
  { k: 'mono', n: 5, t: '고대 석탑 5개 조사하기', d: '하늘로 솟은 빛기둥을 따라가기' },
  { k: 'boss', n: 1, t: '섬의 주인과 마주하기', d: '바람의 초원에서 기다리고 있다' },
  { k: 'photo', n: KEYS.length, t: '조사 일지에 모든 종 기록하기', d: '{J} 조사 일지에서 확인' }];
/* 오늘의 조사: 날짜가 같으면 누구에게나 같은 목표 */
const EASY = ['para', 'trike', 'brachio', 'galli', 'stego', 'iguan', 'pachy', 'anky', 'ovi', 'ptera', 'theri'];
const DAY = [
  R => { const k = EASY[R() * EASY.length | 0]; return { k: 'pk', s: k, n: 1, t: `${SPECIES[k].ko} 사진 남기기` }; }, R => ({ k: 'pn', n: 3 + (R() * 2 | 0), t: '서로 다른 종 촬영하기' }), R => ({ k: 'feed', n: 4 + (R() * 3 | 0), t: '공룡에게 먹이 주기' }), R => ({ k: 'loot', n: 4 + (R() * 3 | 0), t: '버려진 짐 뒤지기' }), () => ({ k: 'ride', n: 800, t: '공룡을 타고 달리기', u: 'm' }), () => ({ k: 's3', n: 1, t: '별 세 개짜리 사진 찍기' }), () => ({ k: 'night', n: 1, t: '밤에 공룡 사진 찍기' }), () => ({ k: 'sea', n: 1, t: '물속에서 바다 생물 찍기' }), () => ({ k: 'spirit', n: 1, t: '이끼돌 정령 찾기' }), () => ({ k: 'glide', n: 300, t: '하늘을 활강하거나 날기', u: 'm' })];
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
export class Journal {
  constructor(g) { this.g = g; this.e = {}; this.pt = 0; this.sup = 0; this.nearT = {}; this.ph = {}; this.t = 0; this.zoom = 30; this.last = null; this.D = null; this.newDay(g.store('taego.day')); }
  pic(k) { if (!this.e[k]?.p) return null; return this.ph[k] ??= this.g.store('taego.ph.' + k) || ''; }
  /* ── 기록 ── */
  count() { return KEYS.filter(k => this.e[k]?.p).length; }
  pieces() { let n = 0; for (const k of KEYS) { const e = this.e[k]; if (e) n += (e.p ? 1 : 0) + (e.a ? 1 : 0) + (e.b ? 1 : 0); } return n; }
  saw(key, kind, d) {
    if (key === 'tyrant' || !BOOK[key]) return; const e = this.e[key] ||= {}, f = kind === 'near' ? 'a' : kind; if (f !== 'p' && e[f]) return; const g = this.g; if (f !== 'p') { e[f] = 1; const B = BOOK[key]; g.ui.note(key, f === 'b' ? `행동 관찰 · ${B.b[0]}` : '가까이서 관찰', f === 'b' ? B.b[1] : B.a, this.done(key)); g.audio.chime(0); } this.reward(); g.saveT = Math.min(g.saveT ?? 9, 3); g.ui.badge?.();
  }
  done(k) { const e = this.e[k]; return !!(e && e.p && e.a && e.b); }
  reward() { const n = Math.floor(this.pieces() / STEP); if (n > this.sup) { this.sup = n; const g = this.g; setTimeout(() => { if (g.state !== 'play') return; g.ui.toast('본부에서 온 소식', '조사 자료가 도착했습니다. 답례로 좋은 무기를 보급합니다', 'gold'); g.play.start('drop', g.player.pos, 'hq'); }, 2600); } }
  /* ── 사진기 ── */
  aim(crop = this.crop()) { // 화면 속 주인공 고르기
    const g = this.g, C = g.cam, o = C.position, H = innerHeight, th = Math.tan(C.fov * Math.PI / 360); let best = null, bs = 0; for (const d of g.dinos.list) {
      if (d.key === 'tyrant' || !BOOK[d.key] || (d.cdist ?? 999) > 420 || !d.root.visible) continue; const top = d.h * 1.25; _a.set(d.pos.x, d.pos.y + d.h * .75, d.pos.z); _b.copy(_a).project(C); if (_b.z > 1) continue; const cx = _b.x / crop.w, cy = _b.y / crop.h; if (Math.abs(cx) > 1.05 || Math.abs(cy) > 1.05) continue; const dist = _a.distanceTo(o), side = Math.abs(Math.sin(Math.atan2(o.x - d.pos.x, o.z - d.pos.z) - d.yaw)), wid = d.len * (.35 + .65 * side); const size = Math.max(top / dist / th / 2, wid / dist / th / 2 / 1.5) / crop.h; const cen = 1 - Math.min(1, Math.hypot(cx, cy)); const s = size * (.4 + cen); if (s > bs) { bs = s; best = { d, dist, size, cen, front: Math.abs(angd(d.yaw, Math.atan2(o.x - d.pos.x, o.z - d.pos.z))) < 1.1 }; } }
    if (!best || best.size < .055) return null; const d = best.d; _a.set(d.pos.x, d.pos.y + d.h * .9, d.pos.z); _c.copy(_a).sub(o); const L = _c.length(); _c.divideScalar(L); const from = o.clone().addScaledVector(_c, g.player.cam.fp ? .3 : 2.6); const hit = g.raycast(from, _c.clone(), Math.max(.5, L - d.r - 3), { dinos: false }); best.hid = !!hit && hit.kind !== 'bush'; best.act = !!(d.rig.act || ['come', 'race', 'stalk', 'duel', 'eat', 'chase', 'dizzy', 'play', 'flee'].includes(d.state) || d.leap); best.near = best.size > 1.2; best.star = best.hid ? 0 : best.near ? 1 : 1 + (best.size > .26 ? 1 : 0) + (best.size > .40 && best.cen > .45 && (best.front || best.act) ? 1 : 0); return best;
  }
  /* 사진틀(3:2)이 화면에서 차지하는 비율 */
  crop() { const W = innerWidth, H = innerHeight, k = .84; let w = W * k, h = w / 1.5; if (h > H * k) { h = H * k; w = h * 1.5; } return { w: w / W, h: h / H }; }
  tick(dt) { if ((this.t -= dt) > 0) return; this.t = .12; const a = this.aim(); this.cur = a; this.g.ui.camInfo(a); }
  shoot() { if (this.req || (this.cool || 0) > performance.now()) return; this.cool = performance.now() + 700; this.req = true; this.g.audio.click(2); }
  capture(cv) {
    this.req = false; const g = this.g, c = this.crop(), a = this.aim(c), W = cv.width * c.w, H = cv.height * c.h; const mk = (w, h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, (cv.width - W) / 2, (cv.height - H) / 2, W, H, 0, 0, w, h); return k; }; const big = mk(1080, 720); g.ui.flash(); g.audio.shutter?.();
    const key = a && !a.hid ? a.d.key : null, P = { key, star: a?.star || 0, big, t: Date.now(), area: g.areaName?.() || '이름 없는 곳' }; this.last = P; if (!key) { g.ui.photo(P, a?.hid ? '무언가에 가려졌습니다' : '공룡이 틀 안에 없습니다'); return; }
    const e = this.e[key] ||= {}, first = !e.p, better = P.star > (e.p || 0); if (better) { e.p = P.star; const s = document.createElement('canvas'); s.width = 720; s.height = 480; s.getContext('2d').drawImage(big, 0, 0, 720, 480); this.ph[key] = s.toDataURL('image/jpeg', .68); e.t = P.t; e.w = P.area; g.store('taego.ph.' + key, this.ph[key]); }
    if (a.d.rare) { P.rare = true; const v = g.play.ev.find(q => q.d === a.d); if (v) v.shot = true; } g.ui.photo(P, first ? '새로운 종 기록' : better ? '더 좋은 사진' : '기록 사진', first); if (first) { g.audio.chime(2); this.saw(key, 'p'); if (this.count() === KEYS.length) setTimeout(() => g.ui.title('조사 일지 완성', '섬의 모든 종을 기록했다. 이제 세상이 이 섬을 믿을 것이다'), 3000); } else g.audio.chime(0);
    if (a.dist < 26 + a.d.r) this.saw(key, 'near', a.d); g.qe('photo', 0); this.day('pk', 1, key); this.daySet('pn', key); if (P.star > 2) this.day('s3', 1); if (g.sky.night > .5) this.day('night', 1); if (a.d.sea) this.day('sea', 1);
  }
  /* ── 매 프레임: 가까이서 지켜보면 알게 되는 것 ── */
  update(dt) {
    const g = this.g, P = g.player; if (g.state !== 'play') return; if (g.explore.scope) this.tick(dt); if ((this.nt = (this.nt || 0) - dt) < 0) { this.nt = .5; if (P.alive) for (const d of g.dinos.list) { if (d.dead || !d.root.visible || !BOOK[d.key] || this.e[d.key]?.a) continue; const q = d.pos.distanceTo(P.pos) - d.r; if (q < (d.sp.t.wild ? 20 : 7)) { const n = this.nearT[d.key] = (this.nearT[d.key] || 0) + .5; if (n > 5) this.saw(d.key, 'near', d); } } if (this.D.d !== today()) this.newDay(this.D); }
    const v = P.mount && !P.mount.sea ? P.mount.speed : 0; if (v > 1 && !P.mount.flying) this.day('ride', v * dt); if (P.gliding || P.mount?.flying && !P.mount.sea) this.day('glide', (P.gliding ? P.speed : P.mount.speed) * dt);
  }
  /* ── 오늘의 조사 ── */
  newDay(o) { const d = today(); if (o?.d === d && o.L) { this.D = o; return; } let s = d; const R = () => { s = Math.imul(s ^ (s >>> 15), 2246822519); s = Math.imul(s ^ (s >>> 13), 3266489917); s ^= s >>> 16; return (s >>> 0) / 4294967296; }; R(); const I = DAY.map((_, i) => i), L = []; for (let i = 0; i < 3; i++) L.push(DAY[I.splice(R() * I.length | 0, 1)[0]](R)); const y = new Date(); y.setDate(y.getDate() - 1); const yd = y.getFullYear() * 10000 + (y.getMonth() + 1) * 100 + y.getDate(); this.D = { d, L: L.map(q => ({ ...q, v: 0 })), run: o?.all && o.d === yd ? o.run || 1 : o?.all ? 0 : 0, best: o?.best || 0 }; this.g.store('taego.day', this.D); this.g.ui?.daily?.(); }
  day(k, n, key) { let ch = false; for (const q of this.D.L) if (q.k === k && !q.ok && (!q.s || q.s === key)) { q.v = Math.min(q.n, q.v + n); if (q.v >= q.n) { q.ok = 1; ch = true; this.paid(q); } this.dd = true; } if (ch) { this.g.store('taego.day', this.D); this.dd = false; } }
  daySet(k, key) { for (const q of this.D.L) if (q.k === k && !q.ok && !(q.set ||= []).includes(key)) { q.set.push(key); this.day(k, 1); } }
  paid(q) { const g = this.g; g.ui.toast('오늘의 조사 달성', q.t, 'gold'); g.audio.chime(1); g.loot.take(roll('case', g.loot.own)); if (this.D.L.every(e => e.ok) && !this.D.all) { this.D.all = 1; this.D.run = (this.D.run || 0) + 1; this.D.best = Math.max(this.D.best || 0, this.D.run); setTimeout(() => { g.ui.title('오늘의 조사 완료', this.D.run > 1 ? `${this.D.run}일 연속 조사 중` : '내일 새로운 목표가 도착합니다'); if (g.state === 'play') g.play.start('drop', g.player.pos, 'hq'); }, 1800); } g.ui.daily?.(); }
  /* ── 공유 카드 ── */
  card(P = this.last) {
    const W = 1080, H = 1350, k = document.createElement('canvas'); k.width = W; k.height = H; const x = k.getContext('2d'), B = P.key && BOOK[P.key]; x.fillStyle = '#efe6d0'; x.fillRect(0, 0, W, H); x.fillStyle = '#1d2a26'; x.font = '800 64px "Taego Serif",serif'; x.textBaseline = 'top'; x.fillText('태고 조사 일지', 60, 56); x.font = '500 30px "Taego Sans",sans-serif'; x.fillStyle = '#5b6157'; const d = new Date(P.t); x.fillText(`${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.  ·  ${P.area}`, 62, 142); x.save(); x.fillStyle = '#fff'; x.shadowColor = 'rgba(40,30,10,.28)'; x.shadowBlur = 30; x.shadowOffsetY = 12; x.fillRect(50, 210, W - 100, 684); x.restore(); x.drawImage(P.big, 70, 230, W - 140, (W - 140) / 1.5);
    x.fillStyle = '#1d2a26'; x.font = '800 72px "Taego Serif",serif'; x.fillText((P.rare ? '빛나는 ' : '') + (P.key ? SPECIES[P.key].ko : '잃어버린 섬의 풍경'), 60, 930); if (B) { x.font = '500 32px "Taego Sans",sans-serif'; x.fillStyle = '#5b6157'; x.fillText(B.r, 62, 1024); x.fillStyle = '#1d2a26'; x.font = '500 36px "Taego Sans",sans-serif'; const words = B.n.split(' '); let l = '', y = 1084; for (const w of words) { if (x.measureText(l + w).width > W - 130) { x.fillText(l, 62, y); y += 50; l = ''; } l += w + ' '; } x.fillText(l, 62, y); }
    for (let i = 0; i < 3; i++) { const cx = W - 220 + i * 62, cy = 966, r = 25; x.beginPath(); for (let j = 0; j < 10; j++) { const q = j * Math.PI / 5 - Math.PI / 2, s = j % 2 ? r * .44 : r; x.lineTo(cx + Math.cos(q) * s, cy + Math.sin(q) * s); } x.closePath(); x.fillStyle = i < P.star ? '#c8552d' : '#d8ccb0'; x.fill(); } x.fillStyle = '#c8552d'; x.fillRect(60, 1226, W - 120, 3); x.fillStyle = '#1d2a26'; x.font = '700 32px "Taego Sans",sans-serif'; x.fillText(`기록한 종 ${this.count()} / ${KEYS.length}`, 60, 1256); x.fillStyle = '#5b6157'; x.font = '500 28px "Taego Sans",sans-serif'; const u = 'picnic20032003-lgtm.github.io/taego'; x.fillText(u, W - 60 - x.measureText(u).width, 1258); return k;
  }
  async share(P = this.last) { if (!P) return; const k = this.card(P), b = await new Promise(r => k.toBlob(r, 'image/jpeg', .9)), n = `taego-${P.key || 'island'}.jpg`, f = new File([b], n, { type: 'image/jpeg' }), t = P.key ? `잃어버린 섬에서 ${SPECIES[P.key].ko}를 만났다` : '잃어버린 섬에서 온 사진'; try { if (navigator.canShare?.({ files: [f] }) && this.g.touch) { await navigator.share({ files: [f], title: '태고: 잃어버린 섬', text: `${t}\nhttps://picnic20032003-lgtm.github.io/taego/` }); return 'shared'; } } catch (e) { if (e?.name === 'AbortError') return ''; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return 'saved'; }
  save() { if (this.dd) { this.dd = false; this.g.store('taego.day', this.D); } return { e: this.e, sup: this.sup }; }
  load(d) { if (!d) return; this.e = d.e || {}; this.sup = d.sup || 0; }
}
