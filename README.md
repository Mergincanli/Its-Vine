# Its Vine!

A six-minute, mouse-only 2D physics game for desktop browsers. You steer a growing vine with
a small lantern, from a seed under the pavement, up the front of a brownstone, to an empty
window box under the roof, where it blooms.

The vine is a chain of jointed physics bodies. Everything you see is drawn by code and every
sound is synthesised: there are no image, font or audio files.

## Play

| Input | Action |
| --- | --- |
| Move the pointer | Moves the lantern. The tip leans toward it. |
| Hold left button | Grow toward the lantern. |
| Hold right button | Wither back from the tip. |
| Hold both for 1 second | Re-sprout at the last water. |

A pen works too: the tip grows and the barrel button withers back. There is no keyboard.

## Run, build, test

Needs Node 22.18 or newer.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`npm run build` type-checks and writes a static site to `dist/`. The first load is about
1.5 MB gzipped (most of it the physics engine's WebAssembly, inlined).

```bash
npm test
```

The tests run headlessly in Node: the feel targets for the vine, the length budget, the
rootlet rules, the insect rules, and every recorded solution.

## Deploy

`dist/` is plain static files with relative paths (`base: './'`), so it can be served from
any folder on any static host:

1. `npm run build`
2. Upload the contents of `dist/` to the host (GitHub Pages, Netlify, an S3 bucket, any web server).
3. Open `index.html` over http(s). It will not run from `file://`, because browsers block module scripts there.

Nothing is deployed by this repository.

## Dev pages

Switch them with a query string, or with a plain hash for hosts that drop the query string.
Hash words are joined by hyphens.

| Query | Hash | Page |
| --- | --- | --- |
| `?sandbox=1` | `#sandbox` | A grey test room with a slider for every vine value. |
| `?gallery=1` | `#gallery` | Every kit piece on a plain board. Click to step through the seven colour keys. |
| `?beat=3` | `#beat-3` | Start at a beat with the right length. |
| `?debug=1` | `#debug` | Overlay colliders, rootlets, zones, frame rate, draw calls and bodies. |
| `?watch=1` | `#watch` | Play the recorded full run, to watch and not play. |
| `?skip=1` | `#skip` | Skip the opening. |
| `?mute=1` | `#mute` | No sound. |

They combine: `?debug=1&beat=6` or `#debug-beat-6`.

## How it is put together

```
src/sim/        the simulation: pure TypeScript, no DOM, fixed 60 Hz, deterministic
  sim.ts          vine, joints, growth, length budget, rootlets, water, falls, beats
  insects.ts      beetles, moths, the birds on the wire
  pilot.ts        a waypoint pilot that drives the sim through the lantern and two buttons
  replay.ts       packs and plays back per-step input
  config.ts       every tunable, plus the TITLE and CREDIT constants
  dmath.ts        deterministic sin, cos and atan2, so replays match in every browser
src/level/
  house.ts        the one level record: colliders, waters, lamps, insect paths, beats
  solutions.ts    the pilot's solution for each beat
  dress.ts        draws the level's art from that same record
src/art/        the look: palette roles and keys, the curl, foliage, the shape kit
src/render/     three.js: the 4:5 stage, parallax layers, meshes, bloom and finish
src/scenes/     the game (also sandbox, debug, watch) and the gallery
src/audio/      Web Audio synthesis
replays/        recorded solutions: one per beat, the full run, two sandbox proofs
scripts/        solve (regenerate replays), shots (screenshots), tune (measure the feel)
tests/          vitest
```

**Level data.** `src/level/house.ts` is the single record. Physics reads its `shapes`; the art
is drawn from the same pieces by kit id, so what looks holdable is holdable. Every collider is
tagged `grip`, `slip` or `bounce`: outlined things grip, gradients slip.

**Replays are the solver.** Nobody records solutions by hand. `src/level/solutions.ts` holds a
closed-loop pilot script per beat; `npm run solve` runs them in Node and writes
`replays/*.json` (the lantern's world position and the two buttons for every 60 Hz step).
`npm test` replays each one tick for tick and fails if any no longer reaches its goal.
Rerun `npm run solve` after any physics or level change.

**Colour.** Each of the seven keys is stored as named roles (`ink`, `wall1`, `leaf2`, `red`,
`fig0`, ...). Every vertex carries a role, not a colour, and the whole frame blends from one
key to the next as the vine moves through the beats.

**The run log.** `log(event, data)` in `src/log.ts` writes to the console only: `run_start`,
`beat_start`, `beat_complete`, `fall`, `drink`, `snip`, `nibble`, `run_complete`, then a
per-beat table.

**Screenshots.** After a build, `npm run shots` plays the full-run replay in headless Chromium
and saves the gallery, the opening, three moments of every beat and the finale to `shots/`.
It also checks that no frame contains a pure black or pure white pixel, and writes
`shots/report.json`.

## Tuning

`npm run tune` prints the section-3 feel targets (span sag at 6, 9 and 12 segments, the
14-segment column, the 16-segment dangle period, what rootlets hold). Pass overrides as
`key=value`, for example `node scripts/tune.ts gravity=22 stiff=1200`. The sandbox page has
the same values on sliders.

## Credit

Visual language after the illustrations of Laura El. Unofficial prototype.

This is original work in a borrowed visual language. No image of her work is used anywhere,
nothing is traced, and her name appears only in the credit line on the end card (the `CREDIT`
constant in `src/sim/config.ts`). Every kit piece comes from a function with a stable id in
`src/art/kit/`, so any piece can be replaced later.
