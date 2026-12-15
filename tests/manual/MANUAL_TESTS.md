# Manual verification log

These procedures are supplied, **not reported as completed**. Record actual results before submission.

Tester: ______ Date: ______ Browser/version/device: ______ Commit or ZIP hash: ______

## M1 — Sound, layering and timing (F7–F13, I5, C2–C4, N2/N3/N5)

1. Follow Instructions.md, start with a fresh draft and click Drum Kit. Activate kick steps 1/9 and snare steps 5/13.
2. Press Play. Confirm real drum sound at the chosen tempo, synchronized with the visible playhead. Change tempo 110→90→150. Edit a hit while playing. Stop/restart several times.
3. Add Grand Piano, click Pop progression, and listen to all four bars. Change Hold/On every beat/Arpeggio, key, chord type and range; confirm audible differences match the code. Switch to Notes, add held notes, then back to Chords: the earlier progression must remain.
4. Add Synth Bass. Draw pitches and hold notes; use the on-screen keyboard to preview. Enable Record, play A/S/D with the computer keyboard, hold Shift to stack notes and change the note length. Confirm only the active mode plays. Try Z/X octave controls; notes hidden by key/octave changes must be reported, not deleted.
5. Change Guitar tones, synth FM/vibrato, track volumes, Mute and Solo. Confirm sampled instruments do not show synth-only controls. Preview timbre may omit FM/vibrato and use a simpler chord voicing than full playback; check the actual pattern separately.
6. Copy and repeat sections, toggle per-bar participation, change lengths, reorder occurrences and loop a selected section. Listen across boundaries and one full song repeat. Verify the editor does not show a playhead for a different section.

Expected: coherent rhythm/harmony, no unexpected restart after Stop, control/code correspondence, correct mute/solo and section masks. Tiny sample release tails may finish after scheduling stops. Record any delay or sound mismatch rather than assuming a green model test proves audio.

Result: ______ Notes: ______

## M2 — External samples and loading failures (F9/F11, C6, N3)

Audition every instrument and every featured drum bank you plan to demonstrate. The shipped catalog has not been fully reauditioned in this revision. Test every visible row in each chosen bank; “not in kit” rows must be disabled and omitted. Change banks with a high variant selected; variants must remain valid/wrap correctly. Change a row's sound without losing its pattern.

With DevTools network throttling, start Play then immediately Stop while loading. Wait for requests to finish: audio must not start later. Block the manifest host, trigger a preview/Play, unblock it and retry. Confirm the error is visible for rejected adapter operations. Individual lazy sample failures may surface only in Strudel's console; document any such cases.

Result: ______ Notes/URLs: ______

## M3 — Preservation and files (F14–F16/F21/F22, D1–D4, C5, N1/N4)

Create a composition, rename tracks/song, duplicate and reorder tracks, save, reload and compare. Export JSON and .strudel; open the JSON text to confirm version 1 and musical data. Import in a fresh browser profile and compare code. Attempt malformed JSON, a future version, a file over 2 MB and a missing track reference: current music must stay.

Cancel import and example dialogs; Escape cancels and returns focus to Project. Cancel the toolbar Clear dialog to return to Clear; after confirmed clearing, focus moves to Undo. Confirm replacement, then Undo/Redo. Delete a track and undo it; its section bars must return. Clear workspace must ask first, retain song name/tempo, and allow Undo.

Disable/quota-limit browser storage: a failed save must report an error and keep current music; JSON export must remain available. Place corrupt JSON at localStorage key strudel-sous:draft:v1: reload must preserve those bytes and show an error; autosave must not silently replace them. Explicit Save may replace them. Restore normal storage afterward.

Attempt navigation immediately after an edit and after an explicit save. Unsaved edits should request the browser-native warning; after successful save no warning is needed. Some browsers require a prior gesture and choose their own text.

Result: ______ Notes: ______

## M4 — Accessibility and layout (I1–I12)

Check system light/dark themes at 1440×900, 1280×800, 900×800 and 400×800, and at 200% zoom. The editor's intentional horizontal scroll must not hide file/play controls; code must collapse/reopen and sit below the workspace on phones. All text should remain readable; focus must stay visible, including in the dark code panel and purple header.

Keyboard-only: reach Skip to composer; add/select tracks; toggle steps with Space/Enter; operate dropdowns, ranges, Rename, Duplicate, Up/Down, Delete and Undo. Open dialogs; Tab/Shift+Tab must stay inside, Escape cancels, and focus returns. Check with a screen reader, including active cell state, selected track, loading/error and save announcements.

Use a contrast checker on actual rendered colours: normal text at least 4.5:1; essential cell outlines, selection, active states, focus and slider affordances at least 3:1. Token tests cover only explicit pairs, not mixed backgrounds, native widgets or all states. Verify no important state relies solely on colour. Check hit dots, pressed states, muted dashed border and labels.

Result: ______ Notes: ______

## M5 — Cross-browser/device and clean install (C1/C7)

Run in desktop Chrome/Edge, Firefox and Safari. On an actual iPhone/iPad, test first-tap Play, preview, device mute switch, tab switching and context suspension/resume. Chromium mobile emulation does not replace this check.

Extract the final ZIP into an empty folder. Follow Instructions.md alone: npm ci, dev, all test commands, build and preview. Test the GitHub Pages BASE_PATH build under its real subpath. Record exact Node/npm versions, commands, output counts and failures. Do not mark setup passed from an existing node_modules folder.

Result: ______ Notes: ______

## M6 — Beginner usability evidence (I1/I10/I12, F5, N6)

Ask a participant uninvolved in implementation to add drums, place beats, add a melody/chord track, play/change it, inspect corresponding code and export/reopen the music. Ask them to explain Save draft vs Export JSON vs Download code. Record hesitation, mistaken actions, completion and suggestions, without inventing participants or times. Update the documentation with actual findings.

Result: ______ Participant context and observations: ______
