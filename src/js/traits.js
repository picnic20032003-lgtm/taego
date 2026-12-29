// 종마다 다른 성격: 감지·호기심·경고·특별한 버릇 + 먹이로 친해지기
import * as THREE from 'three';
import { G } from './gfx.js';
import { SPECIES } from './species.js';
import { Dino, KIND } from './dinos.js';
import { clamp, lerp, damp, angd } from './util.js';
const V = () => new THREE.Vector3(), _v = V(), _a = V(); const rnd = n => Math.random() * n; const DIR = ['남', '남동', '동', '북동', '북', '북서', '서', '남서'];
export const dirOf = (p, q) => DIR[((Math.round(Math.atan2(q.x - p.x, q.z - p.z) / .7853982) % 8) + 8) % 8];
/* like: 먹이 / need: 몇 번이면 친해지는가 / cur: 먼저 다가올 확률 / darts: 마취탄 수 */
export const TRAIT = {
  ovi: { like: 'berry', need: 1, cur: .9 }, compy: { like: 'meat', need: 2, cur: .85 }, para: { like: 'berry', need: 2, cur: .55 }, galli: { like: 'berry', need: 2, cur: .35 }, iguan: { like: 'berry', need: 2, cur: .4 }, pachy: { like: 'berry', need: 2, cur: .35 }, trike: { like: 'berry', need: 3, cur: .3 }, stego: { like: 'berry', need: 3, cur: .12 }, anky: { like: 'berry', need: 3, cur: .08 }, theri: { like: 'berry', need: 3, cur: .15 }, brachio: { like: 'berry', need: 3, cur: .25 }, ptera: { like: 'meat', need: 2, cur: .4 }, quetz: { like: 'meat', need: 3, cur: .3 },
  ichth: { like: 'meat', need: 2, cur: .9 }, elas: { like: 'meat', need: 3, cur: .5 }, arche: { like: 'berry', need: 2, cur: .3 },
  raptor: { like: 'meat', need: 2, darts: 2, wild: true }, dilo: { like: 'meat', need: 2, darts: 2, wild: true }, carno: { like: 'meat', need: 2, darts: 3, wild: true }, allo: { like: 'meat', need: 2, darts: 3, wild: true }, spino: { like: 'meat', need: 3, darts: 4, wild: true }, yuty: { like: 'meat', need: 2, darts: 3, wild: true }, rex: { like: 'meat', need: 3, darts: 5, wild: true }, mosa: { like: 'meat', need: 3, darts: 5, wild: true }, dunk: { like: 'meat', need: 2, darts: 3, wild: true }, tyrant: { like: 'meat', need: 99, wild: true },
};
for (const k in SPECIES) { const s = SPECIES[k], t = SPECIES[k].t = TRAIT[k] || { like: 'berry', need: 3 }; s.torpor = (t.darts || 3) * 96; }
const P0 = Dino.prototype;
Object.defineProperty(P0, 'gentle', { get() { return !this.sp.t.wild && !(this.mad > 0); } });
/* 화나게 한 상대 기억 */
const react0 = P0.react; P0.react = function (src) { if (this.tamed && src?.isPlayer) return; if (src?.isPlayer || src?.tamed) this.mad = 40; react0.call(this, src); };
P0.saw = function (r = 48) { const g = this.M.game; if (g.journal && this.root.visible && (this.cdist ?? 99) < r) g.journal.saw(this.key, 'b', this); };
P0.sense = function (dt, P, pd) {
  const M = this.M, g = M.game, sp = this.sp, T = sp.t, night = M.sky.night > .5, inV = !!P.veh, S = this.state; if (this.mad > 0) this.mad -= dt; this.nag = (this.nag ?? 3 + rnd(8)) - dt;
  if (this.sleepy > 0 && (this.sleepy -= dt, pd < 9)) this.sleepy = 0;
  if ((this.scanT = (this.scanT ?? 0) - dt) > 0 || S === 'chase' || S === 'flee' || S === 'dizzy') return; this.scanT = .3 + rnd(.3); const me = this.pos, near = pd - this.r, still = (P.still || 0) > 1.2, local = P === g.player; if (!P.alive || g.cinema) return;
  // 주변 맹수
  let foe = null, fd = 34; for (const d of M.list) if (d !== this && !d.dead && !d.ko && !d.tamed && !d.sea && d.sp.t.wild && d.pos.distanceToSquared(me) < fd * fd) { fd = d.pos.distanceTo(me); foe = d; }
  if (!T.wild) {
    if (this.mad > 0 && sp.temper !== 'flee' && sp.temper !== 'curious' && pd < 26) { this.target = P.mount || P.veh || P; this.setState('chase', 12); return; }
    if (foe && !sp.flyer) {
      if (this.key === 'para') { if (this.nag < 0) { this.nag = 26; this.rig.play('roar'); M.audio.roar(this, 1.1); if (pd < 70 && local) { g.ui.hint(`파라사우롤로푸스가 경고음을 낸다 · ${dirOf(P.pos, foe.pos)}쪽에 ${foe.sp.ko}`); foe.marked = 20; this.saw(70); } } if (fd < 22) { this.threat = foe; this.setState('flee', 6); } return; }
      if (this.key === 'trike' || this.key === 'iguan' && foe.sp.weight < 1000) { if (fd < 27) { this.target = foe; this.setState('chase', 12); this.rig.play('roar'); M.audio.roar(this, 1); if (foe.target === P) this.saw(60); return; } }
      else if (fd < 20 && (sp.temper === 'flee' || sp.temper === 'curious' || this.key === 'pachy')) { this.threat = foe; this.setState('flee', 6); return; }
    }
    // 놀라는 것은 갑자기 뛰어들거나 차로 덤빌 때뿐
    const rush = inV ? Math.abs(P.veh.vz) > 7 && near < 11 : !P.mount && P.speed > 6.4 && near < 3.4; if (rush && !this.fed && (sp.temper === 'flee' || sp.temper === 'curious')) { this.threat = P; this.setState('flee', 2.6 + rnd(1.5)); return; }
    if (this.key === 'galli' && (inV || P.mount) && (inV ? Math.abs(P.veh.vz) : P.mount.speed) > 7 && pd < 46 && S !== 'race') { this.setState('race', 9); if (this.herd) for (const d of this.herd) if (!d.dead && d.state !== 'race') d.setState('race', 7 + rnd(3)); this.saw(60); return; }
    if (this.key === 'stego' && near < 3 && !P.mount && !inV) { const f = Math.abs(angd(this.yaw, Math.atan2(P.pos.x - me.x, P.pos.z - me.z))); if (f > 2) { this.tailT = (this.tailT || 0) + this.scanT; if (this.tailT > .9 && this.nag < 0) { this.nag = 9; this.rig.play('tail', 1); this.M.audio.whoosh(me); this.warnHit = .8; if (local) g.ui.hint('스테고사우루스는 뒤에 서는 것을 싫어한다. 앞이나 옆으로 다가가자'); this.saw(); } } else this.tailT = 0; }
    if (this.key === 'theri' && near < 9 && !P.mount && !inV && local && P.w > 0 && P.w !== 2) { if (this.nag < 0) { this.nag = 4; this.warned2 = (this.warned2 || 0) + 1; this.rig.play('claw', .9); M.audio.roar(this, .8); g.ui.hint('테리지노사우루스가 총을 노려본다. 1번을 눌러 총을 집어넣자'); this.saw(); if (this.warned2 > 2) { this.warned2 = 0; this.target = P; this.setState('chase', 6); } } return; } else if (near > 14) this.warned2 = 0;
    if (this.key === 'pachy' && near < 9 && near > 3 && !P.mount && !inV && !this.fed && this.nag < 0 && !this.sk && (P.speed < 3)) { this.nag = 26 + rnd(14); this.duel = 5; this.rig.play('gore', .8); M.audio.roar(this, .6, 1.2); if (local) g.ui.hint('파키케팔로사우루스가 박치기 내기를 건다! 달려오면 구르기로 피하자'); this.setState('duel', 1.1); this.saw(); return; }
    // 하늘 친구: 가만히 있으면 곁에 내려앉는다
    if (sp.flyer && this.flying && pd < 75 && still && this.nag < 0 && (g.inv[T.like] > 0 || !local)) { this.nag = 16; const a = rnd(6.28); this.spotL = [P.pos.x + Math.cos(a) * (4 + this.r), P.pos.z + Math.sin(a) * (4 + this.r)]; if (M.world.height(...this.spotL) > .5) { this.setState('land', 40); this.saw(110); return; } }
    if (sp.flyer && !this.flying && near < 16 && P.speed < 4.5) this.st = Math.max(this.st, 2.5);
    // 호기심: 천천히 있으면 먼저 다가온다
    if (this.nag < 0 && near < (sp.flyer && still && g.inv.meat > 0 ? 60 : 22) && near > 2.6 && P.speed < 3.2 && !inV && !this.flying && S !== 'come') { this.nag = 9 + rnd(12); if (Math.random() < T.cur || sp.flyer && still) { this.setState('come', sp.flyer ? 24 : 9); if (this.key === 'brachio' || this.key === 'anky') this.saw(60); } }
    return;
  }
  /* ── 맹수 ── */
  let see = sp.sight * .8 * (P.crouch ? .5 : 1) * (night ? .9 : 1); if (g.campfireNear(P.pos) && !sp.boss) see *= .2; if (this.sleepy > 0) see *= .3; const big = P.mount && P.mount.sp.weight > sp.weight * .8 && !sp.boss, high = P.mount?.flying && P.pos.y - M.world.height(P.pos.x, P.pos.z) > 9; const face = Math.abs(angd(this.yaw, Math.atan2(P.pos.x - me.x, P.pos.z - me.z))), eye = Math.abs(angd(P.cam?.yaw ?? P.yaw, Math.atan2(me.x - P.pos.x, me.z - P.pos.z))) < .55;
  const go = t => { this.target = P.mount || P.veh || P; this.setState('chase', t); if (this.roarCd < 0) { this.rig.play('roar'); M.audio.roar(this, 1); this.roarCd = 16; this.cd = 1.8; } if (this.herd) for (const d of this.herd) if (!d.dead && !d.ko && !d.tamed && d.pos.distanceTo(me) < 50) { d.target = this.target; d.setState('chase', t); } }; const spot = pd < see && !big && !high && (face < 1.7 || pd < see * .4); if (this.mad > 0 && pd < sp.sight * 1.4 && !high) return go(20);
  switch (this.key) {
    case 'rex': if (spot && (!still || near < 2.5)) go(24); break;
    case 'spino': { const wet = M.world.height(P.pos.x, P.pos.z) < 3.2 || M.world.water(P.pos.x, P.pos.z) > M.world.height(P.pos.x, P.pos.z); if (spot && wet) { go(18); this.saw(70); } break; }
    case 'carno': if (spot) go(22); break;
    case 'allo': if (this.hunger > 24) { let b = null, bd = 60; for (const d of M.list) if (!d.dead && !d.sea && !d.tamed && !d.flying && !d.sp.t.wild && d.sp.weight < 5200) { const q = d.pos.distanceTo(me); if (q < bd) { bd = q; b = d; } } this.hunger = 0; if (b) { this.target = b; this.setState('chase', 18); this.saw(90); return; } } if (spot && pd < 20) go(14); break;
    case 'yuty': if (spot && pd < 34) { if (pd > 17 || (this.warnN || 0) < 2) { if (this.nag < 0) { this.nag = 3.2; this.warnN = (this.warnN || 0) + 1; this.face = Math.atan2(P.pos.x - me.x, P.pos.z - me.z); this.rig.play('roar'); M.audio.roar(this, 1.1); this.saw(60); if (local && this.warnN === 1) g.ui.hint('유티라누스 가족의 영역이다. 물러나면 쫓아오지 않는다'); } } else go(14); } else if (pd > 45) this.warnN = 0; break;
    case 'raptor': if (!spot) break; if (night) { go(24); break; } if (S !== 'stalk') { this.setState('stalk', 16); this.bold = 0; if (this.herd) for (const d of this.herd) if (!d.dead && !d.ko && !d.tamed && d.state !== 'stalk') { d.setState('stalk', 16); d.bold = 0; } this.saw(60); } break;
    case 'dilo': if (night) { if (spot) { go(18); this.saw(60); } } else if (near < 12 && !this.sk) { this.threat = P; this.setState('flee', 3.5); this.saw(60); } break;
    default: if (spot) go(26);
  }
};
/* 새 상태의 움직임. [속도, 방향] 또는 null */
P0.mood = function (dt, P, pd) {
  const S = this.state, sp = this.sp, me = this.pos, M = this.M, g = M.game; const to = Math.atan2(P.pos.x - me.x, P.pos.z - me.z), near = pd - this.r;
  if (this.warnHit > 0 && (this.warnHit -= dt) <= 0 && near < 3.6 && P === g.player && !P.mount && !P.veh) { P.hurt(8, this); _a.copy(P.pos).sub(me).setY(0).normalize(); P.vel.addScaledVector(_a, 7); P.vel.y = 3.5; P.ground = false; }
  if (S === 'come') { if (this.st < 0 || P.speed > 5.5 || P.veh || pd > (sp.flyer ? 75 : 34)) { this.setState('idle', 3); return [0, null]; } if (this.key === 'compy' && near < 1.5 && P === g.player && (M.thief || 0) < G.uTime.value && (g.inv.meat > 0 || g.inv.berry > 0)) { M.thief = G.uTime.value + 100; const k = g.inv.meat ? 'meat' : 'berry'; g.inv[k]--; g.ui.dirty = true; g.ui.hint(`콤프소그나투스가 ${k === 'meat' ? '고기' : '열매'}를 훔쳐 달아났다!`); M.audio.roar(this, 1, 1.4); this.threat = P; this.setState('flee', 6); this.saw(); return null; } if (near < 2.3) { if (!this.sniff) { this.sniff = true; M.audio.roar(this, .35, 1.25); if (g.journal && P === g.player) g.journal.saw(this.key, 'near', this); } return [0, to]; } return [near > 9 ? sp.walk * 1.6 : sp.walk, to]; }
  this.sniff = false;
  if (S === 'land') { const [x, z] = this.spotL, dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), gh = Math.max(0, M.world.height(me.x, me.z)); if (this.st < 0 || P.speed > 6 || pd > 130) { this.setState('fly', 25); this.altT = 26; return [11, null]; } const ty = gh + clamp((d - 5) * .42, 0, 40), dy = clamp((ty - me.y) * .9, -8, 4); me.y += dy * dt; this.pitch = lerp(this.pitch, -dy * .04, .1); this.flap = clamp(.35 + dy * .1 + (d < 14 ? .5 : 0), .05, 1); if (d < 3.4 && me.y - gh < .7) { this.flying = false; me.y = gh; this.pitch = 0; this.home.set(me.x, 0, me.z); this.nag = 3; this.setState('idle', 16); M.fx.dust(me.x, gh, me.z, 1.4, 8); } return [clamp(d * .7, 2.5, 13), Math.atan2(dx, dz)]; }
  if (S === 'eat') { if (this.st < 0) this.setState('idle', 4); return [0, to]; }
  if (S === 'race') { const o = P.veh || P.mount; if (!o || this.st < 0 || pd > 70) { this.setState('idle', 2); return [0, null]; } const v = P.veh ? Math.abs(P.veh.vz) : o.speed; const side = this.id % 2 ? 1 : -1, lead = 5 + this.id % 4 * 2.4; _v.set(P.pos.x + Math.sin(o.yaw) * lead + Math.cos(o.yaw) * side * (6 + this.id % 3 * 2), 0, P.pos.z + Math.cos(o.yaw) * lead - Math.sin(o.yaw) * side * (6 + this.id % 3 * 2)).sub(me); return [clamp(v + clamp(_v.length() - 3, -2, 6), 5, sp.run), _v.length() > 5 ? Math.atan2(_v.x, _v.z) : o.yaw]; }
  if (S === 'duel') { if (this.st < 0) { this.setState('idle', 3); this.skill(P); } return [0, to]; }
  if (S === 'dizzy') { if (this.st < 0) this.setState('idle', 1.5); if (Math.random() < dt * 8) M.fx.add({ x: me.x + Math.sin(this.yaw) * this.len * .35, y: me.y + this.h * 1.5, z: me.z + Math.cos(this.yaw) * this.len * .35, vx: rnd(2) - 1, vy: .5, vz: rnd(2) - 1, s0: .09, s1: .03, life: .8, r: 5, g: 4, b: 1, a: 1, kind: 1 }); return [0, this.yaw + Math.sin(this.st * 5) * .5]; }
  if (S === 'stalk') { const eye = Math.abs(angd(P.cam?.yaw ?? P.yaw, Math.atan2(me.x - P.pos.x, me.z - P.pos.z))) < .6; if (this.st < 0 || pd > sp.sight * 1.2) { this.setState('idle', 4); return [0, null]; } this.bold = clamp((this.bold || 0) + (eye ? -dt * 1.6 : dt), 0, 9); if (this.bold > 3.2 && pd < 26 && !P.mount && !P.veh) { this.target = P; this.setState('chase', 7); this.bold = 0; return null; } if (eye && pd < 17) return [sp.walk * 1.7, to + Math.PI + Math.sin(this.id) * .5]; if (pd > 15) return [sp.walk * 1.5, to]; return [sp.walk * 1.2, to + (this.id % 2 ? 1.4 : -1.4)]; }
  return null;
};
/* 맹수가 놓치는 조건 */
P0.lose = function (dt, P, T) {
  const g = this.M.game; if (!T?.isPlayer && T !== P.veh) return false; const d = this.pos.distanceTo(T.pos);
  if (this.key === 'rex' && T.isPlayer && (P.still || 0) > 1.5 && d > 4.5 + this.r && !this.mad) { if (P === g.player) { g.ui.hint('움직이지 않자 티라노사우루스가 당신을 놓쳤다'); this.saw(70); } return true; }
  if (this.key === 'spino' && this.M.world.height(T.pos.x, T.pos.z) > 6 && !(this.mad > 0)) return true; if (this.key === 'yuty' && d > 38) return true; if (this.key === 'allo' && d > 34) return true; return false;
};
/* 카르노: 돌진이 빗나가면 어지럽다 */
P0.dazed = function () { if (this.key !== 'carno' || this.rider || this.tamed) return; this.target = null; this.setState('dizzy', 2.8); this.saw(60); if ((this.cdist ?? 99) < 40) this.M.game.ui.hint('돌진이 빗나갔다! 카르노타우루스가 어지러워한다'); };
/* 먹이 주기: 온순한 종은 기절시킬 필요가 없다 */
P0.canFeed = function () { return !this.dead && !this.tamed && !this.sp.boss && (!this.flying || this.sea) && (this.ko || this.gentle && this.state !== 'flee' && this.state !== 'chase'); };
P0.eat = function () { if (this.ko) return; this.fed = (this.fed || 0) + 1; this.nag = 14; this.setState('eat', 16); };
/* 친구가 된 오비랍토르: 근처의 버려진 짐을 냄새로 찾는다 */
const tame0 = P0.thinkTamed; P0.thinkTamed = function (dt) {
  tame0.call(this, dt); const g = this.M.game; if (this.key !== 'ovi' || !g.loot?.L || !this.follow || this.rider || !g.own(this)) return; if ((this.sniffT = (this.sniffT ?? 4) - dt) > 0) return; this.sniffT = 14; const p = g.player.pos; let b = null, bd = 130; for (const s of g.loot.L) if (g.loot.full(s) && Math.abs(s.y - p.y) < 40 && s.k !== 'sea') { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; b = s; } } g.loot.smell = b ? [b] : []; if (b && b !== this.lastS) { this.lastS = b; this.M.audio.roar(this, .8, 1.3); this.saw(60); g.ui.hint(`${this.name}가 무언가를 찾았다 · ${dirOf(p, b)}쪽 ${Math.round(bd)}m`); }
};
KIND.traits = true;
