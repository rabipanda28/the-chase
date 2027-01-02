// Watches computer matches and measures how every player bats, bowls and fields, against the coaching points in docs/COACHING.md.
// Needs `npx vite --port 5173` running and Playwright's Chromium. About 20 seconds a match, four at a time.
//   node tools/coach.cjs 1,2,3,4                          watch those matches (seeds); prints a table and writes coach-report.json
//   node tools/coach.cjs 1,2 medium pull,hook,squareCut   the same, with the first balls of each match played with those shots
//   node tools/coach.cjs look 1 12 BowlerName pull 0.62   pictures of one moment: seed, ball, player, movement and its time, all as the report gives them
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const args = process.argv.slice(2), look = args[0] === 'look', OUT = process.env.COACH_OUT || path.join(__dirname, '..');

/** One rule for each coaching point: [area, moment, what it should look like, handbook page, the measurement, lowest, highest, unit]. V is the Discovery Vitality manual, CA the Cricket Australia booklet. The limits are ours: the handbooks give no numbers. */
const RULES = [
  ['Batting', 'stance', 'Feet level with each other', 'V13-14', 'feetOpen', -0.12, 0.12, 'm'],
  ['Batting', 'stance', 'Knees slightly bent', 'V13-14', 'kneeMin', 125, 172, 'deg'],
  ['Batting', 'stance', 'Bat resting on the ground', 'V14', 'toeUp', -0.05, 0.05, 'm'],
  ['Batting', 'stance', 'Head over middle and leg, in the bowler\'s channel', 'V14', 'headX', -0.15, 0.15, 'm'],
  ['Batting', 'footIn', 'Front foot beside the ball, on the leg side of its line', 'V18, V43', 'footLine', 0.08, 0.3, 'm'],
  ['Batting', 'footWide', 'Front foot beside the ball in the off and cover drives', 'V18, NZA', 'footLine', 0.08, 0.4, 'm'],
  ['Batting', 'footBlock', 'Front foot beside the ball in a block', 'V18, V43', 'footLine', 0, 0.3, 'm'],
  ['Batting', 'front', 'Head over the line of the ball', 'V15, V43', 'headLine', 0, 0.15, 'm'],
  ['Batting', 'front', 'Ball played under the eyes', 'V15', 'eyeAhead', -0.25, 0.2, 'm'],
  ['Batting', 'eyesOn', 'Ball played under the eyes in the on drive', 'V15, NZA', 'eyeAhead', -0.35, 0.2, 'm'],
  ['Batting', 'swing', 'Bat clear of the front leg and pad', 'ours', 'pad', 0, 9, 'm'],
  ['Batting', 'front', 'Weight forward over the front foot', 'V16, V18', 'weight', 0.55, 1.1, 'share'],
  ['Batting', 'front', 'Back leg straight', 'V16', 'backKnee', 145, 181, 'deg'],
  ['Batting', 'front', 'Top hand in control: front elbow up near the shoulder', 'V16, V18', 'elbowDrop', -0.5, 0.14, 'm'],
  ['Batting', 'block', 'Bat angled down, not laid back', 'V16-17', 'batLean', 5, 35, 'deg'],
  ['Batting', 'back', 'Back foot moved back before contact', 'V17, V19-20', 'backStep', 0.1, 1, 'm'],
  ['Batting', 'back', 'Back foot goes across to off stump, not to leg', 'V17, V19-20', 'backAcross', -0.05, 0.6, 'm'],
  ['Batting', 'cross', 'Front arm long at contact', 'V19-20', 'frontElbow', 130, 181, 'deg'],
  ['Batting', 'cross', 'Back arm long at contact', 'V19-20', 'backElbow', 130, 181, 'deg'],
  ['Batting', 'crossLow', 'Bat does not climb after the ball when it is kept down', 'V19-20', 'climb', -1, 0.06, 'm'],
  ['Batting', 'crossLow', 'Bat face closed a little, not pointing up', 'V19-20', 'facePitch', -45, 3, 'deg'],
  ['Batting', 'pull', 'Head still while the feet move', 'V20', 'headMove', 0, 0.15, 'm'],
  ['Batting', 'contact', 'Face turned towards the ball', 'V14-15', 'gaze', 0, 40, 'deg'],
  ['Bowling', 'runup', 'Hands above the waist', 'V25', 'handsLow', 0, 0.25, 'share of run'],
  ['Bowling', 'runup', 'Body leans forward', 'V25', 'lean', 0, 30, 'deg'],
  ['Bowling', 'gather', 'Head and body upright in the jump', 'V25', 'bend', 0, 25, 'deg'],
  ['Bowling', 'backfoot', 'Back foot square to the hips and shoulders', 'V26-27, CA27', 'footHips', 0, 35, 'deg'],
  ['Bowling', 'frontfoot', 'Front foot points down the pitch', 'V26', 'footTurn', 0, 35, 'deg'],
  ['Bowling', 'release', 'Body not falling away to the side', 'V25', 'sideLean', 0, 35, 'deg'],
  ['Bowling', 'backfoot', 'Hips and shoulders in line with each other', 'V26, CA27', 'twist', 0, 30, 'deg'],
  ['Bowling', 'backfoot', 'Front arm reaches high', 'CA27', 'frontArm', 0, 1.2, 'm above head'],
  ['Bowling', 'backfoot', 'No excessive lean back', 'V25', 'leanBack', -25, 40, 'deg'],
  ['Bowling', 'release', 'Front leg braced', 'V28', 'brace', 155, 181, 'deg'],
  ['Bowling', 'release', 'Ball let go at the highest point', 'V29', 'belowTop', 0, 0.06, 'm'],
  ['Bowling', 'release', 'Arm does not straighten, which would be a throw', 'laws', 'straightens', -20, 15, 'deg'],
  ['Bowling', 'release', 'Front arm pulled down', 'CA27', 'frontDown', -1, 0, 'm above shoulder'],
  ['Bowling', 'after', 'Bowling arm follows through across the body', 'V29, CA27', 'crosses', 0.15, 1, 'm past hips'],
  ['Bowling', 'after', 'Follows through straight', 'V29', 'drifts', 0, 0.45, 'm'],
  ['Fielding', 'ready', 'Low and crouched as the ball is bowled', 'V35', 'hip', 0.4, 0.72, 'of own size'],
  ['Fielding', 'ready', 'Knees bent', 'V35, CA30', 'kneeMin', 70, 150, 'deg'],
  ['Fielding', 'ready', 'Feet shoulder width', 'CA30', 'feet', 0.3, 0.75, 'm'],
  ['Fielding', 'ready', 'Square to the batter', 'V35', 'turned', 0, 25, 'deg'],
  ['Fielding', 'ready', 'Head up, looking at the batter', 'V33', 'gaze', 0, 25, 'deg'],
  ['Fielding', 'pickup', 'Both hands on the ball', 'V35', 'farHand', 0, 0.28, 'm'],
  ['Fielding', 'pickup', 'Left foot in front of the right', 'V35', 'leftAhead', 0.05, 1.5, 'm'],
  ['Fielding', 'pickup', 'Down low to the ball', 'V35, CA30', 'hip', 0.1, 0.62, 'of own size'],
  ['Fielding', 'pickup', 'Eyes on the ball into the hands', 'V33, CA30', 'gaze', 0, 62, 'deg'],
  ['Fielding', 'hardPickup', 'A knee down behind a ball hit hard at them', 'V35', 'knee', 0, 0.22, 'm up'],
  ['Fielding', 'wind', 'Front arm out at shoulder height', 'V36', 'armLevel', -0.2, 0.2, 'm from shoulder'],
  ['Fielding', 'wind', 'Front arm points at the target', 'V36', 'armOff', 0, 30, 'deg'],
  ['Fielding', 'wind', 'Throwing elbow near a right angle', 'V36', 'elbow', 65, 120, 'deg'],
  ['Fielding', 'wind', 'Throwing elbow level with the shoulder or above', 'CA30', 'elbowUp', -0.08, 0.6, 'm'],
  ['Fielding', 'letgo', 'Arm upright as the ball goes', 'V36', 'armTilt', 0, 35, 'deg'],
  ['Fielding', 'letgo', 'Weight on to the front foot', 'V36', 'weight', 0.5, 1.3, 'share'],
  ['Fielding', 'nearThrow', 'Underarm from close in', 'V36', 'handUp', -2, 0, 'm above shoulder'],
  ['Fielding', 'catch', 'Two hands on the ball', 'V33, CA30', 'farHand', 0, 0.28, 'm'],
  ['Fielding', 'catch', 'Eyes on the ball', 'V33-34', 'gaze', 0, 35, 'deg'],
  ['Fielding', 'highCatch', 'Caught in line with the eyes', 'V34', 'aboveEyes', -0.25, 0.3, 'm'],
  ['Keeping', 'ready', 'Crouched', 'V38', 'hip', 0.2, 0.6, 'of own size'],
  ['Keeping', 'ready', 'Feet shoulder width', 'V38', 'feet', 0.3, 0.75, 'm'],
  ['Keeping', 'ready', 'A little to the off side', 'V38', 'offside', 0.05, 1.5, 'm'],
  ['Keeping', 'take', 'Two gloves on the ball', 'V39', 'farHand', 0, 0.28, 'm'],
  ['Keeping', 'take', 'Head and body behind the line', 'V38', 'headLine', 0, 0.25, 'm'],
  ['Keeping', 'take', 'Watches it into the gloves', 'V38', 'gaze', 0, 50, 'deg'],
];

