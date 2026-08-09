# Riposta — brand

**The answer, instantly.**
Support line: *Visible only to you.*

*/ri-POH-sta/* — Italian for *the answer*. In fencing, the riposte is the
counter-strike thrown the instant you parry: the fastest offensive move in the
sport, and the only one defined by how quickly it follows the attack. The
interviewer thrusts a question; you return it before they've finished. That is
`utterance_end` → `streamText` → the Answer pane, measured at ~1.4s TTFT.

It reads as "reply" to an English speaker with no Italian at all, so the name
explains the product on contact.

---

## Name architecture

Three surfaces, **opposite** requirements. This is the load-bearing rule:

| Surface | Requirement | Name |
|---|---|---|
| Public — site, repo, README, socials | memorable, ownable | **Riposta** |
| Shipped binary — `productName`, exe, `%APPDATA%`, Task Manager, install dir, file properties | **forgettable, invisible** | **Notes** |
| In-app — setup screen only (pre-call, content-protected) | one quiet brand touch | Riposta lockup |

The disguise is not a compromise to apologise for — it is the brand promise made
literal. The thing that hands you the answer must not be seen doing it. On the
download page, say so outright: *"It installs as 'Notes.' That's deliberate."*

`productName` stays `Notes`, which also means `%APPDATA%/Notes/keys.json` and
`settings.json` never move — no migration, no lost resume or settings.

**No string that ships to disk may carry the brand.** Not `appBundleId`, not
`package.json:name`, not `win32metadata`, not the window title. The check is in
[README](./README.md) → verification step 6: grep the packaged asar for `riposta`
and `interview`; both must return zero hits.

---

## Mark — the return stroke

A chevron with a motion echo behind it: the counter-strike, and the velocity it
carries. Two paths, nothing else. Source: [`assets/mark.svg`](./assets/mark.svg).

```
24×24 viewBox
trail:  M6 8l4 4-4 4     stroke var(--ink-3)  1.5  round  opacity .5
blade:  M12 6l7 6-7 6    stroke var(--brand)  2.5  round
```

Reads at 16px as a sharp chevron with a trailing ghost. Distinct in a category
that is otherwise entirely birds, ghosts, sparkles and chat bubbles.

**The mark is never the app icon.** `assets/icon.ico` is a deliberately bland
notes glyph — that is the disguise asset and it has the opposite job.

## Wordmark

`RIPOSTA` — uppercase, `letter-spacing: 0.14em`, the app's existing
`ui-sans-serif` stack, colour `--ink`. Mark sits left, gap = one cap height.
Uppercase tracking is what makes a short foreign word read as deliberate rather
than accidental. Source: [`assets/wordmark.svg`](./assets/wordmark.svg).

Put the pronunciation `/ri-POH-sta/` once on the site and once in the README.

## Colour

One token added; nothing else in the system moved.

```css
--brand: #e0a836;   /* brass — mark + wordmark only, never UI state */
```

`--accent: #6d78ff` keeps every functional job it has: the live pulse dot, focus
rings, the Send button, the stream caret, the required-field asterisk. `--warn:
#fbbf24` is untouched, so the click-through badge is unaffected. Brass on
graphite `#0d0d10` is ≈9.6:1 and reads as an instrument rather than an AI
product — no competitor in this category is warm.

## Voice

Clinical and calm. The existing UI copy is already correct and should not be
touched: `Heard`, `Answer`, `Waiting for audio…`, `Answers appear here as the
interviewer speaks.` No exclamation marks, no personality, no flourish.

The fencing idea belongs to the brand layer — site, README, mark. During a live
interview the user needs instantly-parseable state. The metaphor sells the
product; it must never slow down using it.

## Do not

- Put fencing or duelling language in UI copy.
- Use `--brand` brass for any UI state, affordance, or focus treatment.
- Ship the Riposta mark as the app icon, installer icon, or window icon.
- Put "Riposta" in `appBundleId`, `package.json:name`, `win32metadata`, or the
  document title.
- Add the brand to `SessionOverlay` — it stays a pure HUD.

---

## Prior art checked (do not re-propose)

| Name | Verdict |
|---|---|
| Cuecard | live direct competitor — "private AI copilot for interviews, meetings, presentations" |
| Souffleur | `souffleur.ai` is live — a German AI conversation coach, same category |
| Poise | two AI speech/conversation coach apps |
| Sotto | taken 3× (dictation, translation, SMS marketing) |
| Understudy | taken 3× incl. an open-source desktop AI agent |
| Onbook | clean, but the theatre reference needed decoding before the product landed |
| Talkback | best semantics + free `.com`, but Google's Android TalkBack owns the search term |

Category roster, for lane-avoidance: Parakeet, Cluely, Final Round AI, GhostPilot
AI, LockedIn AI, Sensei AI, Verve AI, AceRound AI, OphyAI, Linkjob AI, GeekBye,
AssistBee, InterviewSidekick, ShadeCoder. The category is ~90%
literal-descriptive plus an "AI" suffix; a non-literal name is itself
differentiation.

## Open items

1. **Register `riposta.ai`** — verified unregistered Aug 2026. `riposta.com` is
   parked on Namecheap default NS and is probably buyable.
2. **Rotate the keys in `.env`** before the first public push — it holds a live
   Deepgram key and a live `vck_…` gateway key. Gitignored and never committed,
   but a public repo is one `git add -A` away from disclosure.
3. Run a real **USPTO Class 9/42 clearance search** before filing or spending.
   The check done here was web search + DNS, not clearance.
