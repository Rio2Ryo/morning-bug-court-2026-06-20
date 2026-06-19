import { runScenario, stateSummary, type Verdict } from '../src/lib/court.ts';

const args = process.argv.slice(2);
const get = (name: string, fallback?: string) => {
  const exact = args.find((a) => a.startsWith(`--${name}=`));
  if (exact) return exact.split('=').slice(1).join('=');
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const seed = get('seed', 'morning-ryo')!;
const loopRaw = Number(get('loop', '2'));
const loop = Number.isFinite(loopRaw) ? Math.max(1, Math.min(9, Math.floor(loopRaw))) : 2;
const verdict = (get('verdict', 'repair') as Verdict) || 'repair';
const weird = get('weird');
const json = args.includes('--json');
const state = runScenario(seed, loop, verdict, weird);

if (json) {
  console.log(JSON.stringify({ summary: stateSummary(state), state }, null, 2));
} else {
  const summary = stateSummary(state);
  console.log(`Morning Bug Court / ${summary.seed} / loop ${summary.loop}`);
  console.log(`${summary.title}`);
  console.log(`accuser=${summary.accuser} accused=${summary.accused} witness=${summary.witness} verdict=${summary.verdict}`);
  console.log(`strongestFaction=${summary.strongestFaction?.[0]}:${summary.strongestFaction?.[1]}`);
  console.log(`sideEffects=${summary.sideEffects.join(' | ')}`);
  console.log(`log=${summary.log.join(' -> ')}`);
}
