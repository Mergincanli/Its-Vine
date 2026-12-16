// The run log: one function, console only.

export interface BeatRow {
  beat: number;
  name: string;
  seconds: number;
  falls: number;
  snips: number;
  nibbles: number;
}

const rows: BeatRow[] = [];
let current: BeatRow | null = null;

export function log(event: string, data: Record<string, unknown> = {}): void {
  console.log(`[run] ${event}`, data);
  if (event === 'run_start') {
    rows.length = 0;
    current = null;
  } else if (event === 'beat_start') {
    current = { beat: Number(data.beat), name: String(data.name ?? ''), seconds: 0, falls: 0, snips: 0, nibbles: 0 };
    rows.push(current);
  } else if (event === 'beat_complete' && current) current.seconds = Number(data.seconds);
  else if (event === 'fall' && current) current.falls++;
  else if (event === 'snip' && current) current.snips++;
  else if (event === 'nibble' && current) current.nibbles++;
  else if (event === 'run_complete') {
    // The per-beat table, to tune the journey toward six minutes.
    console.table(rows.map((r) => ({ ...r, seconds: Math.round(r.seconds * 10) / 10 })));
    console.log(`[run] total ${Number(data.seconds).toFixed(1)} s`);
  }
}

export function beatRows(): BeatRow[] {
  return rows;
}
