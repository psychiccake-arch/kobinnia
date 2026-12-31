// Runs next to the microphone and hands the sound over in small pieces.
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0; this.port.onmessage = () => { this.port.postMessage(this.b.slice(0, this.n)); this.port.postMessage('end'); this.done = true; }; }
  process([i]) { if (this.done) return false; const c = i[0]; if (c) for (const v of c) { this.b[this.n++] = v; if (this.n === 2048) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; }
});
