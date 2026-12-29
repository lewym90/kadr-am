// Zbiera dźwięk z mikrofonu w kawałki po ok. 0,1 s i oddaje je asystentowi.
registerProcessor('mikrofon', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(4096); this.n = 0; }
  process([[k]]) {
    if (k) for (let i = 0; i < k.length; i++) { this.b[this.n++] = k[i]; if (this.n === this.b.length) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(4096); this.n = 0; } }
    return true;
  }
});
