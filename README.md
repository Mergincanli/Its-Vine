# Its Vine!

A six-minute, mouse-only 2D physics game for desktop browsers. You steer a growing vine with
a small lantern, from a seed under the pavement, up the front of a brownstone, to an empty
window box under the roof, where it blooms.

The vine is a chain of jointed physics bodies. Everything you see is drawn by code: there are
no image or font files. The piano piece, "A Windowful of Sun", is recorded and follows the
player up the house; every other sound is synthesised.

**Play it: https://mergincanli.github.io/Its-Vine/** (desktop browser, mouse, sound on)

## Play

| Input | Action |
| --- | --- |
| Move the pointer | Moves the lantern. The tip leans toward it. |
| Hold left button | Grow toward the lantern. |
| Hold right button | Wither back from the tip. |
| Hold both for 1 second | Re-sprout at the last checkpoint. |

A pen works too: the tip grows and the barrel button withers back. There is no keyboard.

### Reading the picture

Nothing is explained in words, so everything has a sign:

- **Gold means go there.** A bud stands at every checkpoint and the next one glows. When the vine
  reaches it the flower opens, and a light runs along the way up to the next bud. If that one is
  out of sight the camera goes along to look and comes back (a click calls it back sooner). While
  it is out of the frame, a gold mark at the frame's edge points to it.
- **Moss means hold.** The same fresh green in every level grows on each face that will carry
  the vine, and nowhere else. It lights up as the lantern or the tip comes near.
- **A running glint** means slick. **Stripes** mean bouncy.
- **The dots ahead of the tip** show the path the vine will really take. They end in two open
  rootlets (it will hold), sliding chevrons (it will slip), small arcs (it will bounce) or a
  red bar (no room).
- **The ring round the lantern** is the stem left to grow, one leaf for each segment. When it is
  empty a water drop appears.
