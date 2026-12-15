> Historical team research notes. Prototype paths and earlier limitations below are retained as history; use README.md, Instructions.md and docs/ARCHITECTURE.md for current behavior.

# Sounds & Instruments in Strudel — what we need to consider

Sources: strudel.cc/learn/samples, /learn/synths, /workshop/first-sounds.
There are 4 main ways to make sound: **(1) drum samples**, **(2) other samples (pitched + unpitched)**,
**(3) built-in synths**, **(4) custom/loaded sounds**. Pitch is added on top with `note()` / `n()`.

> What our app loads right now: `src/controller/strudelEngine.ts` calls
> `samples('github:tidalcycles/dirt-samples')`. Synths (sine/saw/etc.) are built in.
> `gm_` soundfont instruments are **not** in `@strudel/web` by default. We probably don't need them, though: see "Things we found" below.

---

## 1. Percussion → drums (samples, played with `s()` / `sound()`)

    bd = bass drum (kick)
    sd = snare drum
    rim = rimshot
    cp = clap
    hh = hihat (closed)
    oh = open hihat
    lt = low tom
    mt = middle tom
    ht = high tom
    rd = ride cymbal
    cr = crash cymbal
    --- other percussion ---
    sh = shaker / maracas / cabasa
    cb = cowbell
    tb = tambourine
    perc = other percussion
    misc = miscellaneous
    fx = effects

Example: `s("bd sd [~ bd] sd, hh*16")`

### Within the block for the isntrument -- Drum machine banks: `.bank("...")`
Changes *which drum machine* the same `bd`/`sd`/... come from.
- RolandTR808, RolandTR909, RolandTR707, RolandTR505, RolandCompurhythm1000,
  AkaiLinn, RhythmAce, ViscoSpaceDrum (the docs say there are many more)
- `s("bd sd, hh*16").bank("RolandTR909")`
- Not every bank has every sound (e.g. some have no `cr`). 
--> maybe choose the drum beat, and then choose the bank after type able bank? but maybe give the top few?? 

### Variants: same sound, different sample
- `"hh:0 hh:1 hh:2"` in mini-notation, OR `.n("0 1 2")`
- Zero-based. No number = `:0`. Numbers past the end **wrap around** (TR909 hh has 4, so 4 = 0).
- **UI: a "variant" number picker on each sound block.**

---

## 2. Other samples (non-drum)
Played the same way as drums: `s("casio")`.
- Unpitched / texture: insect, wind, crow, space, metal, east, numbers, jazz
- Breakbeats (loops): breaks125, breaks165, amen. Usually used with `.loopAt()`, `.fit()`, `.chop()`, `.slice()`
- Pitched instruments: piano, casio (VCSL instrument samples are loaded by default on strudel.cc)
- Pitched samples can take notes: `note("c a f e").s("piano")`. The sampler picks the closest recorded pitch and repitches it.
- Full list is in the REPL "sounds" tab. **We'll need to decide which subset to show.**

Useful sample controls: `begin`, `end`, `speed` (negative = reverse), `loop`, `cut`, `clip`/`legato`,
`chop`, `striate`, `slice`, `splice`.

---

## 3. Synths (built in, no samples needed)
Other instruments are represented as **notes** and the **sound type** changes what they sound like.

### Basic waveforms
- `sine`, `sawtooth` (`saw`), `square`, `triangle`
- `note("c2 eb2 g2").s("sawtooth")`
- If you give only `note(...)` with no `s()`, the default is **triangle**.

### Noise
- `white`, `pink`, `brown`: `s("pink")`
- `crackle` with `.density(...)`
- `.noise(0.25)` adds noise to any oscillator

### Additive (custom waveform)
- `.s("user").partials([1, 0, 0.3, 0, 0.1])`: the strength of each harmonic
- `.phases([...])` sets the phase of each harmonic
- Probably too advanced for v1. **Maybe later as a "harmonics" slider bank.**

### Vibrato
- `.vib(4)`: speed in Hz. `.vibmod(0.5)`: depth in semitones (only works if `vib` is set)

### FM synthesis
- `.fm(2)` (alias `fmi`): modulation amount
- `.fmh(1.5)`: harmonicity ratio
- Envelope: `fmattack`, `fmdecay`, `fmsustain`, `fmenv("lin"|"exp")`
- Numbered versions (`fm2`, `fmh2`, ...) for multiple operators. **v1: just one fm + fmh slider.**

### Wavetables
- Any sample starting with `wt_`: `samples('bubo:waveforms')` then `.s("wt_flute")`
- Scan through it with `loopBegin` / `loopEnd`

### ZZFX (retro / game sounds)
- `z_sine`, `z_sawtooth`, `z_square`, `z_tan`, `z_noise`
- Has lots of its own params (`slide`, `pitchJump`, `zcrush`, `tremolo`, ...). **Probably out of scope.**

---

## 4. Custom / loaded sounds
- `samples('github:user/repo')`: loads that repo's `strudel.json`. **This is how we load dirt-samples.**
- `samples({ name: 'file.wav', name2: ['a.wav','b.wav'] }, baseUrl)`: your own map
- Pitched map: `samples({ moog: { g3: 'moog/...G3.wav' } }, ...)`, then `note(...).s("moog")`
- `samples('shabda:bass:4,hihat:4')`: pulls sounds from freesound.org
- `samples('shabda/speech:hello,world')`: text-to-speech samples
- `soundAlias('RolandTR808_bd', 'kick')`: rename a sound
- Samples **load lazily**, so the first hit may be silent. **UI: preload when a block is added?**
- `gm_` General MIDI instruments (e.g. `gm_flute`, `gm_acoustic_guitar_nylon`) need the soundfonts package. Not in our setup yet.

