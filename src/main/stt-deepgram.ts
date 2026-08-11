import WebSocket from 'ws';
import type { TranscriptEvent } from '../shared/ipc';

// Direct Deepgram streaming WebSocket (nova-3). We hit the documented endpoint
// rather than the SDK — the wire protocol is stable, the v5 SDK is not.
// ponytail: raw WS over the churny generated SDK; upgrade only if DG changes the protocol.

export interface DeepgramCallbacks {
  onTranscript: (t: TranscriptEvent) => void;
  onUtteranceEnd: () => void;
  onOpen?: () => void;
  onError: (msg: string) => void;
  onClose?: () => void;
}

const KEEPALIVE_MS = 5000;

export class DeepgramSession {
  private ws?: WebSocket;
  private keepAlive?: ReturnType<typeof setInterval>;
  private open = false;

  constructor(
    private key: string,
    private language: string,
    private cb: DeepgramCallbacks,
    private keyterms: string[] = [],
  ) {}

  start(): void {
    const params = new URLSearchParams({
      model: 'nova-3',
      language: this.language || 'en',
      encoding: 'linear16',
      sample_rate: '16000',
      channels: '1',
      interim_results: 'true',
      smart_format: 'true', // already enables punctuation — `punctuate` would be redundant
      endpointing: '300',
      utterance_end_ms: '1000',
      vad_events: 'true',
    });
    // Nova-3 keyterm prompting. MUST be repeated keys (an object literal can't express those),
    // and `keywords` — the Nova-2 parameter — silently does nothing here.
    for (const t of this.keyterms) params.append('keyterm', t);
    const url = `wss://api.deepgram.com/v1/listen?${params.toString()}`;
    const ws = new WebSocket(url, { headers: { Authorization: `Token ${this.key}` } });
    this.ws = ws;

    ws.on('open', () => {
      this.open = true;
      this.keepAlive = setInterval(() => {
        if (this.open) ws.send(JSON.stringify({ type: 'KeepAlive' }));
      }, KEEPALIVE_MS);
      this.cb.onOpen?.();
    });

    ws.on('message', (raw: WebSocket.RawData) => {
      let msg: any;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (msg.type === 'Results') {
        const text: string = msg.channel?.alternatives?.[0]?.transcript ?? '';
        if (text.trim()) {
          this.cb.onTranscript({
            text,
            isFinal: !!msg.is_final,
            speech_final: !!msg.speech_final,
          });
        }
      } else if (msg.type === 'UtteranceEnd') {
        this.cb.onUtteranceEnd();
      }
    });

    ws.on('error', (err) => this.cb.onError(String(err?.message || err)));
    ws.on('close', () => {
      this.open = false;
      if (this.keepAlive) clearInterval(this.keepAlive);
      this.cb.onClose?.();
    });
  }

  send(chunk: Buffer): void {
    if (this.open && this.ws) this.ws.send(chunk);
  }

  stop(): void {
    if (this.keepAlive) clearInterval(this.keepAlive);
    if (this.ws && this.open) {
      try {
        this.ws.send(JSON.stringify({ type: 'CloseStream' }));
      } catch {
        /* ignore */
      }
    }
    this.open = false;
    this.ws?.close();
    this.ws = undefined;
  }
}
