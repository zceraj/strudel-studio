import { expect, test } from './fixture';
import { type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import {
  createProject,
  createDrumTrack,
  createInstrumentTrack,
  addSection,
  repeatSection,
  setSectionBars,
  addToSection,
  serializeProject,
  DRAFT_KEY,
  type Project,
} from '../../src/model';
import { stubAudio } from './helpers';

function composition(): Project {
  const melody = createInstrumentTrack('puretone', {
    name: 'Seek tone',
    bars: 2,
    volume: 0.25,
    notes: [
      { midi: 60, step: 0, len: 16 },
      { midi: 72, step: 16, len: 16 },
    ],
  });
  const low = createInstrumentTrack('puretone', {
    name: 'Low tone',
    bars: 1,
    volume: 0.2,
    notes: [{ midi: 48, step: 0, len: 16 }],
  });
  const drums = createDrumTrack({ name: 'Seek drums', kit: '', volume: 0.3 });
  drums.rows = drums.rows.slice(0, 1).map((r) => ({ ...r, steps: r.steps.map((_, i) => i === 0 || i === 8) }));
  let p = { ...createProject(), bpm: 120, tracks: [melody, low, drums] };
  p = setSectionBars(p, p.arrangement[0], 2);
  for (const t of p.tracks) p = addToSection(p, p.arrangement[0], t.id);
  p = addSection(p, 1);
  p = setSectionBars(p, p.arrangement[1], 2);
  p = repeatSection(p, p.arrangement[0], 2);
  return p;
}
async function seed(page: Page, p = composition()) {
  await page.addInitScript(({ key, data }) => localStorage.setItem(key, data), {
    key: DRAFT_KEY,
    data: serializeProject(p),
  });
}
const position = (page: Page) => page.getByRole('slider', { name: 'Playback position' });
async function bar(page: Page, n: number) {
  await page.getByRole('spinbutton', { name: 'Seek to bar' }).fill(String(n));
  await page.getByRole('button', { name: 'Go', exact: true }).click();
}

test.describe('transport interaction contracts', () => {
  test.beforeEach(async ({ page }, info) => {
    let p = composition();
    if (info.title.includes('long-song')) {
      p = setSectionBars(p, p.arrangement[0], 32);
      p = { ...p, sections: [p.sections[0]], arrangement: Array(128).fill(p.arrangement[0]) };
    }
    await stubAudio(page);
    await seed(page, p);
    await page.goto('/');
  });
  test('GUI-R14: native pointer/keyboard seeking, bar entry and beginning control work before Play', async ({
    page,
  }) => {
    const seek = position(page);
    await seek.focus();
    await page.keyboard.press('ArrowRight');
    await expect(seek).toHaveValue('0.0625');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(seek).toHaveValue('0.3125');
    await page.keyboard.press('PageUp');
    await expect(seek).toHaveValue('1.3125');
    await page.keyboard.press('End');
    await expect(seek).toHaveValue('5.9375');
    await page.keyboard.press('Home');
    await expect(seek).toHaveValue('0');
    const box = (await seek.boundingBox())!;
    await page.mouse.move(box.x + 8, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.65, box.y + box.height / 2, { steps: 10 });
    await page.mouse.up();
    expect(Number(await seek.inputValue())).toBeGreaterThan(3);
    await bar(page, 3);
    await expect(seek).toHaveValue('2');
    await page.getByRole('combobox', { name: 'Seek to section' }).selectOption('2');
    await expect(seek).toHaveValue('4');
    await expect(page.getByLabel('Playback time', { exact: true })).toHaveText('0:08.0 / 0:12.0');
    await page.getByRole('button', { name: 'Return to beginning' }).click();
    await expect(seek).toHaveValue('0');
    expect(await page.evaluate(() => (window as unknown as { __played: string[] }).__played)).toHaveLength(0);
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
  });
  test('GUI-R15: follow tracks across reused occurrences; manually selecting a section pauses following', async ({
    page,
  }) => {
    await bar(page, 3);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('status', { name: 'Tracks section' })).toContainText('Following: Verse (section 2)');
    await expect(page.getByRole('button', { name: 'Seek tone in bar 1' })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('combobox', { name: 'Seek to section' }).selectOption('2');
    await expect(page.getByRole('status', { name: 'Tracks section' })).toContainText('Following: Intro (section 3)');
    await page
      .getByRole('list', { name: 'Sections in order' })
      .getByRole('button', { name: 'Verse, 2 bars', exact: true })
      .click();
    await expect(page.getByRole('button', { name: 'Follow playback' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('status', { name: 'Tracks section' })).toContainText('Editing: Verse (section 2)');
    await page.getByRole('button', { name: 'Follow playback' }).click();
    await expect(page.getByRole('status', { name: 'Tracks section' })).toContainText('Following: Intro (section 3)');
  });
  test('GUI-R14: long-song seek controls fit at phone and 200 percent equivalent viewport widths', async ({ page }) => {
    for (const width of [400, 640]) {
      await page.setViewportSize({ width, height: 900 });
      await position(page).focus();
      await page.keyboard.press('End');
      await expect(position(page)).toHaveValue('4095.9375');
      await expect(position(page)).toBeFocused();
      await expect(page.getByRole('button', { name: 'Follow playback' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const box = (await position(page).boundingBox())!;
      expect(box.width).toBeGreaterThan(200);
    }
  });
});

/** Observe actual Web Audio nodes and output samples. No adapter stub and no audible-speaker claim. */
async function watchAudio(page: Page) {
  await page.addInitScript({
    content: `
    const log={events:[],contexts:0,disconnects:0};const roots=new Map();let serial=0;
    const Native=window.AudioContext;
    window.AudioContext=class extends Native {constructor(...args){super(...args);log.contexts++;}};
    const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect;
    AudioNode.prototype.connect=function(...args){
      const result=connect.apply(this,args);
      // Superdough uses zero-gain destination connections for silent onended timers.
      if(args[0] instanceof AudioDestinationNode&&!(this instanceof GainNode&&this.gain.value===0)&&!roots.has(this)){
        const analyser=this.context.createAnalyser();analyser.fftSize=1024;connect.call(this,analyser);
        roots.set(this,{analyser,live:true});
      }return result;
    };
    AudioNode.prototype.disconnect=function(...args){if(roots.has(this)){roots.get(this).live=false;log.disconnects++;}return disconnect.apply(this,args);};
    for(const [type,kind] of [[OscillatorNode,'osc'],[AudioBufferSourceNode,'sample']]){
      const start=type.prototype.start,stop=type.prototype.stop;
      type.prototype.start=function(...args){const e={id:++serial,kind,time:args[0]??0,now:this.context.currentTime,
        hz:this.frequency?.value,buffer:this.buffer?.duration};this.__event=e;log.events.push(e);return start.apply(this,args);};
      type.prototype.stop=function(...args){if(this.__event)this.__event.stop=args[0];return stop.apply(this,args);};
    }
    window.__probe=()=>({...log,now:[...roots.keys()][0]?.context.currentTime??0,roots:[...roots.values()].map(({analyser,live})=>{
      const bytes=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(bytes);
      return {live,rms:Math.sqrt(bytes.reduce((sum,x)=>sum+x*x,0)/bytes.length)};
    })});
    window.__clearEvents=()=>{log.events.length=0;};
  `,
  });
}
interface Probe {
  now: number;
  contexts: number;
  disconnects: number;
  events: { id: number; kind: string; time: number; now: number; hz?: number; buffer?: number; stop?: number }[];
  roots: { live: boolean; rms: number }[];
}
const probe = (page: Page) => page.evaluate(() => (window as unknown as { __probe: () => Probe }).__probe());
function kickWav() {
  const count = 4800,
    bytes = Buffer.alloc(44 + count * 2);
  bytes.write('RIFF');
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(48000, 24);
  bytes.writeUInt32LE(96000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++)
    bytes.writeInt16LE(Math.round(12000 * Math.sin((i / 48000) * 2 * Math.PI * 100) * Math.exp(-i / 600)), 44 + i * 2);
  return bytes;
}
test.describe('real Strudel seeking', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/raw\.githubusercontent\.com|strudel\.cc|codeberg\.org/, (route) =>
      route.fulfill({
        contentType: 'application/json',
        body: /dirt-samples/i.test(route.request().url())
          ? JSON.stringify({ bd: ['https://sous.test/test-kick.wav'] })
          : '{}',
      }),
    );
    await page.route('**/test-kick.wav', (route) => route.fulfill({ contentType: 'audio/wav', body: kickWav() }));
    await watchAudio(page);
  });
  test('GUI-R14: seeking changes actual notes, chases held voices, keeps drums aligned and disconnects old output', async ({
    page,
  }) => {
    await seed(page);
    await page.goto('/');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // Warm the synthetic local sample once; remote production sample availability is a separate manual check.
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect
      .poll(async () => (await probe(page)).events.filter((e) => e.kind === 'sample' && e.buffer === 0.1).length)
      .toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await bar(page, 2);
    await position(page).focus();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(position(page)).toHaveValue('1.5');
    await page.evaluate(() => (window as unknown as { __clearEvents: () => void }).__clearEvents());
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect
      .poll(async () => (await probe(page)).events.filter((e) => e.kind === 'osc').length)
      .toBeGreaterThanOrEqual(2);
    const first = await probe(page),
      notes = first.events.filter((e) => e.kind === 'osc' && (e.hz ?? 0) > 100);
    expect(notes.map((e) => Math.round(e.hz!)).sort((a, b) => a - b)).toEqual([131, 523]);
    expect(Math.abs(notes[0].time - notes[1].time)).toBeLessThan(0.002);
    expect(notes[0].stop! - notes[0].time).toBeCloseTo(1.02, 1);
    const hit = first.events.find((e) => e.kind === 'sample' && e.buffer === 0.1)!;
    expect(hit).toBeDefined();
    expect(Math.abs(hit.time - notes[0].time)).toBeLessThan(0.002);
    let audible = first;
    await expect
      .poll(async () => {
        audible = await probe(page);
        return audible.roots.some((r) => r.live && r.rms > 0.001);
      })
      .toBe(true);
    const sync = await page.evaluate(async () => {
      const path = '/src/controller/strudelEngine.ts';
      const engine = await import(path);
      return {
        cycle: engine.getCycle() as number,
        audio: (window as unknown as { __probe: () => Probe }).__probe().now,
      };
    });
    expect(Math.abs(sync.cycle - (1.5 + Math.max(0, sync.audio - notes[0].time) * 0.5))).toBeLessThan(0.012);
    // Seek during playback; the existing song is not manually stopped or restarted.
    await page.evaluate(() => (window as unknown as { __clearEvents: () => void }).__clearEvents());
    await position(page).focus();
    await page.keyboard.press('Home');
    await expect
      .poll(async () =>
        (await probe(page)).events.filter((e) => e.kind === 'osc' && (e.hz ?? 0) > 200).map((e) => Math.round(e.hz!)),
      )
      .toContain(262);
    const next = await probe(page);
    expect(next.contexts).toBe(1);
    expect(next.disconnects).toBeGreaterThan(first.disconnects);
    expect(next.roots.filter((r) => r.live)).toHaveLength(1);
    await expect
      .poll(async () => (await probe(page)).roots.filter((r) => !r.live).every((r) => r.rms < 0.00001))
      .toBe(true);
    await page.getByRole('combobox', { name: 'Seek to section' }).selectOption('2');
    await expect(page.getByRole('status', { name: 'Tracks section' })).toContainText('Following: Intro (section 3)');
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    expect(errors).toEqual([]);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await writeFile(
      'verification/refinement-real-audio-seek.json',
      JSON.stringify(
        { first, audible, next, sync, errors, fixture: 'real generated notes and drums; local synthetic WAV' },
        null,
        2,
      ),
    );
  });
  test('GUI-R14: held chord progressions, repeated rapid seeks and live tempo remain on one audio clock', async ({
    page,
  }) => {
    const p = composition();
    p.tracks[0] = {
      ...createInstrumentTrack('puretone', {
        name: 'Seek chords',
        bars: 2,
        mode: 'chords',
        volume: 0.15,
        range: 4,
        style: 'hold',
        chords: [
          { degree: 0, start: 0, len: 8 },
          { degree: 4, start: 8, len: 8 },
        ],
      }),
      id: p.tracks[0].id,
    };
    await seed(page, p);
    await page.goto('/');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await bar(page, 2);
    await position(page).focus();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect
      .poll(async () => (await probe(page)).events.filter((e) => e.kind === 'osc' && (e.hz ?? 0) > 100).length)
      .toBeGreaterThanOrEqual(4);
    const held = await probe(page),
      voices = held.events.filter((e) => e.kind === 'osc' && (e.hz ?? 0) > 100);
    const classes = [...new Set(voices.map((e) => Math.round(69 + 12 * Math.log2(e.hz! / 440)) % 12))].sort(
      (a, b) => a - b,
    );
    expect(classes).toEqual([0, 2, 7, 11]); // low C plus G major: G, B, D, not the C-major first bar
    expect(Math.max(...voices.map((e) => e.time)) - Math.min(...voices.map((e) => e.time))).toBeLessThan(0.002);
    expect(voices.every((e) => Math.abs(e.stop! - e.time - 1.02) < 0.05)).toBe(true);
    await position(page).focus();
    for (const key of [
      'End',
      'Home',
      'End',
      'Home',
      'PageUp',
      'Home',
      'PageUp',
      'Shift+ArrowRight',
      'Shift+ArrowRight',
    ])
      await page.keyboard.press(key);
    await expect
      .poll(async () => {
        const path = '/src/controller/strudelEngine.ts';
        return page.evaluate(async (path) => (await import(path)).getCycle(), path);
      })
      .toBeGreaterThanOrEqual(1.5);
    expect((await probe(page)).contexts).toBe(1);
    expect((await probe(page)).roots.filter((r) => r.live)).toHaveLength(1);
    await page.getByRole('slider', { name: 'Tempo', exact: true }).focus();
    await page.keyboard.press('Home');
    await expect(page.getByTestId('generated-code')).toContainText('setcpm(60/4)');
    const clock = () =>
      page.evaluate(async () => {
        const path = '/src/controller/strudelEngine.ts';
        return (await import(path)).getCycle() as number;
      });
    await page.waitForTimeout(250);
    const a = await clock();
    await page.waitForTimeout(500);
    const b = await clock();
    expect(b - a).toBeGreaterThan(0.08);
    expect(b - a).toBeLessThan(0.18); // 60 BPM: .125 cycles per half-second
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    const count = (await probe(page)).events.length;
    await page.waitForTimeout(250);
    expect((await probe(page)).events.length).toBe(count);
    expect(errors).toEqual([]);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await writeFile(
      'verification/refinement-real-chord-seek.json',
      JSON.stringify(
        { held, tempo: { bpm: 60, cycleA: a, cycleB: b, delta: b - a }, final: await probe(page), errors },
        null,
        2,
      ),
    );
  });
});
