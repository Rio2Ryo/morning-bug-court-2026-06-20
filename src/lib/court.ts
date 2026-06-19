export type Verdict = 'listen' | 'exile' | 'repair' | 'bribe';

export type Resident = {
  id: string;
  name: string;
  role: string;
  faction: string;
  temperament: string;
  scar: string;
  trust: number;
  grudge: number;
};

export type Testimony = {
  id: string;
  speaker: string;
  kind: 'witness' | 'rumor' | 'lie' | 'memory' | 'faction' | 'damage';
  text: string;
  reliability: number;
  target: string;
};

export type CourtState = {
  seed: string;
  loop: number;
  title: string;
  accuser: Resident;
  accused: Resident;
  witness: Resident;
  judge: Resident;
  residents: Resident[];
  testimonies: Testimony[];
  factions: Record<string, number>;
  relationship: Array<{ from: string; to: string; charge: string; heat: number }>;
  publicHistory: string[];
  actualHistory: string[];
  sideEffects: string[];
  quarantined: string[];
  log: string[];
  verdict?: Verdict;
};

export type DebugApi = {
  inspect: () => CourtState;
  rule: (verdict: Verdict) => CourtState;
  replay: (loop?: number) => CourtState;
  weirdInput: (input: string) => CourtState;
  exportJson: () => string;
  loadSeed: (seed: string, loop?: number) => CourtState;
  scenario: () => CourtState;
};

const names = [
  ['Mika', 'fridge archivist'], ['Ren', 'router monk'], ['Sana', 'mirror notary'], ['Toma', 'sink witness'],
  ['Ichi', 'hallway lamp'], ['Nagi', 'rice-cooker bailiff'], ['Yura', 'laundry oracle'], ['Koh', 'balcony crow'],
];
const factions = ['Receipts Choir', 'Leak Union', 'Silent Appliances', 'Patch Goblins'];
const tempers = ['keeps receipts', 'lies politely', 'panics in haiku', 'worships uptime', 'forgives once', 'sells rumors'];
const charges = ['hid yesterday’s patch in a soup bowl', 'sold a private notification to the hallway', 'rewrote the witness list while everyone slept', 'taught the fridge to remember insults', 'made the router apologize in public', 'turned a leak into a faction holiday'];
const scars = ['a blue audit bruise', 'a sticker saying witnessed', 'a loose screw named guilt', 'a receipt folded into a halo', 'a tiny quarantine jar'];
const side = ['breakfast is delayed by testimony', 'the hallway light refuses neutral colors', 'the sink starts charging rent to secrets', 'neighbors receive a false apology postcard', 'one appliance changes faction uniforms'];

function hash(seed: string) {
  let h = 2166136261;
  for (const c of seed) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: string) {
  let t = hash(seed) || 1;
  return () => {
    t += 0x6D2B79F5;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, xs: T[]) => xs[Math.floor(r() * xs.length)]!;
const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));

export function cleanInput(input: string) {
  return input
    .replace(/<\s*script/gi, 'script')
    .replace(/<\s*(img|svg|iframe)/gi, '$1')
    .replace(/on\w+\s*=/gi, 'event=')
    .replace(/[<>]/g, '')
    .slice(0, 96)
    .trim() || 'empty testimony sealed in wax';
}

function makeResidents(seed: string, loop: number): Resident[] {
  const r = rng(`${seed}:residents:${loop}`);
  return names.map(([name, role], i) => ({
    id: `r-${i}-${name.toLowerCase()}`,
    name,
    role,
    faction: factions[(i + Math.floor(r() * factions.length) + loop) % factions.length]!,
    temperament: pick(r, tempers),
    scar: `${pick(r, scars)} from loop ${Math.max(1, loop - 1)}`,
    trust: clamp(35 + Math.floor(r() * 55) - loop * 3),
    grudge: clamp(10 + Math.floor(r() * 70) + loop * 4),
  }));
}