- **Red strokes at the tip** and a knock mean it has met a wall. It then backs out by itself.
- **A firefly** comes after 13 seconds without progress and flies the way on, or straight to
  water if that is what is missing. Later a small mouse shows which button would help.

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
1.5 MB gzipped (most of it the physics engine's WebAssembly, inlined) and 0.7 MB of music. The
other 5 MB of music follow during play, one loop ahead of the player.

On a machine that stays under about 48 frames a second during play the game lowers its own sharpness in
steps (`?debug=1` shows the current level). It never slows the simulation to look better.

```bash
npm test
```

The tests run headlessly in Node: the feel targets for the vine, the length budget, the
rootlet rules, the insect rules, every recorded solution, that each solid's drawing covers its
collider, that growth never stops in silence, that everything the vine holds on to is marked,
that no foreground leaf hides the way on, and the way the music follows the player.

## Deploy

`dist/` is plain static files with relative paths (`base: './'`), so it can be served from
any folder on any static host:

1. `npm run build`
2. Upload the contents of `dist/` to the host (GitHub Pages, Netlify, an S3 bucket, any web server).
3. Open `index.html` over http(s). It will not run from `file://`, because browsers block module scripts there.

The live page is GitHub Pages serving the `gh-pages` branch, which holds only the contents of
`dist/` and an empty `.nojekyll`. A push to `main` does not change it: to update the page, build,
then commit the new `dist/` to `gh-pages`.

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
  progress.ts     how far along the player is, for the firefly and the music
  config.ts       every tunable, plus the TITLE and CREDIT constants
  dmath.ts        deterministic sin, cos and atan2, so replays match in every browser
src/level/
  house.ts        the one level record: colliders, waters, lamps, insect paths, beats
  solutions.ts    the pilot's solution for each beat
  dress.ts        draws the level's art from that same record
  plant.ts        the planting: a garden of its own for every stretch
  edges.ts        every face that holds, for the moss and the glow
  buds.ts         the checkpoints a player sees, and the way from anywhere to the next
  veil.ts         draws the foreground leaves aside where they would hide the way
  route.ts        the way up, written by scripts/route.ts
src/art/        the look: palette roles and keys, the lock, scrolls, the shape kit
src/render/     waymarks (the gold buds and the camera trip), guide (aim, ring, firefly); three.js: the 4:5 stage, parallax layers, stepped light, wet street, finish
src/scenes/     the game (also sandbox, debug, watch) and the gallery
src/audio/      sound
  loops/          the piano piece: a loop for each beat and a closing phrase
  places.ts       their lengths, phrase starts and the notes that fit
  conductor.ts    decides when the piece moves on
  music.ts        fetches and plays the loops; synth.ts has the weather and the small noises
replays/        recorded solutions: one per beat, a second way for beat 3, the full run, two sandbox proofs
scripts/        solve (regenerate replays), shots (screenshots), tune (measure the feel),
                stuck (clumsy players), lost (players who do not know the way), loops (make the music files), route (the way up)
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

**The lock.** All foliage is drawn from one unit in `src/art/locks.ts`: a tapering tress whose
tip curls into a hook, with hairlines that follow its flow. Locks fan out of a *puff* like
tiles, and puffs stack into a *mass*, light on top and dark underneath. Leaves, hedges, roots,
clouds, hair, coat hems and the vine's own leaves use the same shape.

**Line and light.** Things that hold the vine are drawn with a full dark line and a lit top
edge; slick things are lineless gradients; the backdrop, and dressing on a solid that does not
itself hold (railings, legs, brackets), uses a softer line. `tests/art.test.ts` enforces this
both ways: every solid is covered by its drawing, and no full line strays from a solid.

Light on a surface is two flat, hard-edged steps, done in the fragment shader so it lifts the
drawing and keeps its lines, and foliage within reach of a light switches to a second set of
tones.

**Colour.** Each of the seven keys is stored as named roles (`ink`, `wall1`, `leaf2`, `red`,
`fig0`, ...). Every vertex carries a role, not a colour, and the whole frame blends from one
key to the next as the vine moves through the beats. Every key keeps the same value structure:
pale sky and mist, dark house and trees, small warm lights.

**The planting.** `src/art/kit/flora.ts` holds the flowers and leaves (wisteria, roses,
hydrangeas, morning glories, toadstools, sunflowers and so on), and `src/level/plant.ts` gives
each stretch its own mix. Flowers have their own colour roles, so the same bush is pink at the
door, violet in the wind and gold at sunrise. They open a little wider as the vine passes.

**The music.** The piece came as ten 48 kHz WAV loops, one for each beat. The next one starts
once the player has got there, at the start of a phrase (at most about six seconds later, nine
underground), with a crossfade of 0.3 s; at the end of a loop it simply follows. A player who is
stuck for 14 seconds hears the piano step back, half as loud and as if from the next room,
until they get further. The finale lets the last loop finish and adds the closing phrase. Water
and falls answer on bells tuned to the section. If a file does not arrive, the loop before it
plays on and the game tries again.

`node scripts/loops.ts <folder>` turns the WAVs into the files in `src/audio/loops/` (it needs
ffmpeg). Each file repeats a quarter of a second of its other end on both sides, so the silence
an MP3 encoder adds is never heard. The delivered loops leave out the final cadence. The closing
phrase is therefore made from the sunrise loop: its first bars once more, with the last chord
left to ring. With the full recording, `node scripts/loops.ts <folder> ItsVine_Full.wav` cuts
the real one. The phrase starts in `src/audio/places.ts` were measured from the recordings.

**Clumsy players.** `node scripts/stuck.ts` lets bots with poor aim loose in every stretch and
reports each time holding the button did nothing for more than a second.

**The ending.** `node scripts/ending.ts [player]` lets a clumsy player reach the window in the
built page and then builds every frame a 60 Hz screen would show, up to the credits. It fails if
anything throws, a frame takes too long, or the vine leaves the wall. `tests/ending.test.ts`
checks the same things without a browser: whatever grows from nothing must be cheap at every
size, and the vine must still be on the wall 20 seconds after the win.

**Lost players.** `node scripts/lost.ts --who=up` lets loose bots who only know that up is good;
`--who=bud` bots follow the light, badly. It counts who reaches the next checkpoint and how long
that takes (`--show` says where the others were).

**Checkpoints.** The stretch a player is in follows from where the vine is. The next stretch
counts as soon as the tip touches it. Any later one counts once the vine holds on there, and
skipped water is made up for, so no way up can leave the game behind the player. Each stretch is
a checkpoint from its first hold, and a vine that lies a storey below it comes up there again.

**The wet street** is a post pass that mirrors everything above the kerb line, darkens it,
smears it sideways and ripples it.

**The trail.** Withered stem stays on the wall as engraving: a wandering line that throws off
scrolls. In the finale each scroll opens into leaves, a rose or small blue flowers.

**The run log.** `log(event, data)` in `src/log.ts` writes to the console only: `run_start`,
`beat_start`, `beat_complete`, `fall`, `drink`, `snip`, `nibble`, `run_complete`, then a
per-beat table.

**Screenshots.** After a build:

- `npm run shots` plays the full-run replay in headless Chromium and saves the gallery, the
  opening, three moments of every beat and the finale to `shots/`. It counts pixels that are
  pure black or pure white outside weather, sparkles and lamp cores. Name parts to run fewer:
  `node scripts/shots.ts beats finale`.
- `npm run style` measures the beat screenshots last saved in `shots/` against the style rules: the share of the key
  colour, the share of light, the number of separate reds.
- `node scripts/reveal.ts [beat ...]` shows what happens at a checkpoint, and
  `node scripts/reveal-check.ts` tries the camera trip with a real mouse.
- `node scripts/frames.ts <dir> <tick,tick,...>` and `node scripts/still.ts <out.png>
  opening|finale <seconds>` grab single moments.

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
