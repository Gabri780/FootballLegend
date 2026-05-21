# Phase 4: Persistence Hardening & BitLife UI Shell - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-21
**Phase:** 4-persistence-hardening-bitlife-ui-shell
**Areas discussed:** Shell & navigation, Save-slot UX, History view, Accessibility & perf
**Language:** Conducted in Spanish at user request; log written in English (Phase 2 & 3 precedent).

---

## Shell & navigation

### Navigation model
| Option | Description | Selected |
|--------|-------------|----------|
| Bottom tab bar | Persistent tabs wrapping the stack | |
| Hub-centric + rows | A home Hub with category rows, no fixed bar | |
| BitLife feed + action bar | Scrollable event feed + AVANZAR + icon bar | |

**User's choice:** Asked for a recommendation → accepted the **hybrid** (bottom tabs + Carrera home tab = BitLife feed with AVANZAR). [D-01]
**Notes:** Claude recommended the hybrid: tabs guarantee ≤3-tap and separate football/life; the feed gives BitLife soul. User confirmed.

### Tab set
| Option | Description | Selected |
|--------|-------------|----------|
| 4: Carrera/Vida/Historial/Ajustes | Balanced | |
| 3: Carrera/Vida/Más | Leanest bar | |
| 5: + Equipo/Mundo | Adds a football-world tab | ✓ |

**User's choice:** **5 tabs** — Carrera / Vida / Equipo-Mundo / Historial / Ajustes. [D-02]
**Notes:** Flagged: verify 5 icons+labels fit on low-end width.

### AVANZAR placement
| Option | Description | Selected |
|--------|-------------|----------|
| Carrera feed only | BitLife-style, under the feed | ✓ |
| Global persistent | Always-visible advance button | |
| You decide | Planner's call | |

**User's choice:** **Carrera feed only.** [D-03]

### Feed content
| Option | Description | Selected |
|--------|-------------|----------|
| Mixed chronological feed | Matches + life + cascades; big = modal | ✓ |
| Football-only feed | Life stays in Vida badge queue | |
| You decide | Planner's call | |

**User's choice:** **Mixed chronological feed**; big decisions still interrupt as modals. [D-04]

### Equipo/Mundo content
| Option | Description | Selected |
|--------|-------------|----------|
| Tables + leagues + national team | Full world data | ✓ (extended) |
| Own league + national team only | Leaner | |
| You decide | Planner's call | |

**User's choice:** Tables + leagues + national team + **goleadores** + asked "anything else?" → Claude proposed **3 sub-sections (Liga · Copas · Selección)** with top scorers + star ranking as rows inside Liga; user confirmed. [D-05]
**Notes:** Live in-season top-scorers leaderboard flagged as possible new aggregation.

### Persistent header
| Option | Description | Selected |
|--------|-------------|----------|
| Persistent header | Age/club/€/reputation strip on main tabs | ✓ |
| Carrera/Vida only | Header only where it helps | |
| No global header | Per-screen as today | |

**User's choice:** **Persistent header.** [D-06] Exact value set → CD-05.

### Motion / animations
| Option | Description | Selected |
|--------|-------------|----------|
| Selective micro-animations | Reanimated on high-value gestures, measured | ✓ |
| Stay sober (no Reanimated) | Default transitions only | |
| You decide | Planner's call | |

**User's choice:** **Selective micro-animations.** [D-07]

### Interrupt modals vs tabs
| Option | Description | Selected |
|--------|-------------|----------|
| Global blocking modal layer | Must resolve before navigating | ✓ |
| Modal but navigable | Can postpone via badge | |
| You decide | Planner's call | |

**User's choice:** **Global blocking modal layer.** [D-08]

### Iconography
| Option | Description | Selected |
|--------|-------------|----------|
| Vector set (@expo/vector-icons) | Consistent, scalable, a11y-labelable | ✓ |
| Emoji | Zero-dep but inconsistent | |
| You decide | Planner's call | |

**User's choice:** **Vector icon set.** [D-09]

### Theme
| Option | Description | Selected |
|--------|-------------|----------|
| Both + toggle (follow OS) | Light & dark, OS default + override | ✓ |
| Light only | Classic BitLife | |
| Dark only | Modern | |

**User's choice:** **Both, follow OS, override in Ajustes.** [D-10]

### Android back button
| Option | Description | Selected |
|--------|-------------|----------|
| Conventional Android | Unwind / to Carrera / confirm exit | |
| You decide | Planner's call | ✓ |

**User's choice:** **You decide.** [CD-01]

---

## Save-slot UX

### Boot / entry
| Option | Description | Selected |
|--------|-------------|----------|
| Slot picker on launch | Pick/continue/new at startup | ✓ |
| Continue-last + manager | Direct into last career; manage elsewhere | |
| You decide | Planner's call | |

**User's choice:** **Slot picker on launch.** [D-11]
**Notes:** User briefly pivoted to History view mid-area, then returned to finish slots.

