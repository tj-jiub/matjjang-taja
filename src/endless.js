// 무한 도전 규칙. 복싱은 쓰러질 때까지 몇 명을 쓰러뜨리나, 탁구는 세 번 놓칠 때까지 몇 번 넘기나.
export const HEAL = 26, LIVES = 3;
const ORDER = ['egg', 'boss', 'spoiler', 'bot', 'shadow'];
// n번째(0부터) 상대. 갈수록 빠르고 단단하고 아프다
export function endlessFoe(levels, n) {
  const base = levels.find((l) => l.key === ORDER[n % ORDER.length]), lap = Math.floor(n / ORDER.length);
  return { ...base, hp: 58 + Math.min(n, 20) * 5, power: 0.74 + n * 0.075, ratio: Math.min(1.35, 0.52 + n * 0.046), guard: Math.min(0.6, n * 0.05), jab: Math.min(0.6, 0.1 + n * 0.05), downs: 0, hint: n === 0, lap };
}
export const endlessPong = (levels) => ({ ...levels.find((l) => l.key === 'bot'), ratio: 0.55, react: 0.5, hint: true, endless: true, gimmick: '절대 놓치지 않는 상대입니다. 세 번 놓치면 끝나요.' });
