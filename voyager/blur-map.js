(() => {
  "use strict";
  const cache = new Map();
  const size = 224,
    windowSize = 48,
    stride = 4,
    outputs = 13;
  const windows = (size - windowSize) / stride + 1;

  async function fetchRun(id) {
    const base = "demo/examples/" + id;
    const [json, binary] = await Promise.all([fetch(base + ".json"), fetch(base + "-blur.bin")]);
    if (!json.ok || !binary.ok) throw Error("Trace unavailable");
    const [trace, buffer] = await Promise.all([json.json(), binary.arrayBuffer()]);
    // Each window stores the re-routed score followed by GL-MCM layers 1 to 12.
    if (buffer.byteLength !== windows * windows * outputs * 4 || trace.example_name !== id) throw Error("Incomplete trace");
    const view = new DataView(buffer);
    const samples = new Float32Array(windows * windows * outputs);
    for (let i = 0; i < samples.length; i++) samples[i] = view.getFloat32(i * 4, true);

    if (!samples.every(Number.isFinite)) throw Error("Non-finite score");
    return { trace, samples, maps: new Map() };
  }
  // The walkthrough and the demo can display the same example at the same time.
  function load(id) {
    if (!cache.has(id)) {
      cache.set(
        id,
        fetchRun(id).catch((error) => {
          cache.delete(id);
          throw error;
        })
      );
    }
    return cache.get(id);
  }

  // Aggregate the score changes with 2D difference arrays at native crop resolution.
  function measure(run, layer) {
    if (run.maps.has(layer)) return run.maps.get(layer);
    const { trace, samples } = run;
    const ref = layer === 0 ? trace : layer === 12 ? trace.baseline : trace.layers[layer - 1];
    const pitch = size + 1;
    const sum = new Float64Array(pitch * pitch),
      count = new Int32Array(pitch * pitch);
    function add(array, i, v) {
      array[i] += v;
      array[i + windowSize] -= v;
      array[i + pitch * windowSize] -= v;
      array[i + pitch * windowSize + windowSize] += v;
    }
    let flips = 0;
    for (let k = 0; k < windows * windows; k++) {
      const index = stride * (Math.floor(k / windows) * pitch + (k % windows));
      const score = samples[k * outputs + layer];
      if ((layer === 0 || layer === 12) && score >= ref.threshold !== ref.score >= ref.threshold) flips++;
      add(sum, index, Math.abs(score - ref.score));
      add(count, index, 1);
    }
    const field = new Float64Array(size * size);
    let min = Infinity,
      max = 0;
    for (let y = 0; y < size; y++) {
      let value = 0,
        n = 0;
      for (let x = 0; x < size; x++) {
        const i = y * pitch + x;
        value += sum[i];
        n += count[i];
        sum[i] = value + (y ? sum[i - pitch] : 0);
        count[i] = n + (y ? count[i - pitch] : 0);
        const mean = sum[i] / count[i];
        field[y * size + x] = mean;
        max = Math.max(mean, max);
        min = Math.min(mean, min);
      }
    }
    // Heatmap only. The original photograph remains unmodified under the canvas.
    const ramp = [
      [10, 21, 57, 148],
      [49, 38, 107, 149],
      [130, 49, 111, 151],
      [212, 66, 63, 155],
      [255, 148, 40, 168],
      [255, 226, 100, 192],
      [255, 248, 174, 199],
    ];
    const overlay = document.createElement("canvas");
    overlay.width = overlay.height = size;
    const pen = overlay.getContext("2d");
    const img = pen.createImageData(size, size);
    // The fine contour follows the top decile of the measured sensitivity field.
    const cut = field.slice().sort()[Math.floor(0.9 * field.length)];
    field.forEach((value, i) => {
      const level = ((value - min) / (max - min || 1)) * (ramp.length - 1);
      const j = Math.min(Math.floor(level), ramp.length - 2);
      for (let c = 0; c < 4; c++) img.data[i * 4 + c] = ramp[j][c] + (level - j) * (ramp[j + 1][c] - ramp[j][c]);
    });
    pen.putImageData(img, 0, 0);
    if (max > min) {
      pen.beginPath();
      for (let y = 0; y < size - 1; y++)
        for (let x = 0; x < size - 1; x++) {
          const i = y * size + x;
          const a = field[i],
            b = field[i + 1],
            c = field[i + size + 1],
            d = field[i + size];
          let segment = false;
          const point = (u, v) => {
            if (segment) pen.lineTo(x + u + 0.5, y + v + 0.5);
            else pen.moveTo(x + u + 0.5, y + v + 0.5);
            segment = !segment;
          };
          if (a >= cut !== b >= cut) point((cut - a) / (b - a), 0);
          if (b >= cut !== c >= cut) point(1, (cut - b) / (c - b));
          if (d >= cut !== c >= cut) point((cut - d) / (c - d), 1);
          if (a >= cut !== d >= cut) point(0, (cut - a) / (d - a));
        }
      pen.lineWidth = 0.88;
      pen.strokeStyle = "rgba(255,248,181,.94)";
      pen.stroke();
    }
    const result = { overlay, flips };
    run.maps.set(layer, result);
    return result;
  }

  window.VoyagerBlurMap = { load, measure };
})();
