/* ===========================================================
   JOYSHINE — watermark on product photos, added at upload

   Same rules as Branding/Watermark/website_photos.py: 22% of the
   photo's middle square (the shop crops to it), in the emptiest
   corner, bottom ones first because the shop puts a label and a
   heart over the top.
   =========================================================== */
const stampPhoto = (() => {
'use strict';
const LONGEST = 2000;   // a phone photo redrawn at full size can pass the 5 MB limit

const picture = src => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i); i.onerror = () => no(new Error('That photo could not be opened'));
  i.src = src;
});

/* how much is going on in one patch: the average step between neighbours */
function busy(ctx, x, y, w, h) {
  const d = ctx.getImageData(x, y, w, h).data;
  const lum = i => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
  let sum = 0, n = 0;
  for (let r = 0; r < h - 2; r += 2) for (let c = 0; c < w - 2; c += 2) {
    const i = (r * w + c) * 4;
    sum += Math.abs(lum(i) - lum(i + 8)) + Math.abs(lum(i) - lum(i + w * 8)); n++;
  }
  return sum / n;
}

/* a canvas keeps only the first frame, so moving pictures go up unmarked */
async function moves(file) {
  if (file.type === 'image/gif') return true;
  if (file.type !== 'image/webp' && file.type !== 'image/avif') return false;
  const head = new TextDecoder('latin1').decode(await file.slice(0, 64).arrayBuffer());
  return head.includes('ANIM') || head.includes('avis');
}

return async function stampPhoto(file) {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type) || await moves(file)) return file;
  const src = URL.createObjectURL(file);
  try {
    const [im, mark] = await Promise.all([picture(src), picture('assets/img/brand/watermark.png')]);
    const k = Math.min(1, LONGEST / Math.max(im.naturalWidth, im.naturalHeight));
    const W = Math.round(im.naturalWidth * k), H = Math.round(im.naturalHeight * k);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, 0, 0, W, H);

    const side = Math.min(W, H), gap = Math.round(side * .035);
    const w = Math.round(side * .22), h = Math.round(w * mark.naturalHeight / mark.naturalWidth);
    const l = Math.floor((W - side) / 2) + gap, t = Math.floor((H - side) / 2) + gap;
    const r = W - l - w, b = H - t - h;
    const spots = [[l, b, 0], [r, b, .4], [l, t, 4], [r, t, 4]]
      .map(([x, y, extra]) => ({ x, y, score: busy(ctx, x, y, w, h) + extra }))
      .sort((p, q) => p.score - q.score);
    ctx.globalAlpha = .88;
    ctx.drawImage(mark, spots[0].x, spots[0].y, w, h);

    /* PNG stays PNG only to keep see-through edges */
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(ok => cv.toBlob(ok, type, .9));
    if (!blob) throw new Error('That photo could not be watermarked');
    const name = file.name.replace(/\.[^.]*$/, '') + (type === 'image/png' ? '.png' : '.jpg');
    return new File([blob], name, { type });
  } finally { URL.revokeObjectURL(src); }
};
})();
