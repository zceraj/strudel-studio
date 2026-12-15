import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/components/App';
import { getCycle, play, preview, stop } from '../../src/controller/strudelEngine';

// Audio needs a real browser, so replace the Strudel engine with fakes we can inspect.
vi.mock('../../src/controller/strudelEngine', () => ({
  play: vi.fn(() => Promise.resolve()),
  stop: vi.fn(),
  preview: vi.fn(() => Promise.resolve()),
  getCycle: vi.fn(() => null),
}));

/** The program exactly as shown (each line ends with a newline in the DOM). */
const code = () => (screen.getByTestId('generated-code').textContent ?? '').trimEnd();
const palette = () => screen.getByRole('complementary', { name: 'Instruments' });
const trackList = () => screen.getByRole('list', { name: 'Tracks' });
const tracks = () => screen.queryAllByTestId('track');
const editor = () => screen.getByLabelText('Editor');
const reveal = () => {
  for (const toggle of within(palette()).queryAllByRole('button', { expanded: false })) fireEvent.click(toggle);
};
const add = async (name: string) => {
  reveal();
  await userEvent.click(within(palette()).getByRole('button', { name: `Add ${name} track` }));
};
const trackMenu = (name: string) => fireEvent.click(screen.getByRole('button', { name: 'Track actions for ' + name }));
const trackHead = (name: string) => within(trackList()).getByRole('button', { name });

beforeEach(() => {
  vi.clearAllMocks();
  render(<App />);
});

describe('F4: a new project starts empty', () => {
  it('has no tracks, nothing selected and plays silence', () => {
    expect(tracks()).toHaveLength(0);
    expect(within(editor()).getByText(/Add a track from the sound shelf/)).toBeInTheDocument();
    expect(code()).toBe('setcpm(110/4) // 110 BPM, 4 beats per cycle\nsilence');
  });

  it('a new track has nothing filled in', async () => {
    await add('Drum Kit');
    within(editor())
      .getAllByRole('button', { name: /step \d+$/ })
      .forEach((cell) => expect(cell).toHaveAttribute('aria-pressed', 'false'));
    await add('Grand Piano');
    expect(within(editor()).queryAllByRole('button', { name: /for \d+ eighth/ })).toHaveLength(0); // no chords
    expect(code()).toContain('silence');
  });
});

describe('F6: adding an instrument creates a track', () => {
  it('lists the drum kit and every instrument grouped by type', () => {
    reveal();
    for (const group of ['Drums', 'Keys', 'Mallets & Bells', 'Strings', 'Winds', 'Synths']) {
      expect(within(palette()).getByRole('region', { name: group })).toBeInTheDocument();
    }
    const strings = within(palette()).getByRole('region', { name: 'Strings' });
    expect(within(strings).getByRole('button', { name: 'Add Guitar track' })).toBeInTheDocument();
  });

  it('clicking a tile adds the track at the bottom and selects it', async () => {
    await add('Drum Kit');
    await add('Marimba');
    expect(tracks().map((t) => within(t).getAllByRole('button')[0].textContent)).toEqual(['Drums', 'Marimba']);
    expect(trackHead('Marimba')).toHaveAttribute('aria-current', 'true');
    expect(within(editor()).getByRole('heading', { name: 'Marimba' })).toBeInTheDocument();
  });

  it('dropping a dragged tile adds the track', () => {
    const data = new Map<string, string>();
    const dataTransfer = {
      setData: (k: string, v: string) => data.set(k, v),
      getData: (k: string) => data.get(k) ?? '',
    };
    reveal();
    fireEvent.dragStart(within(palette()).getByRole('button', { name: 'Add Harp track' }), { dataTransfer });
    fireEvent.drop(screen.getByRole('region', { name: 'Track list' }), { dataTransfer });
    expect(trackHead('Harp')).toBeInTheDocument();
  });
});

describe('F7 / D4: toggling a step updates the cell and the code together', () => {
  it('turns a kick step on and off', async () => {
    await add('Drum Kit');
    const cell = within(editor()).getByRole('button', { name: 'Kick step 2' });
    await userEvent.click(cell);
    expect(cell).toHaveAttribute('aria-pressed', 'true');
    expect(code()).toContain('s("[~ bd ~ ~] ~ ~ ~").bank("RolandTR808")');
    await userEvent.click(cell);
    expect(cell).toHaveAttribute('aria-pressed', 'false');
    expect(code()).toContain('silence');
  });

  it('adds a note on the piano roll (default length: an eighth)', async () => {
    await add('Saxophone'); // opens in the Notes view
    fireEvent.pointerDown(within(editor()).getByRole('button', { name: 'C4 step 1' }));
    fireEvent.pointerUp(window);
    expect(code()).toContain('note("c4 _ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~").s("sax")');
  });
});

