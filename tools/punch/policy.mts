/** Whole matches: following the advice, and the same with punches taken away or played full. npx tsx policy.mts <level> <matches> [CONFIG.batting overrides] */
const R = '../../src/engine/';
const { Match } = await import(R + 'match.ts'), { SensibleBot, playOut } = await import(R + 'bots.ts'), { Rng } = await import(R + 'rng.ts'), { CONFIG } = await import(R + 'config.ts');
const [lv, n, over] = process.argv.slice(2), N = Number(n); if (over) Object.assign(CONFIG.batting, JSON.parse(over));
const mk: Record<string, (i: number) => any> = {
  advice: () => new SensibleBot({ noise: 0 }), 'advice, no punch in list': () => new SensibleBot({ noise: 0, noPunch: true }),
  'advice, punches hit full': () => { const b = new SensibleBot({ noise: 0 }), s = b.shot.bind(b); b.shot = (m: any) => { const c: any = s(m); return c.punch ? { shot: c.shot, lofted: false } : c; }; return b; },
  'advice, full ones punched': () => { const b = new SensibleBot({ noise: 0 }), s = b.shot.bind(b); b.shot = (m: any) => { const c: any = s(m); return c.lofted ? c : { ...c, punch: true }; }; return b; },
};
const only = process.argv[5]; for (const k in mk) { if (only && k !== only) continue; let w = 0, t = 0, p = 0, full = 0, l = 0, other = 0, balls = 0; for (let i = 0; i < N; i++) { const m = playOut(new Match(lv as any, i * 7919 + 77), mk[k](i)); if (m.result === 'win') w++; if (m.result === 'tie') t++; for (const h of m.history) { balls++; if (h.punch) p++; else if (h.lofted) l++; else if (['forwardDefence', 'backFootDefence', 'leave', 'lateCut'].includes(h.shot!)) other++; else full++; } }
  const q = w / N; console.log(lv.padEnd(7), k.padEnd(28), `win ${(q * 100).toFixed(1)} ±${(Math.sqrt(q * (1 - q) / N) * 100).toFixed(1)} tie ${(t / N * 100).toFixed(1)} | punched ${(p / balls * 100).toFixed(1)}% lofted ${(l / balls * 100).toFixed(1)}% full ${(full / balls * 100).toFixed(1)}% block/leave/late cut ${(other / balls * 100).toFixed(1)}% | n=${N}, balls ${balls}`); }
