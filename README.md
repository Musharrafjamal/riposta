# Riposta

**The answer, instantly.**

*/ri-POH-sta/* — Italian for *the answer*. In fencing, the riposte is the
counter-strike thrown the instant you parry: the move defined by how fast it
follows the attack.

A stealth desktop overlay that listens to a live call, transcribes the interviewer
in real time, and streams an AI answer grounded in your uploaded resume and
documents — while staying invisible to screen sharing, the taskbar, and Alt-Tab,
and fully controllable by keyboard.

Built with Electron + React + Vite. Windows-first.

> **It installs as "Notes." That's deliberate.** The executable, the process, the
> install folder and the settings directory all carry a forgettable name — a tool
> that hands you the answer shouldn't be seen doing it. The brand lives on this
> page; the binary stays quiet. See [BRAND.md](./BRAND.md).

## Setup

1. **Install deps** (already done if you scaffolded here):
   ```
   npm install
   ```
2. **Add API keys.** Copy `.env.example` to `.env` and fill in:
   ```
   DEEPGRAM_API_KEY=...      # https://console.deepgram.com  (streaming STT)
   AI_GATEWAY_API_KEY=...    # https://vercel.com/docs/ai-gateway  (one key → Claude/GPT/Gemini/DeepSeek/Kimi/…)
   ```
   **The AI Gateway free tier** ($5 credit) blocks premium models (Claude, Gemini 3)
   and rate-limits after a burst. The default model is **`openai/gpt-4.1-mini`** —
   free-tier accessible, non-reasoning, ~1.4s to first token, ~$0.00015/answer.
   Avoid the `gpt-5.x` models for live use: they're reasoning models and add ~10s
   latency before the first token. Add paid credits to use premium models.
   In a packaged build there is no `.env`; the app also reads
   `%APPDATA%/Notes/keys.json` → `{ "deepgram": "...", "gateway": "..." }`.
3. **Run it:**
   ```
   npm start
   ```

## Using it

- Click the **status dot / "Idle"** in the header (or press **Ctrl+Shift+L**) to
  start listening. It captures your **system audio** (the interviewer), so
  headphones are fine.
- Open **Settings** (gear icon) to upload your **resume** and **documents**
  (PDF / DOCX / TXT / MD), add **extra instructions**, pick the **model**, set the
  **language**, and optionally capture your mic too.
- When the interviewer finishes a sentence, an answer streams into the **Answer**
  pane automatically. Press **Ctrl+Enter** to re-answer the last question.

## Keyboard shortcuts (global — work even when the overlay isn't focused)

| Action | Shortcut |
|---|---|
| Show / hide overlay | `Ctrl+\` |
| Panic hide (instant, stops listening) | `Ctrl+Shift+Q` |
| Listen on/off | `Ctrl+Shift+L` |
| Answer now (re-answer last question) | `Ctrl+Enter` |
| Opacity up / down | `Ctrl+Shift+]` / `Ctrl+Shift+[` |
| Move overlay | `Ctrl+Alt+Arrows` |
| Snap to corner | `Ctrl+Shift+C` |
| Toggle click-through | `Ctrl+Shift+M` |
| Scroll answer | `Ctrl+Shift+PgUp` / `PgDn` |
| New session (clear) | `Ctrl+Shift+N` |

## Stealth — what actually works

- **Invisible on screen share / recording:** `setContentProtection(true)` →
  `WDA_EXCLUDEFROMCAPTURE` on Windows 10 2004+. The window is fully excluded from
  capture. **Verify this on a real Zoom/Meet/Teams share before relying on it.**
- **Invisible in taskbar and Alt-Tab:** frameless + `skipTaskbar`.
- **macOS caveat:** screen-share hiding is only partial on macOS 15+ (Apple's
  ScreenCaptureKit ignores the flag). Windows is the reliable target.
- **"Invisible in Task Manager" is not a real OS feature.** The realistic version
  is the discreet process name (`productName: "Notes"`); the process still exists.

## Build a Windows installer

```
npm run make
```

## Notes

- Cost is roughly **$0.40–0.95 per interview hour** (Deepgram + LLM). Cheaper
  models (Gemini Flash-Lite, DeepSeek, Kimi) are in the selector.
- STT audio streams to Deepgram's cloud (the speed tradeoff).
- **Prompt caching** is built in: the static resume/docs ride as a cached content
  block, so Anthropic bills them at ~10% on repeat questions (OpenAI/Gemini/DeepSeek
  cache automatically). The **latency HUD** (top-right of the Answer pane) shows
  time-to-first-token, total time, tokens, and cache hits — toggle it in Settings.
- Model ids in `src/shared/models.ts` are live gateway slugs (Aug 2026). If one
  404s, list `https://ai-gateway.vercel.sh/v1/models` and swap in the current slug.
