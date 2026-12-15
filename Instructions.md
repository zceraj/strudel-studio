# Run Strudel SOUS

No account, server backend, API key or database is required.

## Install and launch

Use Node.js 22.15 or newer and npm. CI uses Node 22; the delivered code was verified on Node 24.21.0 / npm 11.19.0 on Windows.

Extract the ZIP and open a terminal in the strudel-studio folder containing package.json:

```sh
npm ci
npm run dev -- --strictPort
```

Open http://localhost:5173. Stop the server with Ctrl+C. Start from the delivered source: these changes have not been pushed to the upstream GitHub repository.

A fresh online installation was attempted in this environment but registry DNS access was blocked. A fresh source-only directory successfully installed 343 packages from an integrity-checked offline cache and passed build, unit and native tests. See verification/REFINEMENT_RESULTS.md for the exact commands and limits. Do not assume copied node_modules proves clean installation.

## Make your first beat

1. Click **Drum Kit** on the sound shelf. The selected track opens its drum machine below the tracks.
2. In the **Kick** row, turn on steps **1** and **9**. These are the first cells of beats 1 and 3. Four steps make a beat; 16 steps make a bar.
3. Press **Play**. Some instruments may take a few seconds to load the first time. Press **Stop** at any time, including while loading.
4. Add **Grand Piano**, then select the **Pop** chord progression. Switch to **Notes** to draw notes or play the labeled piano keys. Record writes played notes into the pattern; previews alone do not record.
5. Adjust **Tempo**, track volume, **Mute** and **Solo**. Mute/Solo affect that track in the whole song. Each track's numbered bars control whether it participates in those bars of the selected section.
6. Open **Help** to reopen the five-tip guide. Tip 2 opens an existing drum track or adds one and highlights its real Kick cells. You can dismiss the guide at any time.

Use search to find instruments; each family can collapse. Every instrument can be clicked or dragged into the tracks. The **three-dot track button** contains Rename, Duplicate, Move up/down and Delete. Undo/Redo remain in the transport.

## Arrange and preserve music

Use the plus control beside the section lane to add an empty section, copy the selected section or reuse an existing section. **Copy** creates separate participation/length settings. **Reuse** links the same section definition. Track notes and drum patterns are shared throughout the song. Select **How sections work** for the explanation. Loop this section changes both playback and shown code. Its timeline is local to the pinned section, even while you inspect another section. Use Whole song in the timeline to leave it and reset to the song's beginning.

**Save draft** stores one composition in this browser. Autosave runs after a 600 ms editing pause. **Project > Export JSON** downloads a portable editable backup; **Project > Import JSON** validates and confirms replacement. **Project > Load example** and toolbar **Clear workspace** ask first. Clear is after Undo/Redo; Cancel returns focus to Clear and confirmed clearing focuses Undo. Undo can restore replaced/deleted music in the current session.

The code panel is read only. Select a track to highlight its lines; enable **Wrap lines** or scroll horizontally. **Copy code** and **Download code** use the exact shown program. At medium widths, open **Show code** and close with **Hide code** or Escape; on phones, code sits below the editor.

## Seek and follow playback

The Song playback timeline in Arrangement controls **actual musical playback**. Its handle is separate from section cards and track participation buttons.

- Click or drag the timeline before Play to choose a starting position; drag it while playing to seek without using Stop.
- Use Section to jump to a particular occurrence, including reused sections. Enter a one-based Bar and press Go for exact navigation in long songs.
- Focus Playback position: arrows move one sixteenth step; Shift+Left/Right moves one beat; Page Up/Down moves one bar; Home/End goes to the first/last step. Start returns to the beginning.
- Current/total time is the current position and duration of **one pass**, calculated from bars and tempo. Songs and section loops continue repeating at the end.
- Stop keeps the current musical phase; Play resumes there. A new/imported/cleared composition or a change between whole-song and section-loop scope resets the position.
- Follow playback is on initially. Tracks show the playing section and its participation bars. Turn it off to freeze the view, or select a section card to inspect/edit another section. Turning it back on resumes following without moving the audio.
- A section loop is pinned independently of the editing selection. Its timeline is local to that section. Whole song exits the loop and resets to the song beginning.

Seeking restarts the Strudel scheduler at a shifted musical position, with a short scheduling delay. Rapid dragging is coalesced over 45 ms. Old output/tails are disconnected; held notes/chords are re-attacked with remaining duration. This is musical seeking, not seamless sample-file scrubbing or reconstruction of earlier effects/envelope state. Position/follow preferences are not saved in JSON or Undo history.

## Checks and production

```sh
npm run lint
npm run format:check
npm run typecheck
npm run test:pure
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview -- --strictPort
```

Preview is http://localhost:4173. On Linux, browser setup may require npx playwright install --with-deps chromium. Tests and results are documented in Testing.md. Optional socket-free browser mode is described there.

For a GitHub Pages subpath in PowerShell:

```powershell
$env:BASE_PATH = '/strudel-studio/'
npm run build
Remove-Item Env:BASE_PATH
```

Serve the build and open the printed URL including the subpath. The existing workflow determines the repository path automatically; no deployment was performed here.

For reproducible production screenshots after building:

```sh
node scripts/capture-screenshots.mjs
```

This script renders the actual production files in Chromium with request interception, so it requires no web server. Remote manifests are empty fixtures; screenshots do not verify audible samples.

## Limits and final submission

Samples require internet access and a user click/tap to unlock browser audio. Browser storage is local to a device/profile/origin, has quotas and can be cleared; export JSON backups. Edit one draft in one tab. Imports are version-1 Strudel SOUS JSON, at most 2 MB; project limits include 32 tracks, 64 sections, 128 arrangement positions and 1/2/4/8-bar track loops.

No accounts, social publishing, full project library, master volume, audio/MP3 export, custom sample upload or arbitrary code import/editing is provided. Real listening, sample-host outages, native browser zoom, screen readers, Safari/Firefox and actual iOS/Android hardware require manual verification.

Before submitting, run tests/manual/GUI_REGRESSION.md, record results in a new dated log, review docs/GUI_REFINEMENT.md, and integrate the delivered files into a team branch without replacing unrelated teammate work.

## Refined controls and security checks

Drum type selects which drum plays in a row; Sample selects a variation without changing its rhythm. Hover, focus or activate the Sample help button to read its explanation; Escape dismisses it. Single sound means one catalogued variation; not in kit means unavailable and silent. These inventory counts do not confirm that remote sample URLs are reachable.

The enlarged lavender Strudel code strip is one button: activate its icon or text. At medium widths Escape collapses it and returns focus. Track options are the larger three-dot buttons. The transport count follows the composition, including history/import changes; four-beat musical timing is unchanged.

On a machine with npm registry access, run:

```sh
npm audit
npm audit --omit=dev
npm audit --json
npm audit --omit=dev --json
npm ls vitest tinypool @vitest/mocker cross-spawn minimatch --all
```

An audit network error is not zero vulnerabilities. Review docs/DEPENDENCY_SECURITY.md before changing dependencies. Do not apply a forced major upgrade without reviewing the dependency tree and rerunning all tests. Keep development/test servers local; publish the static production build.

Additional GUI-R01-R15 manual checks are in tests/manual/GUI_REFINEMENT.md. Run the complete music regression in tests/manual/GUI_REGRESSION.md as well.
