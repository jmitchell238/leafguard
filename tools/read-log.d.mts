export interface LogEntry {
  ms: number;
  time: string;
  wall: number;
  level: 'INFO' | 'WARN' | 'ERROR';
  cat: string;
  msg: string;
  raw: string;
}
export interface LogSummary {
  launches: { n: number; time: string; line: number; lines: number; errors: number; warnings: number; lostTaps: number }[];
  issues: { launch: number | undefined; level: string; cat: string; msg: string; time: string }[];
  lostTaps: { launch: number | undefined; time: string; ms: number }[];
  spans: { launch: number | undefined; scene: string; from: number; to: number | null; ms: number | null }[];
  runs: {
    launch: number | undefined;
    n: number;
    map: string;
    difficulty: string;
    player: string;
    from: string;
    rounds: { shown: number; total: number; abs: number }[];
    ends: { shown: number }[];
    result: string | null;
    repeats: { shown: number; abs: number; afterDefeat: boolean; time: string }[];
  }[];
  tail: string[];
  total: number;
}
export function parseLine(raw: string): LogEntry | null;
export function summarize(text: string): LogSummary;
export function format(summary: LogSummary): string;