describe('Chords view', () => {
  it('places chords on the timeline with the chord buttons', async () => {
    await add('Grand Piano');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Use G' }));
    fireEvent.pointerDown(within(editor()).getByRole('button', { name: 'Add G at bar 1, eighth 1' }));
    fireEvent.pointerUp(window);
    expect(code()).toContain('chord("<[G ~] ~ ~ ~>").struct("x x x x").voicing().s("piano")');
  });

  it('a progression fills the timeline, and the play style changes the code', async () => {
    await add('Grand Piano');
    await userEvent.click(within(editor()).getByRole('button', { name: /^Pop/ }));
    expect(code()).toContain('chord("<C G Am F>")');
    await userEvent.selectOptions(within(editor()).getByRole('combobox', { name: 'Play style' }), 'arp');
    expect(code()).toContain('n("0 1 2 3 4 5 6 7").chord("<C G Am F>").voicing()');
  });

  it('can switch to the Notes view', async () => {
    await add('Grand Piano');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Notes' }));
    expect(within(editor()).getByRole('group', { name: 'Keyboard' })).toBeInTheDocument();
  });
});

describe('Notes view: keyboard', () => {
  it('playing a key previews it; with Record on it is written into the pattern', async () => {
    await add('Saxophone');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Play C3' }));
    expect(preview).toHaveBeenCalled();
    expect(code()).toContain('silence');
    await userEvent.click(within(editor()).getByRole('button', { name: /Record into pattern/ }));
    await userEvent.click(within(editor()).getByRole('button', { name: 'Play C3' }));
    expect(code()).toContain('note("c3 _ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~").s("sax")');
  });

  it('computer keys play notes (musical typing)', async () => {
    await add('Saxophone');
    await userEvent.click(within(editor()).getByRole('button', { name: /Record into pattern/ }));
    await userEvent.keyboard('a');
    expect(code()).toContain('c3 _');
  });
});

describe('F8 / I11: the editor shows controls that fit the instrument type', () => {
  it('drums show a drum grid and no pitch controls', async () => {
    await add('Drum Kit');
    expect(within(editor()).getByRole('group', { name: 'Kick steps' })).toBeInTheDocument();
    expect(within(editor()).getByLabelText(/Add drum/)).toBeInTheDocument();
    expect(within(editor()).queryByRole('combobox', { name: 'Key' })).not.toBeInTheDocument();
  });

  it('instruments show key and scale and no drum controls; synths also show Grit', async () => {
    await add('Harp');
    expect(within(editor()).getByRole('combobox', { name: 'Key' })).toBeInTheDocument();
    expect(within(editor()).getByRole('combobox', { name: 'Scale' })).toBeInTheDocument();
    expect(within(editor()).queryByLabelText(/Add drum/)).not.toBeInTheDocument();
    expect(within(editor()).queryByRole('slider', { name: /Grit/ })).not.toBeInTheDocument();
    await add('Synth Bass');
    expect(within(editor()).getByRole('slider', { name: /Grit/ })).toBeInTheDocument();
  });

  it('the guitar has a Tone control', async () => {
    await add('Guitar');
    expect(within(editor()).getByRole('combobox', { name: 'Tone' })).toBeInTheDocument();
  });
});

describe('F9: choosing a different sound updates the track and the code', () => {
  it('switching drum kits changes .bank()', async () => {
    await add('Drum Kit');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    await userEvent.selectOptions(within(trackList()).getByRole('combobox', { name: 'Drums kit' }), 'RolandTR909');
    expect(code()).toContain('.bank("RolandTR909")');
  });

  it('switching instrument changes .s(), the name and the colour', async () => {
    await add('Grand Piano');
    await userEvent.click(within(editor()).getByRole('button', { name: /^Pop/ }));
    await userEvent.selectOptions(within(trackList()).getByRole('combobox', { name: 'Grand Piano instrument' }), 'sax');
    expect(code()).toContain('.s("sax")');
    expect(trackHead('Saxophone').closest('li')).toHaveClass('cat-winds');
  });
});

