import { CH } from '../../shared/ipc';

// PCM16 capture for Deepgram.
//
// The context is created AT 16 kHz so Chromium's polyphase resampler does the rate conversion
// properly. The previous inline decimator dropped input samples 124-127 of every 128-sample block
// (a periodic 375 Hz splice train), reset its read phase each block, delivered 15,750 samples/sec
// while declaring 16,000, and had no anti-alias filter — so 8-24 kHz folded back into the speech
// band and scrambled fricatives. At 16 kHz the loop below is exact passthrough and none of that
// can happen. The resampling branch is only a fallback for when the OS refuses a 16 kHz context,
// and it carries its read phase across blocks so it never drops samples.
//
// No client-side VAD: Deepgram's guidance is that silence is critical context for the model, and
// gating also clipped the unvoiced onset of every utterance. Server-side endpointing handles turns.
const FRAME = 1600; // ~100ms at 16 kHz — Deepgram's recommended chunk size

const WORKLET_SRC = `
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;    // fractional read position, CARRIED ACROSS BLOCKS
    this.tail = 0;   // last sample of the previous block, for interpolation across the seam
    this.acc = new Int16Array(${FRAME});
    this.n = 0;
    this.sumSq = 0;
  }

  emit() {
    const pcm = this.acc.slice(0, this.n);
    this.port.postMessage(
      { pcm: pcm.buffer, rms: Math.sqrt(this.sumSq / Math.max(1, this.n)) },
      [pcm.buffer],
    );
    this.n = 0;
    this.sumSq = 0;
  }

  push(s) {
    if (s > 1) s = 1; else if (s < -1) s = -1;
    this.sumSq += s * s;
    this.acc[this.n++] = s * 0x7fff;
    if (this.n >= ${FRAME}) this.emit();
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    if (this.ratio === 1) {
      for (let i = 0; i < ch.length; i++) this.push(ch[i]);
    } else {
      let p = this.pos;
      while (p < ch.length) {
        const i0 = Math.floor(p);
        const frac = p - i0;
        const s0 = i0 < 0 ? this.tail : ch[i0];
        const s1 = i0 + 1 < ch.length ? ch[i0 + 1] : ch[ch.length - 1];
        this.push(s0 + (s1 - s0) * frac);
        p += this.ratio;
      }
      this.pos = p - ch.length; // remainder carries into the next block — no samples dropped
      this.tail = ch[ch.length - 1];
    }
    return true;
  }
}
registerProcessor('pcm-processor', PCMProcessor);
`;

export interface AudioCaptureOptions {
  mic: boolean;
  onLevel?: (rms: number) => void;
}

export class AudioCapture {
  private ctx?: AudioContext;
  private node?: AudioWorkletNode;
  private sink?: GainNode;
  private streams: MediaStream[] = [];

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

    // Ask for 16 kHz directly. If the platform refuses, fall back — the worklet resamples
    // correctly either way, it's just an extra conversion.
    let ctx: AudioContext;
    try {
      ctx = new AudioContext({ sampleRate: 16000 });
    } catch {
      ctx = new AudioContext();
    }
    this.ctx = ctx;
    if (ctx.state === 'suspended') await ctx.resume();
    // A suspended/failed context renders NO audio at all and looks identical to "nobody spoke",
    // so fail loudly rather than transcribe silence forever.
    if (ctx.state !== 'running') throw new Error(`AudioContext is ${ctx.state} — no audio captured`);
    if (ctx.sampleRate !== 16000) {
      console.warn(`[audio] context is ${ctx.sampleRate}Hz, not 16000 — using fallback resampler`);
    }

    const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);

    // channelCount 1 + explicit => Chromium does a proper stereo downmix before we see it.
    // (Reading input[0] alone would ignore the right channel; hand-summing L+R would clip.)
    const node = new AudioWorkletNode(ctx, 'pcm-processor', {
      channelCount: 1,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
    });
    this.node = node;

    for (const s of this.streams) {
      if (s.getAudioTracks().length) ctx.createMediaStreamSource(s).connect(node);
    }

    // Keep the graph pulled without audibly replaying system audio.
    const sink = ctx.createGain();
    sink.gain.value = 0;
    this.sink = sink;
    node.connect(sink);
    sink.connect(ctx.destination);

    node.port.onmessage = (ev: MessageEvent) => {
      const { pcm, rms } = ev.data as { pcm: ArrayBuffer; rms: number };
      opts.onLevel?.(rms);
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
