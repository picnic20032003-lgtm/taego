// 아이템·무기·파밍 표
export const ITEMS = { berry: '열매', meat: '고기', can: '통조림', med: '구급약', ammo: '소총탄', shell: '산탄', snipe: '저격탄', dart: '마취탄', harp: '작살', bomb: '폭약', tonic: '각성제', tank: '공기통', fire: '휴대 화로' };
export const INFO = { berry: '초식 공룡에게 주면 친해집니다. 먹으면 배고픔과 갈증이 조금 찹니다', meat: '기절한 육식 공룡, 하늘과 바다의 친구에게 줍니다', can: '배고픔을 크게 채우고 체력도 조금 회복합니다', med: '체력을 60 회복합니다', ammo: '권총과 돌격소총에 씁니다', shell: '산탄총에 씁니다', snipe: '저격총에 씁니다', dart: '맹수를 잠재웁니다. 머리에 맞히면 더 빨리 잠듭니다', harp: '물속에서도 나가는 작살입니다', bomb: '던지면 2초 뒤에 터집니다', tonic: '30초 동안 지치지 않고 빨라집니다', tank: '물속에서 숨을 가득 채웁니다', fire: '세워 두면 쉬어 갈 수 있고 맹수가 다가오지 않습니다' };
export const WEAPONS = [
  { id: 'axe', name: '손도끼', ico: 'axe' },
  { id: 'rifle', name: '돌격소총', ico: 'rifle', ammo: 'ammo', mag: 30, rate: .105, dmg: 17, spread: .010, recoil: .013, auto: true, d: '연사' },
  { id: 'dart', name: '마취총', ico: 'dart', ammo: 'dart', mag: 1, rate: .95, dmg: 2, torpor: 100, spread: .001, recoil: .035, wet: true },
  { id: 'hook', name: '갈고리총', ico: 'hook', rate: .5, spread: 0, recoil: .02 },
  { id: 'pistol', name: '권총', ico: 'pistol', ammo: 'ammo', mag: 12, rate: .17, dmg: 26, spread: .008, recoil: .020, d: '가볍고 빠름' },
  { id: 'shotgun', name: '산탄총', ico: 'shotgun', ammo: 'shell', mag: 6, rate: .78, dmg: 15, n: 8, spread: .040, recoil: .055, range: 38, d: '가까이서 강력' },
  { id: 'sniper', name: '저격총', ico: 'sniper', ammo: 'snipe', mag: 5, rate: 1.35, dmg: 170, spread: .0004, recoil: .06, zoom: 13, d: '멀리서 한 발' },
  { id: 'harpoon', name: '작살총', ico: 'harpoon', ammo: 'harp', mag: 1, rate: 1.1, dmg: 120, spread: .001, recoil: .03, wet: true, d: '물속에서도 발사' }];
export const WI = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i]));
export const GUNS = ['pistol', 'rifle', 'shotgun', 'sniper', 'harpoon'];
const AMMO = { pistol: { ammo: 24 }, rifle: { ammo: 60 }, shotgun: { shell: 12 }, sniper: { snipe: 8 }, harpoon: { harp: 6 } };
/* 파밍 상자 종류. w: 고를 확률, gun: 총이 나올 확률 */
const T = {
  bag: { n: '버려진 배낭', L: [[5, { berry: 6 }], [4, { can: 1 }], [4, { ammo: 14 }], [4, { dart: 4 }], [3, { med: 1 }], [2, { tonic: 1 }], [2, { meat: 3 }], [1, { shell: 5 }]], k: 2, gun: .04, G: ['pistol'] },
  case: { n: '장비 상자', L: [[4, { ammo: 30 }], [4, { shell: 8 }], [3, { snipe: 4 }], [3, { bomb: 1 }], [3, { dart: 6 }], [2, { tonic: 1 }], [2, { med: 1 }], [1, { tank: 1 }]], k: 3, gun: .30, G: ['pistol', 'shotgun', 'rifle'] },
  cool: { n: '식량 상자', L: [[5, { meat: 5 }], [5, { can: 2 }], [3, { berry: 10 }], [2, { med: 1 }]], k: 2, gun: 0, G: [] },
  sea: { n: '젖은 궤짝', L: [[4, { harp: 4 }], [4, { tank: 1 }], [2, { med: 1 }], [2, { bomb: 1 }], [2, { snipe: 3 }]], k: 2, gun: .35, G: ['harpoon'] },
  drop: { n: '본부 보급품', L: [[3, { ammo: 60 }], [3, { shell: 14 }], [3, { snipe: 8 }], [3, { bomb: 2 }], [2, { dart: 12 }]], k: 3, gun: 1, G: ['rifle', 'shotgun', 'sniper', 'harpoon'], plus: { med: 2, can: 2 } },
  rare: { n: '귀한 보물', L: [[3, { snipe: 10 }], [3, { bomb: 3 }], [3, { shell: 16 }], [2, { tonic: 2 }], [2, { tank: 2 }]], k: 3, gun: 1, G: ['sniper', 'rifle', 'harpoon', 'shotgun'], plus: { med: 2 } },
};
export const KINDS = T;
/* 굴림: 이미 가진 총은 그 총의 탄약으로 바뀐다 */
export function roll(kind, own, R = Math.random, force) {
  const t = T[kind], out = { ...(t.plus || {}) }, pool = t.L.map(e => [...e]); let gun = null; const add = o => { for (const k in o) out[k] = (out[k] || 0) + o[k]; };
  for (let i = 0; i < t.k && pool.length; i++) { let s = pool.reduce((a, e) => a + e[0], 0) * R(), j = 0; while (j < pool.length - 1 && (s -= pool[j][0]) > 0) j++; add(pool[j][1]); pool.splice(j, 1); }
  if (force || R() < t.gun) { const L = t.G.filter(g => !own.has(g)), g = force || (L.length ? L[R() * L.length | 0] : null); if (g && !own.has(g)) { gun = g; add(AMMO[g]); } else if (t.G.length) add(AMMO[t.G[R() * t.G.length | 0]]); } return { items: out, gun };
}