describe('F10: changing parameters updates the value and the code', () => {
  it('tempo', () => {
    fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '90' } });
    expect(code()).toContain('setcpm(90/4)');
  });

  it('track volume and synth FM', async () => {
    await add('Synth Bass');
    await userEvent.click(within(editor()).getByRole('button', { name: /Record into pattern/ }));
    await userEvent.click(within(editor()).getByRole('button', { name: 'Play C2' }));
    fireEvent.change(within(trackList()).getByRole('slider', { name: 'Synth Bass volume' }), {
      target: { value: '0.5' },
    });
    fireEvent.change(within(editor()).getByRole('slider', { name: /Grit/ }), { target: { value: '3' } });
    expect(code()).toContain('.fm(3).gain(0.5)');
  });
});

describe('F11 / I6: Play and Stop', () => {
  it('Play sends the generated code to Strudel, and Stop stops it', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(play).toHaveBeenCalledWith(code(), 0);
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stop).toHaveBeenCalled();
  });

  it('shows an error if playback fails', async () => {
    vi.mocked(play).mockRejectedValueOnce(new Error('network down'));
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('alert')).toHaveTextContent('network down');
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });
});

describe('I5: the playhead follows Strudel', () => {
  it('highlights the current step while playing', async () => {
    vi.mocked(getCycle).mockReturnValue(0.25); // a quarter of the bar = step 5
    await add('Drum Kit');
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(within(editor()).getByRole('button', { name: 'Kick step 5' })).toHaveClass('playing');
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(editor().querySelectorAll('.cell.playing')).toHaveLength(0);
  });

  it('the track area has a bar ruler as long as the section, and one playhead line through every track', async () => {
    const ruler = () => [...trackList().querySelectorAll('.timeline-ruler span')].map((s) => s.textContent);
    expect(trackList().querySelector('.timeline-ruler')).toBeNull(); // no tracks, no ruler
    await add('Drum Kit');
    expect(ruler()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']); // the 8-bar Intro
    await add('Grand Piano');
    // Each strip covers the whole section: the 1-bar drum and 4-bar chord loops repeat across it.
    for (const strip of trackList().querySelectorAll('.region')) expect(strip.children).toHaveLength(128);
    await userEvent.selectOptions(
      within(screen.getByRole('region', { name: 'Song' })).getByRole('combobox', { name: 'Length' }),
      '4',
    );
    expect(ruler()).toEqual(['1', '2', '3', '4']);

    expect(screen.queryByTestId('playhead')).toBeNull();
    vi.mocked(getCycle).mockReturnValue(2.5); // bar 3, halfway through
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    await act(() => new Promise((r) => setTimeout(r, 100)));
    const line = screen.getByTestId('playhead').firstElementChild as HTMLElement;
    expect(line.style.left).toBe('62.5%'); // (2 bars + 8 steps) of 64 steps
    expect(trackList().querySelector('.timeline-ruler .playing')).toHaveTextContent('3');
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(screen.queryByTestId('playhead')).toBeNull();
  });
});

describe('F12: mute and solo', () => {
  const twoTracks = async () => {
    await add('Drum Kit');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    await add('Grand Piano');
    await userEvent.click(within(editor()).getByRole('button', { name: /^Pop/ }));
  };

  it('Mute removes only that track from the code', async () => {
    await twoTracks();
    await userEvent.click(screen.getByRole('button', { name: 'Mute Drums' }));
    expect(code()).not.toContain('// Drums');
    expect(code()).toContain('// Grand Piano');
  });

  it('Solo plays only the soloed track', async () => {
    await twoTracks();
    await userEvent.click(screen.getByRole('button', { name: 'Solo Drums' }));
    expect(code()).toContain('// Drums');
    expect(code()).not.toContain('// Grand Piano');
  });

  it('Mute and Solo on the same track turn each other off', async () => {
    await twoTracks();
    const mute = screen.getByRole('button', { name: 'Mute Drums' });
    const solo = screen.getByRole('button', { name: 'Solo Drums' });
    await userEvent.click(mute);
    await userEvent.click(solo);
    expect(solo).toHaveAttribute('aria-pressed', 'true');
    expect(mute).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(mute);
    expect(mute).toHaveAttribute('aria-pressed', 'true');
    expect(solo).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('F13: the code panel follows visual edits without typing', () => {
  it('has no text box for typing code', () => {
    expect(within(screen.getByLabelText('Generated Strudel code')).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('highlights the lines of the selected track', async () => {
    await add('Drum Kit');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    const highlighted = screen.getByTestId('generated-code').querySelectorAll('.hl');
    expect([...highlighted].map((l) => l.textContent)).toEqual([
      '// Drums\n',
      's("[bd ~ ~ ~] ~ ~ ~").bank("RolandTR808")\n',
    ]);
  });

  it('can be collapsed and shown again', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Hide code' }));
    expect(screen.getByTestId('generated-code')).not.toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Show code' }));
    expect(screen.getByTestId('generated-code')).toBeVisible();
  });
});

describe('F22: deleting a track', () => {
  it('removes it from the list and the code', async () => {
    await add('Drum Kit');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    trackMenu('Drums');
    await userEvent.click(screen.getByRole('button', { name: 'Delete Drums' }));
    expect(tracks()).toHaveLength(0);
    expect(code()).toContain('silence');
  });
});

describe('Clear workspace', () => {
  it('is disabled when there is nothing to clear', () => {
    expect(screen.getByRole('button', { name: /^Clear workspace/ })).toBeDisabled();
  });

  it('asks first, then removes every track (Cancel keeps them)', async () => {
    await add('Drum Kit');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    await add('Grand Piano');
    await userEvent.click(screen.getByRole('button', { name: /^Clear workspace/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(tracks()).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: /^Clear workspace/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(tracks()).toHaveLength(0);
    expect(code()).toContain('silence');
    expect(within(editor()).getByText(/Add a track from the sound shelf/)).toBeInTheDocument();
  });
});

describe('I2: controls have descriptive tooltips', () => {
  it('Mute, Solo, Play and Tempo', async () => {
    await add('Drum Kit');
    expect(screen.getByRole('button', { name: 'Mute Drums' })).toHaveAttribute('title', expect.stringMatching(/mute/i));
    expect(screen.getByRole('button', { name: 'Solo Drums' })).toHaveAttribute('title', expect.stringMatching(/solo/i));
    expect(screen.getByRole('button', { name: 'Play' })).toHaveAttribute('title', expect.stringMatching(/.+/));
    expect(screen.getByRole('slider', { name: 'Tempo' })).toHaveAttribute('title', expect.stringMatching(/.+/));
  });
});

describe('I3 / I4: the selected track is highlighted and its editor shown, in its category colour', () => {
  it('moves the highlight and editor to the clicked track', async () => {
    await add('Drum Kit');
    await add('Harp');
    await userEvent.click(trackHead('Drums'));
    expect(trackHead('Drums')).toHaveAttribute('aria-current', 'true');
    expect(trackHead('Harp')).toHaveAttribute('aria-current', 'false');
    expect(within(editor()).getByRole('heading', { name: 'Drums' })).toBeInTheDocument();
    expect(editor()).toHaveClass('type-drums');
    await userEvent.click(trackHead('Harp'));
    expect(editor()).toHaveClass('cat-strings');
  });
});

describe('navigation bar', () => {
  it('shows branding without redundant Workspace navigation (GUI-R08)', () => {
    expect(screen.getByRole('heading', { name: 'Strudel Sous' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Workspace' })).toBeNull();
  });

  it('does not show links to removed platform features', () => {
    for (const name of ['My Projects', 'Tutorial', 'Community', 'Contact']) {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
    }
  });
});

describe('loop length and bar tabs', () => {
  const lengthSelect = () => within(editor()).getByRole('combobox', { name: 'Loop length' });

  it('a longer drum loop repeats the beat, and each bar can then be edited on its own', async () => {
    await add('Drum Kit');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    expect(within(editor()).queryByRole('group', { name: 'Bar to edit' })).toBeNull(); // 1 bar: no tabs
    await userEvent.selectOptions(lengthSelect(), '4');
    expect(code()).toContain('s("[bd ~ ~ ~] ~ ~ ~")'); // still the same every bar

    const tabs = within(editor()).getByRole('group', { name: 'Bar to edit' });
    await userEvent.click(within(tabs).getByRole('button', { name: 'Bar 4' }));
    expect(within(editor()).getByRole('button', { name: 'Kick step 1' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Snare step 13' }));
    expect(code()).toContain('s("[bd ~ ~ ~] ~ ~ ~, <~ ~ ~ [~ ~ ~ [sd ~ ~ ~]]>")'); // a fill in bar 4 only

    // Copying bar 4 to every bar puts the snare everywhere.
    await userEvent.click(within(editor()).getByRole('button', { name: 'Copy bar 4 to all bars' }));
    expect(code()).toContain('~ ~ ~ [sd ~ ~ ~]").bank');
  });

  it('asks before a shorter loop deletes bars', async () => {
    await add('Drum Kit');
    await userEvent.selectOptions(lengthSelect(), '2');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Bar 2' }));
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    await userEvent.selectOptions(lengthSelect(), '1');
    const confirm = within(editor()).getByRole('group', { name: 'Confirm shorter loop' });
    expect(confirm).toHaveTextContent('deletes what is in bar 2');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(lengthSelect()).toHaveValue('2');
    await userEvent.selectOptions(lengthSelect(), '1');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Shorten' }));
    expect(lengthSelect()).toHaveValue('1');
    expect(code()).not.toContain('bd');
  });

  it('a piano switched to Notes can use all 4 bars of its loop', async () => {
    await add('Grand Piano');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Notes' }));
    await userEvent.click(within(editor()).getByRole('button', { name: 'Bar 3' }));
    await userEvent.click(within(editor()).getByRole('button', { name: 'C4 step 1' }));
    expect(code()).toContain('note("<~ ~ [c4 _ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~] ~>")');
  });
});

describe('sections and the song', () => {
  const song = () => screen.getByRole('region', { name: 'Song' });
  const sections = () => within(song()).getByRole('list', { name: 'Sections in order' });

  it('starts with one section that new tracks join, and a song always keeps at least one', async () => {
    expect(within(sections()).getByRole('button', { name: 'Intro, 8 bars' })).toHaveAttribute('aria-pressed', 'true');
    await add('Drum Kit');
    expect(within(trackList()).getByRole('button', { name: 'Drums in bar 1' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    // One section with every bar playing: the code stays a plain loop.
    expect(code()).toBe(
      'setcpm(110/4) // 110 BPM, 4 beats per cycle\n// Drums\ns("[bd ~ ~ ~] ~ ~ ~").bank("RolandTR808")',
    );
    expect(within(song()).getByRole('button', { name: 'Remove from song' })).toBeDisabled();
  });

  it('adds sections and chooses which tracks play in each', async () => {
    await add('Drum Kit');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    await add('Grand Piano');
    await userEvent.click(within(editor()).getByRole('button', { name: /^Pop/ }));
    expect(code()).not.toContain('arrange(');

    // A new empty section after the intro; the drums play in it from bar 3.
    await userEvent.selectOptions(within(song()).getByRole('combobox', { name: 'Add section' }), 'new');
    expect(within(sections()).getByRole('button', { name: 'Verse, 8 bars' })).toHaveAttribute('aria-pressed', 'true');
    expect(code()).toContain('const intro = stack(\n  drums,\n  grandPiano,\n)');
    expect(code()).toContain('const verse = silence');
    const bars = within(trackList()).getByRole('group', { name: 'Drums bars in Verse' });
    await userEvent.click(within(bars).getByRole('button', { name: 'Drums in bar 3' }));
    await userEvent.click(within(bars).getByRole('button', { name: 'Drums in bar 4' }));
    expect(code()).toContain('const verse = drums.mask("<0 0 1 1 0 0 0 0>")');

    // Rename (picked from a list, no typing), shorten, and play the intro again at the end.
    await userEvent.selectOptions(within(song()).getByRole('combobox', { name: 'Section name' }), 'Drop');
    await userEvent.selectOptions(within(song()).getByRole('combobox', { name: 'Length' }), '4');
    const again = within(song()).getByRole('option', { name: 'Reuse Intro again' }) as HTMLOptionElement;
    await userEvent.selectOptions(within(song()).getByRole('combobox', { name: 'Add section' }), again.value);
    expect(code()).toContain('arrange(\n  [8, intro],\n  [4, drop],\n  [8, intro],\n)');
    expect(within(sections()).getAllByRole('listitem')).toHaveLength(3);
  });

  it('the song can be renamed by double-clicking its name', async () => {
    const title = () => within(song()).getByRole('button', { name: /rename song$/ });
    expect(title()).toHaveTextContent('Song');
    await userEvent.dblClick(title());
    const box = within(song()).getByRole('textbox', { name: 'Song name' });
    expect(box).toHaveFocus();
    await userEvent.clear(box);
    await userEvent.type(box, 'Summer Jam{Enter}');
    expect(title()).toHaveTextContent('Summer Jam');

    // Esc cancels, and an empty name changes nothing.
    await userEvent.dblClick(title());
    await userEvent.type(within(song()).getByRole('textbox', { name: 'Song name' }), ' 2{Escape}');
    expect(title()).toHaveTextContent('Summer Jam');
    await userEvent.dblClick(title());
    await userEvent.clear(within(song()).getByRole('textbox', { name: 'Song name' }));
    await userEvent.keyboard('{Enter}');
    expect(title()).toHaveTextContent('Summer Jam');
  });

  it('a section can have a custom name typed in, from the bottom of the name list', async () => {
    const name = () => within(song()).getByRole('combobox', { name: 'Section name' });
    expect(within(song()).queryByRole('textbox')).toBeNull(); // no text box until asked for
    await userEvent.selectOptions(name(), 'Custom name…');
    const box = within(song()).getByRole('textbox', { name: 'Custom section name' });
    expect(box).toHaveFocus();
    await userEvent.type(box, 'Pre-chorus{Enter}');
    expect(within(sections()).getByRole('button', { name: 'Pre-chorus, 8 bars' })).toBeInTheDocument();
    expect(name()).toHaveValue('Pre-chorus');

    // Esc cancels, and an empty name changes nothing.
    await userEvent.selectOptions(name(), 'Custom name…');
    await userEvent.type(within(song()).getByRole('textbox', { name: 'Custom section name' }), ' again{Escape}');
    expect(name()).toHaveValue('Pre-chorus');
    await userEvent.selectOptions(name(), 'Custom name…');
    await userEvent.clear(within(song()).getByRole('textbox', { name: 'Custom section name' }));
    await userEvent.keyboard('{Enter}');
    expect(name()).toHaveValue('Pre-chorus');

    // Its code name follows: a second section makes the song use named sections.
    await userEvent.selectOptions(within(song()).getByRole('combobox', { name: 'Add section' }), 'new');
    expect(code()).toContain('[8, preChorus],');
  });

  it('new tracks join the selected section, and a section can loop on its own', async () => {
    await add('Drum Kit');
    await userEvent.click(within(editor()).getByRole('button', { name: 'Kick step 1' }));
    await userEvent.selectOptions(within(song()).getByRole('combobox', { name: 'Add section' }), 'new');
    await add('Harp');
    const harpBar1 = () => within(trackList()).getByRole('button', { name: 'Harp in bar 1' });
    expect(harpBar1()).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(sections()).getByRole('button', { name: 'Intro, 8 bars' }));
    expect(harpBar1()).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(within(song()).getByRole('button', { name: 'Loop this section' }));
    expect(code()).toContain('// Playing only "Intro", on repeat\n// Drums\ns("[bd ~ ~ ~] ~ ~ ~")');
    expect(code()).not.toContain('arrange(');
  });

  it('shows the playhead in the section that is playing', async () => {
    await add('Drum Kit');
    await userEvent.selectOptions(within(song()).getByRole('combobox', { name: 'Add section' }), 'new');
    vi.mocked(getCycle).mockReturnValue(10); // bar 3 of the second section (8 + 2)
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    await act(() => new Promise((r) => setTimeout(r, 100)));
    expect(within(sections()).getByRole('button', { name: 'Verse, 8 bars, playing' })).toBeInTheDocument();
    expect((screen.getByTestId('song-playhead') as HTMLElement).style.left).toBe('25%');
    // The track area shows the Verse, so its playhead line is at bar 3 too.
    expect((screen.getByTestId('playhead').firstElementChild as HTMLElement).style.left).toBe('25%');
    await userEvent.click(within(sections()).getByRole('button', { name: /^Intro/ }));
    expect(screen.queryByTestId('playhead')).toBeNull(); // the Intro isn't playing
  });

  it('Clear workspace goes back to one empty section', async () => {
    await add('Drum Kit');
    await userEvent.selectOptions(within(song()).getByRole('combobox', { name: 'Add section' }), 'new');
    await userEvent.click(screen.getByRole('button', { name: /^Clear workspace/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(within(sections()).getAllByRole('listitem')).toHaveLength(1);
    expect(within(sections()).getByRole('button', { name: 'Intro, 8 bars' })).toBeInTheDocument();
  });
});
