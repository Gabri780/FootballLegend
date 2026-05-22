# Phase 5: Spectator Drama — Live Match Engine - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-22
**Phase:** 5-spectator-drama-live-match-engine
**Language:** Discussion held in Spanish (Phase 2/3/4 precedent); log written in English.
**Areas discussed:** Live-mode scope (user-raised), Drama model & SC5, Beat pacing, Player framing, Live rating, Pre/post-match hooks, Penalty shootout, Trigger edge cases (Copa, player-not-playing), Beat tone/variety + header + skip (Claude's discretion)

---

## Live-mode scope — which matches trigger live (user-raised at area selection)

| Option | Description | Selected |
|--------|-------------|----------|
| Solo KO tardío (locked) | Live only on continental R16+, WC KO, Euros KO (CAR-03 literal) | |
| KO tardío + grandes finales | Add domestic cup final / title decider | |
| Opt-in en cualquier partido | Default aggregate; "watch live" button on any match incl. league | ✓ |
| Toda la liga en directo | All user matches live (reverses pacing decision) | |

**User's choice:** Opt-in en cualquier partido → **D-02**.
**Notes:** Surfaced the locked PROJECT.md pacing decision ("season-by-season default") before deciding. Opt-in honors the instinct without reversing it.

| Option | Description | Selected |
|--------|-------------|----------|
| Auto en KO + opt-in en el resto | Late KO forces live (CAR-03); everything else opt-in | ✓ |
| Todo opt-in, incluido el KO | Nothing forces live | |
| Auto en KO + opt-in + ajuste para desactivar | + a global skip-always setting | |

**User's choice:** Auto on KO + opt-in elsewhere → **D-01 / D-02**.

---

## Drama model & SC5 consistency

| Option | Description | Selected |
|--------|-------------|----------|
| A) Híbrido | Aggregate scoreline (SC5 exact) + per-minute textura layer | ✓ |
| B) Sim real minuto a minuto | ~90-tick emergent sim; SC5 calibration risk + 2nd resolution path | |
| C) Resultado primero, guionizar | Aggregate score + template beats; least emergent | |

**User's choice:** A) Híbrido → **D-05**. (User asked for pros/cons of each + a recommendation before deciding; full breakdown given, A recommended and chosen.)
**Notes:** A keeps SC5 trivial by construction and a single match-outcome engine.

| Option (beat pacing) | Description | Selected |
|--------|-------------|----------|
| Tap para avanzar | Player taps each beat (BitLife rhythm) | |
| Auto-temporizado | Beats play themselves, broadcast-style | ✓ |
| Híbrido auto + tap acelerar | Auto with tap-to-fast-forward | |

**User's choice:** Auto-temporizado → **D-06**.

---

## Player framing & live rating

| Option | Description | Selected |
|--------|-------------|----------|
| Protagonista + contexto de equipo | Player is the thread; team moments from his POV | (basis) |
| Casi solo el jugador | Almost only the player's actions | |
| Narración completa con jugador de hilo | Full broadcast, player as one protagonist | |

**User's choice (free text):** "Tiene que ser realista, el jugador es uno más en el equipo, si no tiene ocasiones y otro compañero sí, es lo que hay." → **D-08**.
**Notes:** Prominence is earned by synthesized involvement, not forced; framing stays 2nd-person.

| Option (live rating) | Description | Selected |
|--------|-------------|----------|
| Contribuciones amplias, según posición | Goals/assists/chances/defensive/saves up; misses/giveaways/fouls/cards down; position-weighted | ✓ |
| Solo goles y asistencias | Simple; unrealistic for GK/defenders | |
| Amplias + "momento clave" destacado | + big rating swings on key events | |

**User's choice:** Contribuciones amplias según posición → **D-09**.

---

## Pre/post-match agency hooks

| Option | Description | Selected |
|--------|-------------|----------|
| Pre: declaración/mentalidad a prensa | image + small morale bias | |
| Pre: gesto a familia/afición | relationships/image flavor | |
| Post: reacción mediática al resultado | reactive image (D-10) | |
| Post: celebración/dedicatoria o lamento | relationships/image/morale | |

**User's choice (free text):** "nada de esto, me parece muy arcade." → **D-13** (hooks dropped).

| Option (consequences) | Description | Selected |
|--------|-------------|----------|
| Directo 100% espectador; consecuencias orgánicas | Injury→injury engine, perf→form, press→reactive image later | ✓ |
| Espectador puro, sin consecuencias especiales | Live is presentation only | |

**User's choice:** Organic consequences via existing systems → **D-11 / D-12**.

---

## Penalty shootout micro-mode

| Option | Description | Selected |
|--------|-------------|----------|
| Lanza si le toca por orden (realista) | Player kicks if his turn arises; can end first | ✓ |
| Siempre lanza uno (garantizado) | Forced personal moment | |
| Sin foco especial en él | Team sequence, no player focus | |

**User's choice (free text):** "Opción 1, ¿y que el jugador elige por dónde tirar y potencia?" → **D-14 / D-15**, and raised the input question.
**Notes:** This led to the in-match-input discussion below.

| Option (penalty input) | Description | Selected |
|--------|-------------|----------|
| Excepción acotada: palo + potencia (solo su penalti) | Sole in-match input; requires doc amendments | ✓ |
| Espectador puro (sin elegir) | Preserves spectator-only pillar; no doc changes | |
| Excepción mínima: solo palo | Smaller input, same doc amendments | |

**User's choice (free text):** "Opción 1 y que sea balanceado y realista." → **D-16**.
**Notes:** Flagged clearly as the SINGLE in-match input of the game and the bright-line scope boundary. Honest tradeoff given: a penalty input reinforces "you ARE the player" (not coach) but contradicts the literal "no in-match input" text in PROJECT.md / CAR-04-05 / ROADMAP — these MUST be amended. Outcome blends choice + penalty/composure stat + keeper; not a guaranteed goal.

---

## Trigger edge cases

| Question | Options | Selected |
|----------|---------|----------|
| Copa América KO triggers live? | Sí, incluir Copa ✓ / No, solo WC+Euro | Sí → **D-03** |
| Team in KO but player not playing? | Aggregate (no live) ✓ / Live from bench | Aggregate → **D-04** |

---

## Claude's Discretion (user: "Confío en tu criterio")

- **Beat tone (D-17):** 2nd-person, concise, realistic, no arcade hyperbole, intensity up on big moments (SC4).
- **Beat variety (D-18):** Reuse Phase-3 D-06b locale-key variant pools per beat category; all via `t()`, no real names.
- **Persistent header values (D-10):** scoreline + crest glyph + minute + live rating + competition/round; ≤5 elements; UI-phase to finalize.
- **Skip behavior (D-07):** quick key-moments recap then final score (not a hard cut); consequences apply identically.
- Plus CD-01..CD-07 in CONTEXT.md (minute distribution, synthesized player line, penalty math, screen architecture, opt-in entry, input guard, SC5 comparison harness).

## Deferred Ideas

- Rewarded-ad gating of the opt-in live view → Phase 7.
- Full 90-tick emergent simulation → cut (SC5 risk); revisit post-v1 if needed.
- Auto-with-tap-to-accelerate pacing → cut for pure auto-timed.
- Live mode for matches the player isn't in → cut (no protagonist).
- Generalizing in-match input beyond penalties → forbidden (D-16).
