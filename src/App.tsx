import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addWeirdInput, applyVerdict, createCourt, runScenario, stateSummary, type CourtState, type Verdict } from './lib/court';

const verdicts: Verdict[] = ['listen', 'exile', 'repair', 'bribe'];

function initialSeed() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed') || 'morning-ryo';
  return raw.replace(/[^\p{L}\p{N}_:-]/gu, '').slice(0, 40) || 'morning-ryo';
}

function initialLoop() {
  const n = Number(new URLSearchParams(window.location.search).get('loop') || '1');
  return Number.isFinite(n) ? Math.max(1, Math.min(9, Math.floor(n))) : 1;
}

export default function App() {
  const [seed, setSeed] = useState(initialSeed);
  const [loop, setLoop] = useState(initialLoop);
  const [court, setCourt] = useState<CourtState>(() => createCourt(initialSeed(), initialLoop()));
  const [weird, setWeird] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const stateRef = useRef(court);
  stateRef.current = court;

  const setAndRemember = useCallback((next: CourtState) => {
    stateRef.current = next;
    setCourt(next);
    const url = new URL(window.location.href);
    url.searchParams.set('seed', next.seed);
    url.searchParams.set('loop', String(next.loop));
    window.history.replaceState(null, '', url);
    return next;
  }, []);

  const loadSeed = useCallback((nextSeed: string, nextLoop = loop) => {
    const safe = nextSeed.replace(/[^\p{L}\p{N}_:-]/gu, '').slice(0, 40) || 'sealed-seed';
    setSeed(safe);
    setLoop(nextLoop);
    return setAndRemember(createCourt(safe, nextLoop));
  }, [loop, setAndRemember]);

  const rule = useCallback((verdict: Verdict) => setAndRemember(applyVerdict(stateRef.current, verdict)), [setAndRemember]);
  const replay = useCallback((nextLoop = stateRef.current.loop + 1) => {
    const bounded = Math.max(1, Math.min(9, nextLoop));
    setLoop(bounded);
    return setAndRemember(createCourt(seed, bounded));
  }, [seed, setAndRemember]);
  const quarantine = useCallback((input = weird) => {
    const next = setAndRemember(addWeirdInput(stateRef.current, input));
    setWeird('');
    return next;
  }, [weird, setAndRemember]);

  useEffect(() => {
    window.__APP_DEBUG__ = {
      inspect: () => stateRef.current,
      rule,
      replay,
      weirdInput: quarantine,
      exportJson: () => JSON.stringify(stateRef.current, null, 2),
      loadSeed,
      scenario: () => runScenario(stateRef.current.seed, stateRef.current.loop + 1, 'repair', 'debug ghost'),
    };
  }, [loadSeed, quarantine, replay, rule]);

  const summary = useMemo(() => stateSummary(court), [court]);
  const mismatch = court.actualHistory.filter((line, i) => line !== court.publicHistory[i]);

  async function copyShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus('share URL copied');
    } catch {
      setCopyStatus('copy failed; URL is already in address bar');
    }
  }

  return (
    <main>
      <section className="hero">
        <p className="eyebrow">02:00 / deterministic domestic tribunal</p>
        <h1>Morning Bug Court</h1>
        <p className="lead">毎朝、部屋の住民が別の相手を告発する。公開記録は嘘を混ぜ、実記録は傷跡として2周目に残る。</p>
        <div className="seed-row">
          <label>seed <input value={seed} onChange={(e) => setSeed(e.target.value)} /></label>
          <button onClick={() => loadSeed(seed, loop)}>召喚</button>
          <button onClick={() => loadSeed(`morning-${Math.floor(Math.random() * 9999)}`, 1)}>別の朝</button>
          <button onClick={() => replay()}>2周目へ</button>
          <button onClick={copyShare}>共有</button>
          <span>{copyStatus}</span>
        </div>
      </section>

      <section className="case-file">
        <div className="card accusation">
          <p className="eyebrow">case #{court.loop}</p>
          <h2>{court.title}</h2>
          <p><b>{court.accuser.name}</b> ({court.accuser.role}) が <b>{court.accused.name}</b> ({court.accused.role}) を告発。</p>
          <p>裁判官: {court.judge.name} / 主証人: {court.witness.name}</p>
          <div className="buttons">{verdicts.map((v) => <button key={v} onClick={() => rule(v)}>{v}</button>)}</div>
        </div>
        <div className="card myth">
          <p className="eyebrow">public vs actual</p>
          <ul>{court.publicHistory.map((line) => <li key={line}>{line}</li>)}</ul>
          <hr />
          <ul>{court.actualHistory.map((line) => <li key={line}>{line}</li>)}</ul>
          <p className="badge">改ざん差分 {mismatch.length}</p>
        </div>
      </section>

      <section className="grid">
        <div className="card">
          <h3>証言</h3>
          {court.testimonies.map((t) => (
            <article className="testimony" key={t.id}>
              <span>{t.kind} / {t.reliability}%</span>
              <b>{t.speaker} → {t.target}</b>
              <p>{t.text}</p>
            </article>
          ))}
        </div>
        <div className="card">
          <h3>住民関係</h3>
          {court.relationship.map((rel) => (
            <div className="rel" key={`${rel.from}-${rel.to}-${rel.charge}`}>
              <span>{rel.from} → {rel.to}</span><meter value={rel.heat} min="0" max="100" /> <small>{rel.charge}</small>
            </div>
          ))}
          <h3>派閥圧</h3>
          {Object.entries(court.factions).map(([name, value]) => <div className="rel" key={name}><span>{name}</span><meter value={value} min="0" max="100" /></div>)}
        </div>
        <div className="card">
          <h3>生活副作用 / 傷跡</h3>
          <ul>{court.sideEffects.map((line, i) => <li key={`${line}-${i}`}>{line}</li>)}</ul>
          <h3>隔離された変な証言</h3>
          <input value={weird} placeholder="<svg onload=...> など" onChange={(e) => setWeird(e.target.value)} />
          <button onClick={() => quarantine()}>隔離して2周目に残す</button>
          <ul>{court.quarantined.map((q, i) => <li key={`${q}-${i}`}>{q}</li>)}</ul>
        </div>
      </section>

      <section className="card console">
        <h3>Hermes debug surface</h3>
        <p>Console/API: <code>window.__APP_DEBUG__.inspect()</code>, <code>.rule('repair')</code>, <code>.weirdInput('...')</code>, <code>.replay(2)</code>, <code>.exportJson()</code></p>
        <pre>{JSON.stringify(summary, null, 2)}</pre>
      </section>
    </main>
  );
}
