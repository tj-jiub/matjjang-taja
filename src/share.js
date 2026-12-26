// 결과 그림을 만들고 나눈다. 그림은 이 기기 안에서만 만들어지고, 어디에도 올라가지 않는다.
const W = 1080, H = 1350;
// focus: 원래 화면에서 사람이 서 있는 가로 자리(0~1)
export function drawCard(shot, { theme, big, unit, line, stats, focus = 0.5 }) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
  x.fillStyle = '#07070b'; x.fillRect(0, 0, W, H);
  if (shot) { const h = 900, k = Math.max(W / shot.width, h / shot.height); x.save(); x.beginPath(); x.rect(0, 0, W, h); x.clip(); x.drawImage(shot, Math.min(0, Math.max(W - shot.width * k, W / 2 - shot.width * k * focus)), shot.height > shot.width ? 0 : (h - shot.height * k) / 2, shot.width * k, shot.height * k); x.restore(); }
  const g = x.createLinearGradient(0, 380, 0, 900); g.addColorStop(0, '#07070b00'); g.addColorStop(1, '#07070b'); x.fillStyle = g; x.fillRect(0, 380, W, 521);
  const D = '"Black Han Sans"', B = '"IBM Plex Sans KR"'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#fff'; x.font = `56px ${D}`; x.fillText('맞짱타자', 70, 120); x.font = `600 38px ${B}`; x.fillText(theme, 72, 176);
  x.fillStyle = '#fff'; x.font = `300px ${D}`; x.fillText(big, 62, 960); const w = x.measureText(big).width; x.font = `84px ${D}`; x.fillText(unit, 90 + w, 960);
  x.font = `600 42px ${B}`; x.fillText(line, 70, 1040);
  stats.slice(0, 3).forEach(([v, l], i) => { const px = 70 + i * 320; x.fillStyle = '#fff'; x.font = `72px ${D}`; x.fillText(v, px, 1170); x.fillStyle = '#b9b9c2'; x.font = `400 34px ${B}`; x.fillText(l, px, 1222); });
  x.fillStyle = '#ff3b30'; x.fillRect(70, 1276, 940, 6);
  return c;
}
export const blobOf = (c) => new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
export async function send(blob, text, url) {
  const file = new File([blob], 'matjjang-taja.jpg', { type: 'image/jpeg' }), full = { files: [file], text: `${text}\n${url}` };
  try { if (navigator.canShare?.(full)) await navigator.share(full); else if (navigator.share) await navigator.share({ text, url }); else return copy(`${text}\n${url}`); return '보냈습니다'; } catch (e) { return e.name === 'AbortError' ? '' : copy(`${text}\n${url}`); }
}
export async function copy(t) { try { await navigator.clipboard.writeText(t); return '복사했습니다. 친구에게 붙여 넣으세요'; } catch { return '복사하지 못했습니다'; } }
export function saveFile(blob) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = 'matjjang-taja.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); return '그림을 저장했습니다'; }
