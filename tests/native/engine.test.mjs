// Real adapter logic with a fake Strudel module and fake AudioContext. No audible-audio claim.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { setImmediate as turn } from 'node:timers/promises';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@strudel/web')
      return {
        shortCircuit: true,
        url:
          'data:text/javascript,' +
          encodeURIComponent(
            [
              'initStrudel',
              'evaluate',
              'hush',
              'superdough',
              'getAudioContext',
              'setAudioContext',
              'resetGlobalEffects',
            ]
              .map((key) => 'export const ' + key + ' = (...args) => globalThis.__nativeStrudel.' + key + '(...args);')
              .join('\n') + '\nexport class TimeSpan { constructor(begin,end) { this.begin=begin; this.end=end; } }',
          ),
      };
    return next(specifier, context);
  },
});
let count = 0,
  calls,
  options,
  gate,
  module;
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
beforeEach(async () => {
  calls = { contexts: 0, resumes: 0, code: [], hush: 0, resets: 0, starts: 0, auto: [], sounds: [], manifests: [] };
  options = null;
  globalThis.AudioContext = class {
    state = 'running';
    currentTime = 0;
    constructor() {
      calls.contexts++;
    }
    resume() {
      calls.resumes++;
      return Promise.resolve();
    }
  };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  globalThis.window = {
    samples: async (url) => {
      calls.manifests.push(url);
    },
  };
  gate = deferred();
  globalThis.__nativeStrudel = {
    initStrudel: async (o) => {
      options = o;
      await gate.promise;
      await o.prebake();
      return {
        scheduler: { now: () => 7.5 },
        start: async () => {
          calls.starts++;
        },
      };
    },
    evaluate: async (code, auto) => {
      calls.auto.push(auto);
      calls.code.push(code);
    },
    hush: () => {
      calls.hush++;
    },
    resetGlobalEffects: () => {
      calls.resets++;
    },
    superdough: async (value) => {
      calls.sounds.push(value);
    },
    getAudioContext: () => ({ currentTime: 0 }),
    setAudioContext: () => {},
  };
  module = await import('../../src/controller/strudelEngine.ts?test=' + count++);
});
test('N3: Stop while loading prevents late evaluation and unlock starts synchronously', async () => {
  const pending = module.play('silence');
  assert.equal(calls.contexts, 1);
  assert.equal(calls.resumes, 1);
  module.stop();
  gate.resolve();
  await pending;
  assert.deepEqual(calls.code, []);
  assert.equal(module.getCycle(), null);
});
test('N3: failed initialization can be retried without a second AudioContext', async () => {
  const first = module.play('silence');
  gate.reject(new Error('offline'));
  await assert.rejects(first, /offline/);
  gate = deferred();
  gate.resolve();
  await module.play('silence');
  assert.deepEqual(calls.code, ['silence']);
  assert.equal(calls.contexts, 1);
  assert.equal(calls.manifests.length, 4);
});
test('N3: the latest request wins while an earlier evaluation is in progress', async () => {
  gate.resolve();
  const evalGate = deferred();
  globalThis.__nativeStrudel.evaluate = async (code) => {
    calls.code.push(code);
    if (code === 'first') await evalGate.promise;
  };
  const first = module.play('first');
  await turn();
  await turn();
  assert.deepEqual(calls.code, ['first']);
  const next = module.play('latest');
  evalGate.resolve();
  await Promise.all([first, next]);
  assert.deepEqual(calls.code, ['first', 'latest']);
  assert.equal(calls.hush, 1);
  assert.equal(module.getCycle(), 7.5);
});
test('N3: reported evaluation errors reject even when Strudel resolves the promise', async () => {
  gate.resolve();
  globalThis.__nativeStrudel.evaluate = async () => options.onEvalError(new Error('invalid pattern'));
  await assert.rejects(module.play('bad'), /invalid pattern/);
  assert.equal(module.getCycle(), null);
});
test('N3: Stop invalidates previews waiting on initialization', async () => {
  const pending = module.preview([{ s: 'sine', note: 60, duration: 0.2 }]);
  module.stop();
  gate.resolve();
  await pending;
  assert.deepEqual(calls.sounds, []);
});
test('N3: preview failures are observable and reuse the unlocked context', async () => {
  gate.resolve();
  globalThis.__nativeStrudel.superdough = async () => {
    throw new Error('sample unavailable');
  };
  await assert.rejects(module.preview([{ s: 'piano', note: 60, duration: 0.2 }]), /unavailable/);
  assert.equal(calls.contexts, 1);
});

test('GUI-R14: seek shifts the evaluated pattern and reports offset plus the real scheduler clock', async () => {
  gate.resolve();
  await module.play('seeked', 12.5);
  assert.deepEqual(calls.auto, [false]);
  assert.equal(calls.starts, 1);
  assert.equal(module.getCycle(), 20);
  let offset;
  const pattern = {
    early: (at) => {
      offset = at;
      return pattern;
    },
    withHap: () => pattern,
  };
  options.editPattern(pattern);
  assert.equal(offset, 12.5);
  const resets = calls.resets;
  await module.play('live edit');
  assert.equal(calls.starts, 1);
  assert.equal(calls.resets, resets);
  assert.equal(module.getCycle(), 20);
  assert.equal(calls.contexts, 1);
});

test('GUI-R14: rapid seeks serialize evaluations; only the final request starts audio', async () => {
  gate.resolve();
  const evalGate = deferred();
  globalThis.__nativeStrudel.evaluate = async (code, auto) => {
    calls.code.push(code);
    calls.auto.push(auto);
    if (code === 'old') await evalGate.promise;
  };
  const old = module.play('old', 1);
  await turn();
  await turn();
  const skipped = module.play('skipped', 3);
  const latest = module.play('latest', 7);
  evalGate.resolve();
  await Promise.all([old, skipped, latest]);
  assert.deepEqual(calls.code, ['old', 'latest']);
  assert.deepEqual(calls.auto, [false, false]);
  assert.equal(calls.starts, 1);
  assert.equal(module.getCycle(), 14.5);
  assert.ok(calls.resets >= 2);
});

test('GUI-R14: Stop during an asynchronous scheduler start cancels the late clock and graph', async () => {
  gate.resolve();
  const startGate = deferred();
  globalThis.__nativeStrudel.initStrudel = async (o) => {
    options = o;
    return {
      scheduler: { now: () => 2 },
      start: async () => {
        calls.starts++;
        await startGate.promise;
      },
    };
  };
  const pending = module.play('pattern', 4);
  await turn();
  await turn();
  module.stop();
  startGate.resolve();
  await pending;
  assert.equal(module.getCycle(), null);
  assert.ok(calls.resets >= 2);
});

test('GUI-R14: invalid seek positions are rejected before audio is unlocked', async () => {
  for (const at of [-1, Infinity, NaN]) await assert.rejects(module.play('pattern', at), /Invalid playback position/);
  assert.equal(calls.contexts, 0);
});

test('GUI-R14: playhead compensates the installed scheduler lookahead and clamps pre-roll', async () => {
  let now = 7.5;
  globalThis.__nativeStrudel.initStrudel = async () => ({
    scheduler: { now: () => now, cps: 0.5, latency: 0.1, clock: { duration: 0.05 } },
    start: async () => {},
  });
  await module.play('pattern', 3);
  assert.equal(module.getCycle(), 10.475);
  now = -0.01;
  assert.equal(module.getCycle(), 3);
});
