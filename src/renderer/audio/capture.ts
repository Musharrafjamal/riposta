import { CH } from '../../shared/ipc';

// Downsamples any input rate to 16 kHz mono PCM16 and reports RMS for VAD.
// Inlined as a Blob so no extra Vite/worklet build config is needed.
const WORKLET_SRC = `
class PCMProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    const ch = input && input[0];
    if (!ch) return true;
    const ratio = sampleRate / 16000;
    const outLen = Math.max(1, Math.floor(ch.length / ratio));
    const out = new Int16Array(outLen);
    let sumSq = 0;
    for (let i = 0; i < outLen; i++) {
      const idx = i * ratio;
      const i0 = Math.floor(idx);
      const frac = idx - i0;
      const s0 = ch[i0];
      const s1 = i0 + 1 < ch.length ? ch[i0 + 1] : s0;
      let s = s0 + (s1 - s0) * frac;
      if (s > 1) s = 1; else if (s < -1) s = -1;
      out[i] = s * 0x7fff;
      sumSq += s * s;
    }
    this.port.postMessage({ pcm: out.buffer, rms: Math.sqrt(sumSq / outLen) }, [out.buffer]);
    return true;
  }
}
registerProcessor('pcm-processor', PCMProcessor);
`;

export interface AudioCaptureOptions {
  mic: boolean;
  vad: boolean;
  onLevel?: (rms: number) => void;
}

export class AudioCapture {
  private ctx?: AudioContext;
  private node?: AudioWorkletNode;
  private sink?: GainNode;
  private streams: MediaStream[] = [];
  private speechUntil = 0;
  private readonly vadThreshold = 0.006;
  private readonly hangoverMs = 800;

  async start(opts: AudioCaptureOptions): Promise<void> {
    // System audio (the interviewer) via manual loopback mode.
    await window.api.invoke(CH.loopbackEnable);
    const sys = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    await window.api.invoke(CH.loopbackDisable);
    sys.getVideoTracks().forEach((t) => {
      t.stop();
      sys.removeTrack(t);
    });
    this.streams.push(sys);

    if (opts.mic) {
      try {
        const mic = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        this.streams.push(mic);
      } catch (err) {
        console.warn('[audio] mic unavailable', err);
      }
    }

    const ctx = new AudioContext();
    this.ctx = ctx;

    const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);

    const node = new AudioWorkletNode(ctx, 'pcm-processor');
    this.node = node;

    // Each source (system + optional mic) sums into the one worklet node.
    for (const s of this.streams) {
      if (s.getAudioTracks().length) ctx.createMediaStreamSource(s).connect(node);
    }

    // Keep the graph "pulled" without audibly replaying system audio: route
    // through a muted gain node to the destination.
    const sink = ctx.createGain();
    sink.gain.value = 0;
    this.sink = sink;
    node.connect(sink);
    sink.connect(ctx.destination);

    node.port.onmessage = (ev: MessageEvent) => {
      const { pcm, rms } = ev.data as { pcm: ArrayBuffer; rms: number };
      opts.onLevel?.(rms);
      if (opts.vad) {
        const now = performance.now();
        if (rms >= this.vadThreshold) this.speechUntil = now + this.hangoverMs;
        if (now > this.speechUntil) return; // gate out silence
      }
      window.api.send(CH.audioChunk, pcm);
    };
  }

  async stop(): Promise<void> {
    try {
      this.node?.disconnect();
      this.sink?.disconnect();
      this.streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      await this.ctx?.close();
    } finally {
      this.streams = [];
      this.node = undefined;
      this.sink = undefined;
      this.ctx = undefined;
    }
  }
}
