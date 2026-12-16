// Record and play back per-step input. Lantern positions are whole 64ths of a unit, so a
// replay stores exactly what the sim was given.

import { CameraRig } from './camera.ts';
import type { Sim } from './sim.ts';
import type { Input } from './types.ts';

export const Q = 64;

export function quant(v: number): number {
  return Math.round(v * Q) / Q;
}

export interface Replay {
  level: string;
  beat: number;
  steps: number;
  /** Packed input, base64. */
  data: string;
  /** [tick, tip x * 1000, tip y * 1000, segments] samples to catch divergence. */
  checks: number[][];
  /** What the replay must achieve. */
  expect: { state?: string; beat?: number; minMax?: number; reach?: { x: number; y: number; r: number } };
  seconds: number;
}

const b64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toBase64(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += b64[a >> 2] + b64[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? b64[((b & 15) << 2) | (c >> 6)] : '=';
    out += i + 2 < bytes.length ? b64[c & 63] : '=';
  }
  return out;
}

function fromBase64(s: string): number[] {
  const out: number[] = [];
  const v = (ch: string) => b64.indexOf(ch);
  for (let i = 0; i < s.length; i += 4) {
    const a = v(s[i]);
    const b = v(s[i + 1]);
    const c = s[i + 2] === '=' ? -1 : v(s[i + 2]);
    const d = s[i + 3] === '=' ? -1 : v(s[i + 3]);
    out.push((a << 2) | (b >> 4));
    if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
    if (d >= 0) out.push(((c & 3) << 6) | d);
  }
  return out;
}

/** Pack inputs: runs of identical steps, small deltas, or absolute positions. */
export function packInputs(inputs: Input[]): string {
  const bytes: number[] = [];
  let px = 0;
  let py = 0;
  let pb = -1;
  let run = 0;
  const flush = () => {
    while (run > 0) {
      const n = Math.min(run, 0x3fff);
      bytes.push(0x00 | (pb & 3), n & 0xff, n >> 8);
      run -= n;
    }
  };
  for (const inp of inputs) {
    const x = Math.round(inp.x * Q);
    const y = Math.round(inp.y * Q);
    const b = (inp.grow ? 1 : 0) | (inp.wither ? 2 : 0);
    const dx = x - px;
    const dy = y - py;
    if (dx === 0 && dy === 0 && b === pb) {
      run++;
    } else {
      flush();
      if (dx >= -128 && dx <= 127 && dy >= -128 && dy <= 127) {
        bytes.push(0x04 | b, dx & 0xff, dy & 0xff);
      } else {
        const ux = x & 0xffff;
        const uy = y & 0xffff;
        bytes.push(0x08 | b, ux & 0xff, ux >> 8, uy & 0xff, uy >> 8);
      }
    }
    px = x;
    py = y;
    pb = b;
  }
  flush();
  return toBase64(bytes);
}

export function unpackInputs(data: string): Input[] {
  const bytes = fromBase64(data);
  const out: Input[] = [];
  let x = 0;
  let y = 0;
  let i = 0;
  const s8 = (v: number) => (v > 127 ? v - 256 : v);
  const s16 = (v: number) => (v > 32767 ? v - 65536 : v);
  while (i < bytes.length) {
    const head = bytes[i++];
    const b = head & 3;
    const kind = head >> 2;
    let n = 1;
    if (kind === 0) {
      n = bytes[i] | (bytes[i + 1] << 8);
      i += 2;
    } else if (kind === 1) {
      x += s8(bytes[i]);
      y += s8(bytes[i + 1]);
      i += 2;
    } else {
      x = s16(bytes[i] | (bytes[i + 1] << 8));
      y = s16(bytes[i + 2] | (bytes[i + 3] << 8));
      i += 4;
    }
    for (let k = 0; k < n; k++) out.push({ x: x / Q, y: y / Q, grow: (b & 1) !== 0, wither: (b & 2) !== 0 });
  }
  return out;
}

export function checkSample(sim: Sim): number[] {
  if (sim.segs.length === 0) return [sim.tick, 0, 0, 0];
  const t = sim.tipPoint();
  return [sim.tick, Math.round(t.x * 1000), Math.round(t.y * 1000), sim.segs.length];
}

export const CHECK_EVERY = 30;

export interface ReplayResult {
  ok: boolean;
  /** Steps on which the lantern was outside the frame a player would see. */
  offscreen: number;
  /** First tick at which the run left the recorded path, or -1. */
  divergedAt: number;
  reason: string;
}

/** Play a replay on a fresh sim and say whether it still does what it should. */
export function playReplay(sim: Sim, replay: Replay, onStep?: (sim: Sim) => void, sandbox = false): ReplayResult {
  const inputs = unpackInputs(replay.data);
  const rig = new CameraRig(sandbox);
  let offscreen = 0;
  if (inputs.length) rig.snap(sim, inputs[0].x, inputs[0].y);
  let ci = 0;
  let divergedAt = -1;
  let maxLen = sim.maxLen;
  let reached = false;
  for (let i = 0; i < inputs.length; i++) {
    if (!rig.inView(inputs[i].x, inputs[i].y, 0.03)) offscreen++;
    sim.step(inputs[i]);
    rig.step(sim, inputs[i].x, inputs[i].y);
    if (onStep) onStep(sim);
    maxLen = Math.max(maxLen, sim.maxLen);
    if (replay.expect.reach && sim.segs.length > 0) {
      const t = sim.tipPoint();
      const r = replay.expect.reach;
      if (Math.hypot(t.x - r.x, t.y - r.y) <= r.r) reached = true;
    }
    if (ci < replay.checks.length && replay.checks[ci][0] === sim.tick) {
      const got = checkSample(sim);
      const want = replay.checks[ci];
      if (divergedAt < 0 && (got[1] !== want[1] || got[2] !== want[2] || got[3] !== want[3])) divergedAt = sim.tick;
      ci++;
    }
  }
  const e = replay.expect;
  let reason = '';
  if (e.state && sim.state !== e.state) reason = `state is ${sim.state}, expected ${e.state}`;
  else if (e.beat !== undefined && sim.beat < e.beat) reason = `reached beat ${sim.beat}, expected ${e.beat}`;
  else if (e.minMax !== undefined && maxLen < e.minMax) reason = `max length ${maxLen}, expected ${e.minMax}`;
  else if (e.reach && !reached) reason = `tip never reached (${e.reach.x}, ${e.reach.y})`;
  return { ok: reason === '', offscreen, divergedAt, reason };
}