/** Runs in the page: plays on, and calls back with a measured moment. */
async function watcher({ stopAt }) {
  const P = await import('/src/render/poses.ts'), { Actor } = await import('/src/render/actor.ts'), d = director, V = d.ball.position.constructor, Q = d.ball.quaternion.constructor, D = 180 / Math.PI, C = 8.84;
  const names = new Map(Object.entries(P.SHOT_ANIMS).map(([k, v]) => [v.act, k])); for (const k of ['LEAVE', 'GUARD', 'TRIGGER', 'READY', 'KEEPER_READY', 'PICKUP', 'BARRIER', 'THROW', 'THROW_UNDER', 'SLIDE_STOP', 'BOWL_PACE', 'BOWL_SPIN', 'BOWL_OFF', 'BOWL_LEG', 'BOWL_SLING', 'BOWL_SKID']) names.set(P[k], k);
  /* A punch is a fresh copy of its stroke, with the same keys. */ const byKeys = new Map(Object.entries(P.SHOT_ANIMS).map(([k, v]) => [v.act.keys, k])), nameOf = (a) => names.get(a) ?? byKeys.get(a.keys) ?? (a.prone && a.dur === 0.9 ? 'DIVE_STOP' : a.keys[0] === P.CATCH.keys[0] || a.keys[0] === P.CATCH_LOW.keys[0] ? 'CATCH' : a.keys[0].p === P.KEEPER_READY.keys[0].p ? (a.dur === 0.9 ? 'KEEPER_TAKE' : 'KEEPER_STUMP') : '');
  const J = (a, n) => a.jointWorld(n, new V()), ang = (p, q, r) => p.clone().sub(q).angleTo(r.clone().sub(q)) * D, dir = (a, bone, x, y, z) => new V(x, y, z).applyQuaternion(a.rig.rotation(a.cur, bone, new Q())).applyQuaternion(a.group.quaternion);
  const gaze = (a, at) => { const h = J(a, 'Head'), f = dir(a, 'Head', 0, 0, 1); h.y += 0.08; return f.angleTo(at.clone().sub(h)) * D; };
  const knee = (a, s) => ang(J(a, s + ' Thigh'), J(a, s + ' Calf'), J(a, s + ' Foot')), elbow = (a, s) => ang(J(a, s + ' UpperArm'), J(a, s + ' Forearm'), J(a, s + ' Hand')), hands = (a) => ['L', 'R'].map((s) => J(a, s + ' Finger2')), local = (a, v) => a.group.worldToLocal(v.clone()), yaw = (v) => Math.atan2(v.x, v.z) * D, wrap = (x) => Math.abs(((x + 540) % 360) - 180);
  const rows = []; let ball = 0, wasRun = false, B = null, was = new V(), speed = 0, say = null; const seen = new Map();
  const put = (moment, a, name, at, m, more = {}) => { for (const k in m) m[k] = +m[k].toFixed(3); rows.push({ moment, who: a.player.name, name, at: +at.toFixed(3), ball, over: say, ...more, m }); };
  const crouch = (a) => { const l = J(a, 'L Toe0'), r = J(a, 'R Toe0'); return { hip: J(a, 'Pelvis').y / a.scale, kneeMin: Math.min(knee(a, 'L'), knee(a, 'R')), feet: Math.hypot(l.x - r.x, l.z - r.z) }; };
  const weight = (a, f, b) => { const x = local(a, J(a, f + ' Foot')), y = local(a, J(a, b + ' Foot')), p = local(a, J(a, 'Pelvis')), dx = x.x - y.x, dz = x.z - y.z; return ((p.x - y.x) * dx + (p.z - y.z) * dz) / Math.max(0.01, dx * dx + dz * dz); };

  /* Batting. World x is the off side for a right-hander, and every batter here is one. */
  const FRONT = ['straightDrive', 'coverDrive', 'onDrive', 'forwardDefence'], BACK = ['backFootDefence', 'backFootDrive', 'pull', 'hook', 'squareCut', 'squareCutUp'], CROSS = ['pull', 'squareCut', 'squareCutUp'];
  const stance = (a) => { const l = J(a, 'L Toe0'), r = J(a, 'R Toe0'); put('stance', a, 'GUARD', a.actTime, { feetOpen: r.x - l.x, kneeMin: Math.min(knee(a, 'L'), knee(a, 'R')), toeUp: B.toe, headX: J(a, 'Head').x }); };
  /** Metres between the middle of the blade and a bone. */
  const apart = (p, q, x, y) => { const e = y.clone().sub(x); let m = 9; for (let i = 0; i <= 16; i++) { const v = p.clone().lerp(q, i / 16), t = Math.max(0, Math.min(1, v.clone().sub(x).dot(e) / Math.max(1e-6, e.lengthSq()))); m = Math.min(m, v.distanceTo(x.clone().addScaledVector(e, t))); } return m; };
  const stroke = (e, a) => {
    const t = a.actTime, u = t - P.CONTACT_T, s = d.s; e.start ??= { back: J(a, 'R Toe0'), head: J(a, 'Head') };
    // The pad is taken as 9 cm round the shin and 10 cm round the thigh, blade and all. Good to a centimetre or two.
    if (u > -0.2 && u < 0.35) { const p = a.batPoint(0.28, new V()), q = a.batPoint(0.86, new V()), kn = J(a, 'L Calf'), gap = Math.min(apart(p, q, kn, J(a, 'L Foot')) - 0.09, apart(p, q, J(a, 'L Thigh'), kn) - 0.1); if (!e.pad || gap < e.pad.gap) e.pad = { gap, t }; }
    else if (u >= 0.35 && e.pad && !e.told) { e.told = true; if (s.hit && !s.hit.off) put('swing', a, e.name, e.pad.t, { pad: e.pad.gap }, { shot: e.name, lofted: !!s.lofted, punch: !!s.punch, length: s.delivery.length, line: s.delivery.line, kind: s.delivery.kind, contact: s.contact }); }
    if (!e.hit && u >= -0.009) {
      const b = d.contactPos.clone(), h = J(a, 'Head'), f = J(a, 'L Toe0'), r = J(a, 'R Toe0'), face = new V(0, 0, 1).applyQuaternion(a.cur.batQ).applyQuaternion(a.group.quaternion), blade = a.batPoint(0.86, new V()).sub(a.batPoint(0, new V())).normalize(), eye = h.clone().addScaledVector(dir(a, 'Head', 0, 0, 1), 0.1);
      e.hit = { y: a.batPoint(0.66, new V()).y, m: { gaze: gaze(a, b), /* Off side is plus, so this is plus with the foot on the leg side of the ball, where it leaves the bat room. */ footLine: b.x - f.x, headLine: Math.abs(eye.x - b.x), eyeAhead: eye.z - b.z, weight: weight(a, 'L', 'R'), backKnee: knee(a, 'R'), elbowDrop: J(a, 'L UpperArm').y - J(a, 'L Forearm').y, batLean: Math.atan2(blade.z, -blade.y) * D, backStep: r.z - e.start.back.z, backAcross: r.x - e.start.back.x, frontElbow: elbow(a, 'L'), backElbow: elbow(a, 'R'), facePitch: Math.asin(face.y) * D, headMove: h.distanceTo(B.head ?? e.start.head) }, t };
    }
    if (e.hit && !e.done && u >= 0.06) {
      e.done = true; const up = !!s.lofted, x = { shot: e.name, lofted: up, punch: !!s.punch, length: s.delivery.length, line: s.delivery.line, kind: s.delivery.kind, contact: s.contact }, { m } = e.hit, k = (...n) => Object.fromEntries(n.map((i) => [i, m[i]])), out = (mo, o) => put(mo, a, e.name, e.hit.t, o, x); if (s.contact === 'miss' || s.contact === 'none') return;
      out('contact', k('gaze')); const full = !['yorker', 'fullToss'].includes(x.length);
      if (FRONT.includes(e.name) && full) { out('front', k('headLine', ...(e.name === 'onDrive' ? [] : ['eyeAhead']), 'weight', 'backKnee', 'elbowDrop')); if (e.name === 'onDrive') out('eyesOn', k('eyeAhead')); }
      if ((/^(straight|off|cover|on)Drive/.test(e.name) || e.name === 'forwardDefence') && x.length !== 'fullToss' && d.contactPos.y < 0.7) out(e.name === 'forwardDefence' ? 'footBlock' : /^(off|cover)/.test(e.name) ? 'footWide' : 'footIn', k('footLine'));
      if (/Defence/.test(e.name) && full) out('block', k('batLean')); if (BACK.includes(e.name)) out('back', k('backStep', 'backAcross')); if (CROSS.includes(e.name)) { out('cross', k('frontElbow', 'backElbow')); if (!up) out('crossLow', { climb: a.batPoint(0.66, new V()).y - e.hit.y, facePitch: m.facePitch }); } if (e.name === 'pull') out('pull', k('headMove'));
    }
  };

  /* Bowling: every frame is kept from the run-up until the follow-through is over, then read back. */
  const bowlFrame = (a, t) => {
    const j = (n) => J(a, n), hip = j('Pelvis'), neck = j('Neck'), h = j('R Hand'), sh = j('R UpperArm'), head = j('Head');
    B.f.push({ t, name: 'act' in a.playing ? nameOf(a.playing.act) : 'run', at: a.actTime, hip, neck, head, h, sh, lh: j('L Hand'), ls: j('L UpperArm'), el: elbow(a, 'R'), kn: knee(a, 'L'), toe: [j('L Toe0'), j('R Toe0')], hy: yaw(dir(a, 'Pelvis', 0, 0, 1)), cy: yaw(dir(a, 'Spine2', 0, 0, 1)), fy: ['L', 'R'].map((s) => yaw(j(s + ' Toe0').sub(j(s + ' Foot')).setY(0))) });
  };
  const bowlDone = () => {
    const a = B.a, f = B.f, run = f.filter((x) => x.name === 'run' && x.t < -0.7), rel = f.reduce((m, x) => (Math.abs(x.t) < Math.abs(m.t) ? x : m), f[0]), x = { kind: d.s.delivery.kind }; if (!rel || Math.abs(rel.t) > 0.03) return;
    const lean = (q) => Math.atan2(q.neck.z - q.hip.z, q.neck.y - q.hip.y) * D, mid = (v) => v.sort((p, q) => p - q)[v.length >> 1];
    if (run.length > 20) put('runup', a, 'run', run[run.length >> 1].t, { handsLow: run.filter((q) => Math.min(q.h.y, q.lh.y) < q.hip.y).length / run.length, lean: mid(run.map(lean)) }, x);
    const down = (i, from, to) => f.find((q, n) => q.t > from && q.t < to && n && q.toe[i].y < 0.05 && Math.abs(q.toe[i].z - f[n - 1].toe[i].z) < 0.02), bf = down(1, -0.5, -0.05), ff = down(0, bf ? bf.t + 0.05 : -0.3, 0.05);
    const up = (q) => Math.hypot(q.neck.x - q.hip.x, q.neck.z - q.hip.z) / (q.neck.y - q.hip.y), jump = f.filter((q) => q.name !== 'run' && q.t < (bf?.t ?? -0.3)); if (jump.length) { const q = jump.reduce((m, x) => (up(x) > up(m) ? x : m)); put('gather', a, q.name, q.at, { bend: Math.atan(up(q)) * D }, x); }
    if (ff) put('frontfoot', a, ff.name, ff.at, { footTurn: wrap(ff.fy[0]) }, x);
    if (bf) put('backfoot', a, bf.name, bf.at, { twist: wrap(bf.hy - bf.cy), footHips: wrap(bf.fy[1] - bf.hy), frontArm: bf.lh.y - bf.head.y, leanBack: lean(bf) }, x);
    const level = f.find((q, n) => n && q.t > -0.3 && q.t < 0 && f[n - 1].h.y < f[n - 1].sh.y && q.h.y >= q.sh.y && q.h.z < q.sh.z), top = Math.max(...f.filter((q) => q.t > -0.2 && q.t < 0.15).map((q) => q.h.y));
    put('release', a, rel.name, rel.at, { brace: rel.kn, belowTop: top - rel.h.y, straightens: level ? rel.el - level.el : NaN, frontDown: rel.lh.y - rel.ls.y, sideLean: Math.abs(Math.atan2(rel.neck.x - rel.hip.x, rel.neck.y - rel.hip.y)) * D, ...(bf && ff ? { stride: Math.abs(ff.toe[0].z - bf.toe[1].z) } : {}) }, x);
    const after = f.filter((q) => q.t > 0.05 && q.t < 0.45 && q.name !== 'run'); if (after.length > 10) put('after', a, rel.name, after[after.length - 1].at, { crosses: Math.max(...after.map((q) => q.h.x - q.hip.x)), drifts: Math.abs(after[after.length - 1].hip.x - rel.hip.x) }, x);
  };

  /* Fielding. The moment of a catch or a pick-up is when the hands are nearest the ball. */
  const reach = (e, a) => {
    const b = d.ball.position.clone(), h = hands(a), far = Math.max(...h.map((v) => v.distanceTo(b))), near = (h[0].distanceTo(b) + h[1].distanceTo(b)) / 2; if (near > 2 || e.speed === undefined) e.speed = speed; /* Before the last stretch, where the drawn ball is closed on to the hands and looks quicker than it is. */ if (e.best && (e.best.near < 0.12 || near > e.best.near - 0.004)) return; // The first touch, not once it is safely held.
    const g = a.group.position, still = e.pos ? Math.hypot(g.x - e.pos.x, g.z - e.pos.z) * 60 : 9;
    const head = J(a, 'Head'); head.y += 0.08; const l = local(a, J(a, 'L Toe0')), r = local(a, J(a, 'R Toe0')); e.best = { near, still, t: a.actTime, m: { farHand: far, gaze: gaze(a, b), hip: J(a, 'Pelvis').y / a.scale, leftAhead: l.z - r.z, knee: Math.min(J(a, 'L Calf').y, J(a, 'R Calf').y), aboveEyes: b.y - head.y, headLine: Math.abs(head.x - b.x) } };
  };
  const reached = (e, a) => {
    const q = e.best; if (!q || q.near > 0.45) return; const k = (...n) => Object.fromEntries(n.map((i) => [i, q.m[i]])), out = (mo, m) => put(mo, a, e.name, q.t, m, { speed: +e.speed.toFixed(1) });
    if (e.name === 'PICKUP' || e.name === 'BARRIER') { out('pickup', k('farHand', 'leftAhead', 'hip', 'gaze')); if (e.speed > 12 && q.still < 2.5) out('hardPickup', k('knee')); } else if (e.name === 'CATCH') { out('catch', k('farHand', 'gaze')); if (q.m.aboveEyes > -0.3) out('highCatch', k('aboveEyes')); } else out('take', k('farHand', 'headLine', 'gaze'));
  };
  const toss = (e, a) => {
    const t = a.actTime, p = a.group.position, ends = [10.06, -10.06].map((z) => new V(0, 0.7, z)), look = new V(0, 0, 1).applyQuaternion(a.group.quaternion), aim = ends.sort((x, y) => look.angleTo(x.clone().sub(p).setY(0)) - look.angleTo(y.clone().sub(p).setY(0)))[0], far = Math.hypot(aim.x - p.x, aim.z - p.z), to = aim.clone().sub(p).setY(0);
    if (!e.a && t >= 0.13) { e.a = 1; const s = J(a, 'L UpperArm'), h = J(a, 'L Hand'), rs = J(a, 'R UpperArm'); if (e.name === 'THROW') put('wind', a, e.name, t, { armLevel: h.y - s.y, armOff: h.clone().sub(s).setY(0).angleTo(to) * D, elbow: elbow(a, 'R'), elbowUp: J(a, 'R Forearm').y - rs.y }, { far: +far.toFixed(1) }); }
    if (!e.b && t >= 0.25) { e.b = 1; const s = J(a, 'R UpperArm'), h = J(a, 'R Hand'), v = h.clone().sub(s); if (e.name === 'THROW') put('letgo', a, e.name, t, { armTilt: v.angleTo(new V(0, 1, 0)) * D, weight: weight(a, 'L', 'R') }, { far: +far.toFixed(1) }); if (far < 12) put('nearThrow', a, e.name, t, { handUp: v.y }, { far: +far.toFixed(1) }); }
  };

  const frame = () => {
    chase.frame(1 / 60); const r = d.runup, live = !chase.inReplay && !d.silent && !d.judged;
    speed = d.ball.position.distanceTo(was) * 60; was.copy(d.ball.position);
    if (r && !wasRun) { if (B) bowlDone(); ball++; const m = chase.match; say = `${Math.floor(m.balls / 6)}.${(m.balls % 6) + 1}`; B = { a: r.bowler, f: [], head: null, stood: false, toe: 9 }; }
    if (r && B && !B.stood) { const st = d.batter(d.s.striker), on = 'act' in st.playing && nameOf(st.playing.act) === 'GUARD'; if (on) B.toe = Math.min(B.toe, st.batPoint(0.86, new V()).y); if (r.t > -0.75) { B.stood = true; if (on) stance(st); } }
    if (B && r) bowlFrame(B.a, r.t); else if (B && live && d.running && d.t < 0.6) bowlFrame(B.a, d.t);
    if (wasRun && !r) { B.head = J(d.batter(d.s.striker), 'Head'); const bat = J(d.batter(d.s.striker), 'Spine2'); for (const s of d.s.field.spots) { const a = d.fielders[s.playerId], k = s.slot === 'keeper'; if (s.slot === 'bowler' || (s.deep && !k)) continue; const p = a.group.position, look = new V(0, 0, 1).applyQuaternion(a.group.quaternion), to = bat.clone().sub(p).setY(0); put(k ? 'keeperReady' : 'ready', a, k ? 'KEEPER_READY' : 'READY', a.actTime, k ? { ...crouch(a), offside: p.x } : { ...crouch(a), turned: look.angleTo(to) * D, gaze: gaze(a, bat) }); } }
    wasRun = !!r; if (!live) return;
    for (const a of [...Object.values(d.batters), ...Object.values(d.fielders)]) {
      const s = a.playing, act = 'act' in s ? s.act : null; let e = seen.get(a); if (e && (e.act !== act || a.actTime < e.last - 0.05)) { if (['PICKUP', 'BARRIER', 'CATCH', 'KEEPER_TAKE'].includes(e.name)) reached(e, a); e = null; seen.delete(a); } if (!act || !a.group.visible) continue; if (!e) seen.set(a, (e = { act, name: nameOf(act) })); e.last = a.actTime;
      if (a.role === 'batter') { if (P.SHOT_ANIMS[e.name] && d.running) stroke(e, a); } else if (['PICKUP', 'BARRIER', 'CATCH', 'KEEPER_TAKE'].includes(e.name)) { reach(e, a); e.pos = a.group.position.clone(); } else if (e.name === 'THROW' || e.name === 'THROW_UNDER') toss(e, a);
      if (stopAt && ball === stopAt.ball && a.player.name.includes(stopAt.who) && (e.name === stopAt.name) && a.actTime >= stopAt.at - 0.004) { window.found = a; return true; }
    }
  };
  const end = performance.now() + 75000; while (!chase.match.result && performance.now() < end) { for (let i = 0; i < 60; i++) { if (frame()) return { rows, found: true }; for (let k = 0; k < 4; k++) await 0; } await new Promise((q) => setTimeout(q, 0)); }
  return { rows, balls: ball, done: !!chase.match.result };
}

