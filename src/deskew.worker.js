// Find the rotation with the clearest horizontal rows of ink.
function bestAngle(pixels, w, h) {
  const samples = [];
  for (let y = Math.floor(h * 0.05); y < h * 0.95; y++)
    for (let x = Math.floor(w * 0.05); x < w * 0.95; x++) {
      const i = (y * w + x) * 4;
      if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 435) samples.push(x, y);
    }
  if (samples.length < 250 || samples.length > w * h * 0.8)
    throw Error("No clear text lines found. Adjust the angle manually.");
  let best = 0,
    max = -1;
  const hist = new Uint32Array(h + 2 * w + 3);
  for (let a = -80; a <= 80; a++) {
    const slope = Math.tan((a * Math.PI) / 1800);
    hist.fill(0);
    for (let i = 0; i < samples.length; i += 2)
      hist[w + Math.round(samples[i + 1] + samples[i] * slope)]++;
    let score = 0;
    for (const count of hist) score += count * count;
    if (score > max) {
      max = score;
      best = a / 10;
    }
  }
  return best;
}

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ angle: bestAngle(data.pixels, data.w, data.h) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
