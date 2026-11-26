# makefun-archipelago-rescue

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Kiowayyy2109/makefun-archipelago-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Kiowayyy2109/makefun-archipelago-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**Archipelago Rescue** — a seaplane delivery flight. A clinic on Isla Serena is out of medicine, and the only way in is by air: take off from the lagoon in a twin-float seaplane, thread six golden rings slaloming up the archipelago, and set down gently on the island's runway strip. A full chase-camera 3D view over a seeded island chain, with a working flight model (throttle, bank, pitch, stalls, water landings and take-offs), live instruments — altitude, speed, vertical speed, compass strip and attitude gauge — and scoring for rings, landing quality and time.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

- **W / S** — throttle up / down
- **Arrow keys** — bank and pitch (the mouse steers too)
- **Enter / click** — start · **R** — restart · **P** — pause

Gentle water arrivals just float — throttle up and lift off again. Come at the island too fast or too steep and the delivery is lost.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # copies game/ + screenshots/, writes dossier.json
```

The game is plain static files under `game/` — no library, no build step, no network. Screenshots are deterministic renders of the game's own scenes (`game/src/shots.js`, driven by `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=CHRW-KCFF&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