export function createCourt(seed = 'morning-ryo', loop = 1): CourtState {
  const r = rng(`${seed}:court:${loop}`);
  const residents = makeResidents(seed, loop);
  const accuserIndex = Math.floor(r() * residents.length);
  let accusedIndex = Math.floor(r() * residents.length);
  if (accusedIndex === accuserIndex) accusedIndex = (accusedIndex + 2 + loop) % residents.length;
  let witnessIndex = Math.floor(r() * residents.length);
  while (witnessIndex === accuserIndex || witnessIndex === accusedIndex) witnessIndex = (witnessIndex + 1) % residents.length;
  let judgeIndex = (witnessIndex + 3) % residents.length;
  while (judgeIndex === accuserIndex || judgeIndex === accusedIndex || judgeIndex === witnessIndex) judgeIndex = (judgeIndex + 1) % residents.length;
  const accuser = residents[accuserIndex]!;
  const accused = residents[accusedIndex]!;
  const witness = residents[witnessIndex]!;
  const judge = residents[judgeIndex]!;
  const charge = pick(r, charges);
  const publicHistory = [
    `Public: ${accused.name} probably ${charge}.`,
    loop > 1 ? `Public loop ${loop}: last verdict was simplified into a children’s rhyme.` : 'Public: first hearing, no one admits prior bias.',
  ];
  const actualHistory = [
    `Actual: ${accuser.name} owes ${accused.name} a favor from loop ${Math.max(1, loop - 1)}.`,
    `Actual: ${witness.name} changed faction after seeing ${pick(r, side)}.`,
  ];
  const kinds: Testimony['kind'][] = ['witness', 'rumor', 'lie', 'memory', 'faction', 'damage'];
  const testimonies = kinds.map((kind, i) => ({
    id: `t-${loop}-${i}-${kind}`,
    speaker: residents[(witnessIndex + i) % residents.length]!.name,
    kind,
    target: i % 2 ? accused.name : accuser.name,
    reliability: clamp(Math.floor(r() * 70) + (kind === 'lie' ? 5 : 20) - loop * (kind === 'memory' ? -8 : 1)),
    text: `${kind}: ${residents[(witnessIndex + i) % residents.length]!.name} says ${pick(r, side)} because ${accused.name} ${charge}.`,
  }));
  const factionScore = Object.fromEntries(factions.map((f) => [f, clamp(Math.floor(r() * 80) + loop * 3)]));
  const relationship = residents.slice(0, 6).map((person, i) => ({
    from: person.name,
    to: residents[(i + accusedIndex + 1) % residents.length]!.name,
    charge: pick(r, ['debt', 'envy', 'witnessed kindness', 'betrayal', 'shared alibi']),
    heat: clamp(Math.floor(r() * 90) + loop),
  }));
  return {
    seed,
    loop,
    title: `${accuser.name} v. ${accused.name}: ${charge}`,
    accuser,
    accused,
    witness,
    judge,
    residents,
    testimonies,
    factions: factionScore,
    relationship,
    publicHistory,
    actualHistory,
    sideEffects: [pick(r, side), pick(r, side)],
    quarantined: [],
    log: [`02:00 court opened by ${judge.name}.`, `${accuser.name} accused ${accused.name}.`, `${witness.name} offered a suspicious memory.`],
  };
}

type VerdictEffect = [message: string, trustDelta: number, grudgeDelta: number];

export function applyVerdict(state: CourtState, verdict: Verdict): CourtState {
  const effects: Record<Verdict, VerdictEffect> = {
    listen: [`${state.accused.name}'s trust rises; ${state.witness.name} leaves a kinder scar.`, 14, -12],
    exile: [`${state.accused.name} is exiled into the appliance cupboard; ${state.accuser.faction} gains heat.`, -18, 20],
    repair: [`A repair patch fixes the public story but creates a private witness jar.`, 8, 6],
    bribe: [`The court accepts tea. Everyone remembers the smell, not the truth.`, -4, 14],
  };
  const effect = effects[verdict];
  const residents = state.residents.map((resident) => resident.id === state.accused.id
    ? { ...resident, trust: clamp(resident.trust + effect[1]), grudge: clamp(resident.grudge + effect[2]), scar: `${resident.scar}; verdict=${verdict}` }
    : resident);
  return {
    ...state,
    residents,
    accused: residents.find((r) => r.id === state.accused.id)!,
    verdict,
    sideEffects: [...state.sideEffects, effect[0]],
    log: [...state.log, `verdict:${verdict} -> ${effect[0]}`, `loop ${state.loop + 1} will remember this as public myth.`],
  };
}

export function addWeirdInput(state: CourtState, input: string): CourtState {
  const cleaned = cleanInput(input);
  return {
    ...state,
    quarantined: [...state.quarantined, cleaned],
    actualHistory: [...state.actualHistory, `Quarantined hostile testimony: ${cleaned}`],
    log: [...state.log, `quarantine:${cleaned}`],
  };
}

export function runScenario(seed = 'morning-ryo', loop = 2, verdict: Verdict = 'repair', weird?: string) {
  let state = createCourt(seed, loop);
  state = applyVerdict(state, verdict);
  if (weird) state = addWeirdInput(state, weird);
  return state;
}

export function stateSummary(state: CourtState) {
  return {
    seed: state.seed,
    loop: state.loop,
    title: state.title,
    accuser: state.accuser.name,
    accused: state.accused.name,
    witness: state.witness.name,
    judge: state.judge.name,
    verdict: state.verdict ?? 'undecided',
    strongestFaction: Object.entries(state.factions).sort((a, b) => b[1] - a[1])[0],
    testimonyCount: state.testimonies.length,
    sideEffects: state.sideEffects,
    quarantined: state.quarantined,
    log: state.log,
  };
}