const open = async (b, seed, diff = 'medium', shots = '') => {
  const p = await b.newPage({ viewport: { width: 1200, height: 600 } }); p.on('pageerror', (e) => console.log(`page error, seed ${seed}: ${e.message}`));
  // The game draws lots for small differences such as how a fielder stands. The same lots every time, so a moment can be found again.
  await p.addInitScript(() => { let s = 12345; Math.random = () => ((s = (s * 48271) % 2147483647) / 2147483647); window.requestAnimationFrame = () => 0; });
  await p.goto(`http://localhost:5173/?auto=1&norender&quality=low&seed=${seed}&difficulty=${diff}${shots ? '&shots=' + shots : ''}`); await p.waitForFunction(() => window.chase && window.director && chase.match, null, { timeout: 60000, polling: 100 }); return p;
};
const median = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];

(async () => {
  const b = await chromium.launch();
  if (look) {
    const [, seed, ball, who, name, at, diff, shots] = args, p = await open(b, seed, diff, shots), r = await p.evaluate(watcher, { stopAt: { ball: +ball, who, name, at: +at } }); if (!r.found) { console.log('That moment did not come up. Use the same seed, difficulty and shots as the report.'); await b.close(); return process.exit(1); }
    await p.evaluate(async () => { const a = window.found, st = stage, g = a.group, T = st.camera.constructor, V = g.position.constructor, hip = a.jointWorld('Pelvis', new V()), R = st.renderer; document.body.append(R.domElement); R.domElement.style.cssText = 'position:fixed;inset:0;z-index:99999;width:1200px;height:600px;display:block'; R.setSize(1200, 600, false); R.setScissorTest(true); director.guide.visible = false;
      [[-90, 0], [0, 1], [90, 2]].forEach(([deg, i]) => { const c = new T(30, 400 / 600, 0.1, 400), y = g.rotation.y + (deg * Math.PI) / 180; c.position.set(hip.x + Math.sin(y) * 4.6, 1.3, hip.z + Math.cos(y) * 4.6); c.lookAt(hip.x, 0.95, hip.z); c.updateMatrixWorld(); R.setRenderTarget(null); R.setViewport(i * 400, 0, 400, 600); R.setScissor(i * 400, 0, 400, 600); R.render(st.scene, c); }); });
    const f = path.join(OUT, `coach-${seed}-${ball}-${name}.png`); await p.screenshot({ path: f }); console.log(f + '  (from the player\'s right, front and left)'); return b.close();
  }
  const seeds = (args[0] ?? '1,2,3,4').split(',').map(Number), rows = [], t0 = Date.now(); let balls = 0;
  const one = async () => { while (seeds.length) { const seed = seeds.shift(), p = await open(b, seed, args[1], args[2]), r = await p.evaluate(watcher, {}); balls += r.balls; if (!r.done) console.log(`seed ${seed}: stopped after ${r.balls} balls, out of time`); rows.push(...r.rows.map((x) => ({ seed, ...x }))); await p.close(); } };
  await Promise.all([0, 1, 2, 3].map(one)); await b.close();
  const list = RULES.map(([area, moment, should, page, key, lo, hi, unit]) => {
    const on = rows.filter((r) => r.moment === (area === 'Keeping' && moment === 'ready' ? 'keeperReady' : moment) && Number.isFinite(r.m[key])), off = (r) => Math.max(lo - r.m[key], r.m[key] - hi), bad = on.filter((r) => off(r) > 0).sort((x, y) => off(y) - off(x)), by = {};
    for (const r of on) { const k = area === 'Batting' && moment !== 'stance' ? r.name + (r.lofted ? ' lofted' : r.punch ? ' punched' : '') : area === 'Bowling' ? r.who : 'all', q = (by[k] ??= { n: 0, bad: 0, v: [] }); q.n++; q.v.push(r.m[key]); if (off(r) > 0) q.bad++; } for (const k in by) { by[k].median = median(by[k].v); delete by[k].v; }
    return { area, moment, should, page, limits: `${lo} to ${hi} ${unit}`, seen: on.length, wrong: bad.length, median: on.length ? median(on.map((r) => r.m[key])) : null, by, examples: bad.filter((r, i) => bad.findIndex((q) => q.who === r.who) === i).slice(0, 3).map((r) => ({ value: r.m[key], seed: r.seed, ball: r.ball, over: r.over, who: r.who, name: r.name, at: r.at, length: r.length, speed: r.speed, far: r.far, contact: r.contact })) };
  });
  for (const area of ['Batting', 'Bowling', 'Fielding', 'Keeping']) { console.log(`\n${area}`); for (const x of list.filter((r) => r.area === area).sort((p, q) => q.wrong / (q.seen || 1) - p.wrong / (p.seen || 1))) { const e = x.examples[0]; console.log(`${x.seen ? String(Math.round((100 * x.wrong) / x.seen)).padStart(4) + '%' : '   - '} ${`${x.wrong}/${x.seen}`.padStart(9)}  ${(x.moment + ': ' + x.should).padEnd(66)} usual ${String(x.median).padStart(7)}  want ${x.limits.padEnd(26)} ${x.page}${e ? `  | look ${e.seed} ${e.ball} ${e.who.split(' ').pop()} ${e.name} ${e.at}` : ''}`); } }
  const strides = {}; for (const r of rows) if (r.m.stride) (strides[`${r.who} (${r.name})`] ??= []).push(r.m.stride); console.log('\nDelivery stride, metres. Finger spin should be short, wrist spin long (V30):', Object.fromEntries(Object.entries(strides).map(([k, v]) => [k, median(v)])));
  fs.writeFileSync(path.join(OUT, 'coach-report.json'), JSON.stringify({ balls, list, rows })); console.log(`\n${balls} balls, ${rows.length} moments, ${Math.round((Date.now() - t0) / 1000)} s. Details in ${path.join(OUT, 'coach-report.json')}`);
})();