### Slot count & card
| Option | Description | Selected |
|--------|-------------|----------|
| 3 slots, rich card | Cap 3; name/club/age/season/OVR | ✓ |
| Unlimited, rich card | No cap, virtualized | |
| You decide count | Fix card, planner picks cap | |

**User's choice:** **3 slots, rich card.** [D-12]

### Cross-version save-compat (SC1)
| Option | Description | Selected |
|--------|-------------|----------|
| Permanent versioned golden corpus | Freeze a fixture per schemaVersion | |
| Current-version golden + framework | Freeze v3, scaffold for future | |
| You decide | Planner's call | ✓ |

**User's choice:** **You decide.** [CD-02] (Claude leans toward the versioned golden corpus.)

### Slot isolation
| Option | Description | Selected |
|--------|-------------|----------|
| Total isolation (principle) | Per-slot save/backup/history/RNG | |
| You decide | Planner's call | ✓ |

**User's choice:** **You decide.** [CD-03] (Isolation is a correctness requirement regardless.)

---

## History view

### Career-history structure
| Option | Description | Selected |
|--------|-------------|----------|
| Single chronological timeline | Mixed, grouped by season | ✓ |
| Per-season drill-down | Season list → detail | |
| Filterable by category | Tabs/filters | |

**User's choice:** **Single chronological timeline.** [D-14]
**Notes:** User first reframed the question toward a **palmarés** idea (see below) before answering structure.

### Match granularity
| Option | Description | Selected |
|--------|-------------|----------|
| Every match as a row | Max detail | |
| Highlights + season summary | Drill-down for match detail | ✓ |
| You decide | Planner's call | |

**User's choice:** **Highlights + per-season summary card, drill-down for matches.** [D-15]

### History navigation
| Option | Description | Selected |
|--------|-------------|----------|
| Jump-by-season | Index/sticky headers | ✓ |
| Scroll only | Continuous | |
| You decide | Planner's call | |

**User's choice:** **Jump-by-season.** [D-16]

### Palmarés / roll-of-honour (user-introduced)
| Option | Description | Selected |
|--------|-------------|----------|
| View in P4 + backfill deferred | Forward-filling palmarés now; historical data later | ✓ |
| View + backfill all in P4 | Pre-load N historical seasons now | |
| Note only (defer all) | Keep P4 strict to PERS-02 | |

**User's choice:** **View in Phase 4 (under Mundo), historical backfill deferred.** [D-13]
**Notes:** User wants yearly champions of leagues/Champions/Euros/World Cup/Ballon d'Or, and (deferred) the pre-2025-26 seasons pre-loaded with real winners. Claude surfaced the INFRA-04 legal constraint — real names can only ship as fictional in public builds.

---

## Accessibility & perf

### Large-text mode
| Option | Description | Selected |
|--------|-------------|----------|
| Respect OS scale | allowFontScaling, flexible layouts | ✓ |
| In-app toggle | App-controlled scaling | |
| Both | OS + in-app override | |

**User's choice:** **Respect OS font scale.** [D-17]

### Screen-reader labeling
| Option | Description | Selected |
|--------|-------------|----------|
| In primitives + CI check | Centralized + enforced | |
| Per-screen, no enforcement | Ad hoc | |
| You decide | Planner's call | ✓ |

**User's choice:** **You decide.** [CD-04] (Claude leans toward primitives + CI check, labels via t().)

### Low-end validation device
| Option | Description | Selected |
|--------|-------------|----------|
| Galaxy A14 (buy physical) | True low-end Android | |
| Low-end emulator profile | Interim proxy | ✓ |
| You decide | Planner's call | |

**User's choice:** **Low-end emulator profile** now; "later I'll pay Apple Developer and test on my iPhone." [D-18]
**Notes:** Claude flagged that an iPhone validates iOS but does NOT satisfy SC5 (low-end *Android*); SC5 stays partially verified (emulator proxy) until a physical low-end Android exists — phase verification must flag this.

---

## Claude's Discretion
- **CD-01** — Android hardware back-button behavior (react-navigation conventions; blocking interrupts not back-dismissable).
- **CD-02** — Cross-version save-compat testing policy (SC1); lean toward a versioned golden-save corpus.
- **CD-03** — Slot isolation scheme (MMKV key scheme + SQLite namespacing + life-log flush); total isolation required; destructive-confirm on delete (D-27 tone).
- **CD-04** — Screen-reader labeling enforcement (primitives + CI check, labels via t()).
- **CD-05** — Exact persistent-header value set (D-06).
- **CD-06** — Equipo/Mundo sub-section layout + whether live in-season top-scorers needs new aggregation (D-05).

## Deferred Ideas
- Pre-2025-26 historical palmarés backfill (real-shaped → fictional via dual-name) — content task, Phase 6 / backlog.
- Physical low-end Android device + true weekly SC5 verification — deferred until hardware bought.
- A 4th "Estrellas" sub-section in Equipo/Mundo — folded into Liga rows for now.
- In-app large-text toggle — cut in favor of OS font scale.
- Global persistent AVANZAR button — cut in favor of feed-only placement.
- Unlimited save slots — capped at 3.