---

## Pitch / notes (applies to synths + pitched samples)
- `note("c4 e4 g4")`: letter + octave (`c#4`, `eb3`)
- `note("60 64 67")`: MIDI numbers
- `n("0 2 4").scale("C:major")`: scale degrees (beginner-friendly, can't play a "wrong" note)
- `freq(440)`: raw frequency
- **UI: a note picker / piano roll that outputs `note()`, plus a scale dropdown that outputs `n().scale()`.**
- (Couldn't load the /learn/notes page, so this section is from examples + general knowledge. Double-check it.)

---

## Sequences
Mini-notation inside the quotes controls timing (same for every sound type):
- `"bd sd"`: split the cycle evenly
- `~` rest, `*2` repeat faster, `[ ]` subdivide, `< >` alternate each cycle,
  `,` play at the same time (layers), `@2` stretch, `:n` variant

---

## Proposal: how to represent the instruments (prototype)

Prototype: `npm run dev`, then open http://localhost:5173/prototype.html (code in `src/prototype/`).

### What other editors do
- **GarageBand:** you pick a *track type* first (Drummer / Software Instrument / Audio). The **Library** on the
  left swaps the sound of the selected track (its "patch"), the **editor** at the bottom changes with the track
  type (drum grid vs. piano roll vs. audio region), and **Smart Controls** hold a few friendly knobs.
  Colour-coded by type: drums yellow, instruments green, audio blue.
- **Logic step sequencer / Ableton Drum Rack:** one *drum kit* is one track, with one **row per drum piece**.
  You don't make a separate track for every drum.
- **Piano roll (all DAWs):** rows = notes, keyboard on the left, columns = time. Many editors can lock the rows
  to a scale so beginners can't play a "wrong" note.

### The idea: 3 track types that map to Strudel
| Track type | Editor | Library (choose the sound) | Smart controls | Generated code |
|---|---|---|---|---|
| 🥁 **Drum Kit** | step grid, one row per drum (kick, snare, hi-hat…) | kit = `.bank()`: 6 popular kits + search all 68 | which sample per row (`bd:2`), add/remove drums | `s("[bd ~ ~ ~] ~, ~ [sd ~ ~ ~]").bank("RolandTR909")` |
| 🎹 **Instrument** | piano roll; rows limited to the chosen key + scale | Keys, Mallets, Strings, Winds, Synths | key, scale, octave; synths also get FM ("grit") + vibrato ("wobble") | `note("[[c4,e4,g4] ~ ~ ~]").s("piano")` |
| 🌊 **Sounds & Loops** | one lane of hits, or a stretched loop region | nature, breakbeats, voices, noise | sample number, loop length | `s("[wind ~ ~ ~]")` / `s("breaks125").loopAt(2)` |

This covers sections 1–3 above with one consistent model: **what kind of track → which sound → what pattern**.
Advanced sources (additive `partials`, wavetables, ZZFX, custom `samples()`) stay out of the beginner UI for now.

Other choices in the prototype:
- **16 steps per bar, tempo in BPM.** The code shows `setcpm(110/4)`, so users still see Strudel's real unit.
- **Code mirrors the grid.** Each beat becomes one `[ ]` group, and a silent beat becomes `~`. Selecting a track highlights its lines in the code panel.
- **Kits list what they have.** Drums a kit doesn't have are greyed out ("not in kit") and left out of the code.
  This answers the bank question: pick the beat first, then swap kits and see what still works.
- **Scale-locked piano roll.** Notes are stored as real pitches, so switching key or scale never deletes them. If some go off-screen, a hint says so.
- **Mute / Solo / volume** on every track (`.gain()`), like any DAW.

### Things we found while building it
- **We don't need `gm_` soundfonts for real instruments.** strudel.cc itself loads `piano.json`, `vcsl.json`
  (marimba, harp, sax, organ…) and `tidal-drum-machines.json` (all the `.bank()` kits) from
  `github.com/felixroos/dough-samples`. The prototype engine (`src/prototype/engine.ts`) loads these too.
- **Bug in the main app:** it only loads `dirt-samples`, which has **no `rim`, `oh` or `rd`**. So the
  Rimshot, Open hi-hat and Ride buttons are probably silent right now. Loading tidal-drum-machines + a default
  bank would fix it.
- **Kalimba and Ocarina (VCSL) don't load in Chrome.** Their folders have a comma in the name, so the download
  fails with `ERR_RESPONSE_HEADERS_MULTIPLE_CONTENT_DISPOSITION`. They're left out of the prototype.
- **`sax` exists in both** dirt-samples (unpitched) and VCSL (pitched), so the load order matters.
- All other sounds in the prototype were checked in Chrome, and none gave a "sound not found" error.

### Not in the prototype yet
- note length (every note is one step long), dragging blocks, clicking a sound to hear a preview,
  more than one bar of pattern, and an editable code panel.

---

## Open questions for the group
- Do we like the 3-track-type model? If so, port `src/prototype/` into the main model and components.
- Which instruments and kits make the v1 list? (Prototype: 19 instruments, 68 kits, 13 sounds and loops.)
- Should the piano roll start locked to a scale, or show all notes?
- How do we show bank/variant availability without loading every sample? *(Prototype answer: ship a
  small generated table, `src/prototype/drumKits.ts`.)*
