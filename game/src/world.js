// The match simulation: players, ball, goals, clock and stats. All rules live here; the
// renderer only paints state. The world advances in fixed 1/60 s steps and is fully
// deterministic for a given seed, which is what makes the screenshot scenes repeatable.

import {
  BALL, FIELD, FORMATION, GOAL, GOAL_Y0, GOAL_Y1, MATCH_SECONDS, PITCH, PLAYER, STEP,
  TEAM_AWAY, TEAM_HOME,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_SHOT = 8;
export const EVENT_PASS = 16;

const HOME = 0;
const AWAY = 1;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function makePlayer(team, index, role, x, y) {
  return {
    team, index, role, num: index + 1,
    x, y, vx: 0, vy: 0,
    anchorX: x, anchorY: y,
    faceX: team === HOME ? 1 : -1, faceY: 0,
  };
}

export function createWorld(random) {
  const state = {
    score: [0, 0],
    elapsed: 0,
    phase: 'play', // 'play' | 'celebrate' | 'over'
    celebrateT: 0,
    banner: null,
    ball: { x: 640, y: 392, vx: 0, vy: 0, owner: null },
    players: [],
    kickoffTeam: HOME,
    stats: { shots: [0, 0], possession: [0, 0] },
    charge: 0,
  };

  function formationPositions(team) {
    return FORMATION.map(([role, x, y]) => {
      if (team === HOME) return [role, x, y];
      return [role, FIELD.width - x, y];
    });
  }

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (const team of [HOME, AWAY]) {
      for (let i = 0; i < formationPositions(team).length; i += 1) {
        const [role, x, y] = formationPositions(team)[i];
        state.players.push(makePlayer(team, i, role, x, y));
      }
    }
    const fw = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    state.ball.x = 640;
    state.ball.y = 392;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = fw;
    state.kickoffTeam = kickoffTeam;
  }

  function reset() {
    state.score = [0, 0];
    state.elapsed = 0;
    state.phase = 'play';
    state.celebrateT = 0;
    state.banner = null;
    state.stats = { shots: [0, 0], possession: [0, 0] };
    state.charge = 0;
    resetPositions(HOME);
  }

  function teamOf(player) {
    return player.team;
  }

  function goalX(team) {
    // The goal the team ATTACKS.
    return team === HOME ? PITCH.x1 : PITCH.x0;
  }

  function ownGoalX(team) {
    return team === HOME ? PITCH.x0 : PITCH.x1;
  }

  function nearestPlayer(team, x, y, excludeKeeper) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team) continue;
      if (excludeKeeper && p.role === 'GK') continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const wantX = d > 1 ? (dx / d) * speed : 0;
    const wantY = d > 1 ? (dy / d) * speed : 0;
    const k = Math.min(1, 10 * dt);
    p.vx += (wantX - p.vx) * k;
    p.vy += (wantY - p.vy) * k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (d > 1) {
      p.faceX = dx / d;
      p.faceY = dy / d;
    }
    p.x = clamp(p.x, PITCH.x0 - 20, PITCH.x1 + 20);
    p.y = clamp(p.y, PITCH.y0 - 8, PITCH.y1 + 8);
  }

  function movePlayerDir(p, mx, my, speed, dt) {
    const len = Math.sqrt(mx * mx + my * my) || 1;
    const wantX = (mx / len) * speed;
    const wantY = (my / len) * speed;
    const k = Math.min(1, 12 * dt);
    p.vx += (wantX - p.vx) * k;
    p.vy += (wantY - p.vy) * k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (mx !== 0 || my !== 0) {
      p.faceX = mx / len;
      p.faceY = my / len;
    }
    p.x = clamp(p.x, PITCH.x0 - 20, PITCH.x1 + 20);
    p.y = clamp(p.y, PITCH.y0 - 8, PITCH.y1 + 8);
  }

  function kickBall(from, tx, ty, speed) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    state.ball.vx = (dx / d) * speed;
    state.ball.vy = (dy / d) * speed;
    state.ball.owner = null;
    state.ball.x = from.x + (dx / d) * (PLAYER.radius + BALL.radius + 2);
    state.ball.y = from.y + (dy / d) * (PLAYER.radius + BALL.radius + 2);
  }

  function shoot(p, power, aimY) {
    const gx = goalX(p.team);
    const gy = clamp(aimY, GOAL_Y0 + 12, GOAL_Y1 - 12);
    state.stats.shots[p.team] += 1;
    kickBall(p, gx, gy, BALL.shootSpeed * (0.55 + 0.45 * power));
    return EVENT_SHOT | EVENT_KICK;
  }

  function passBall(p, target) {
    let mate = null;
    if (target) {
      let bestD = Infinity;
      for (const q of state.players) {
        if (q.team !== p.team || q === p) continue;
        const d = dist(q.x, q.y, target.x, target.y);
        if (d < bestD) {
          bestD = d;
          mate = q;
        }
      }
    } else {
      // Best team-mate ahead of the carrier, most open.
      let bestScore = -Infinity;
      for (const q of state.players) {
        if (q.team !== p.team || q === p) continue;
        const forward = (q.x - p.x) * (p.team === HOME ? 1 : -1);
        let pressure = 0;
        for (const o of state.players) {
          if (o.team !== p.team && dist(o.x, o.y, q.x, q.y) < 90) pressure += 1;
        }
        const score = forward - pressure * 120 - dist(p.x, p.y, q.x, q.y) * 0.15;
        if (score > bestScore) {
          bestScore = score;
          mate = q;
        }
      }
    }
    if (!mate) return 0;
    const leadX = mate.x + mate.vx * 0.25;
    const leadY = mate.y + mate.vy * 0.25;
    kickBall(p, leadX, leadY, BALL.passSpeed);
    return EVENT_PASS | EVENT_KICK;
  }

  /** AI steering for one player; returns {tx, ty, speed} or a directed move. */
  function aiTarget(p) {
    const ball = state.ball;
    const owner = ball.owner;
    const myGoal = ownGoalX(p.team);
    const oppGoal = goalX(p.team);
    const dir = p.team === HOME ? 1 : -1;

    if (p.role === 'GK') {
      const gx = myGoal + (p.team === HOME ? 26 : -26);
      const gy = clamp(ball.y, GOAL_Y0 + 8, GOAL_Y1 - 8);
      const ballComing = (p.team === HOME ? ball.vx < -120 : ball.vx > 120)
        && dist(ball.x, ball.y, myGoal, ball.y) < 260;
      if (ballComing || dist(ball.x, ball.y, p.x, p.y) < 120) {
        return { tx: ball.x, ty: ball.y, speed: PLAYER.keeperSpeed + 60 };
      }
      return { tx: gx, ty: gy, speed: PLAYER.keeperSpeed };
    }

    if (owner && owner.team === p.team) {
      if (owner === p) {
        // Ball carrier: dribble at the goal, shoot in range, pass when pressed.
        return { tx: oppGoal, ty: 392 + (p.index % 2 === 0 ? -24 : 24), speed: PLAYER.carrySpeed };
      }
      // Support: push up, spread wide.
      const push = 140 + p.index * 30;
      return { tx: p.anchorX + dir * push, ty: p.anchorY, speed: PLAYER.speed * 0.85 };
    }
    if (owner) {
      // Defending: nearest presses, the rest fall back goal-side.
      const nearest = nearestPlayer(p.team, ball.x, ball.y, true);
      if (nearest === p) return { tx: ball.x, ty: ball.y, speed: PLAYER.speed };
      return { tx: p.anchorX - dir * 70, ty: p.anchorY, speed: PLAYER.speed * 0.8 };
    }
    // Loose ball: nearest chases, the rest hold shape.
    const nearest = nearestPlayer(p.team, ball.x, ball.y, true);
    if (nearest === p) return { tx: ball.x, ty: ball.y, speed: PLAYER.speed };
    return { tx: p.anchorX, ty: p.anchorY, speed: PLAYER.speed * 0.8 };
  }

  function aiAct(p) {
    const ball = state.ball;
    if (ball.owner !== p) return 0;
    const oppGoal = goalX(p.team);
    const dGoal = dist(p.x, p.y, oppGoal, 392);
    let pressed = false;
    for (const o of state.players) {
      if (o.team !== p.team && dist(o.x, o.y, p.x, p.y) < 36) pressed = true;
    }
    if (pressed && random() < 0.5) return passBall(p, null);
    if (dGoal < 360 && random() < 0.06) {
      const aimY = 392 + (random() - 0.5) * 90;
      return shoot(p, 0.65 + random() * 0.35, aimY);
    }
    return 0;
  }

  function controlledPlayer() {
    const owner = state.ball.owner;
    if (owner && owner.team === HOME) return owner;
    return nearestPlayer(HOME, state.ball.x, state.ball.y, true);
  }

  function step(dt, control, autopilot) {
    let events = 0;
    if (state.phase === 'over') return 0;

    if (state.phase === 'celebrate') {
      state.celebrateT -= dt;
      // The ball keeps rolling; everyone else watches.
      const b = state.ball;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const fr = Math.max(0, 1 - BALL.friction * dt);
      b.vx *= fr;
      b.vy *= fr;
      if (state.celebrateT <= 0) {
        state.banner = null;
        state.phase = 'play';
        resetPositions(state.kickoffTeam);
      }
      return 0;
    }

    state.elapsed += dt;
    if (state.elapsed >= MATCH_SECONDS) {
      state.elapsed = MATCH_SECONDS;
      state.phase = 'over';
      state.ball.owner = null;
      return EVENT_OVER;
    }

    const ball = state.ball;
    if (ball.owner) state.stats.possession[ball.owner.team] += dt;

    const ctrl = autopilot ? null : controlledPlayer();

    // --- players ---
    for (const p of state.players) {
      const speed = ball.owner === p ? PLAYER.carrySpeed : p.role === 'GK' ? PLAYER.keeperSpeed : PLAYER.speed;
      if (!autopilot && ctrl === p) {
        const m = control.move;
        if (m.x !== 0 || m.y !== 0) movePlayerDir(p, m.x, m.y, speed, dt);
        else {
          p.vx *= Math.max(0, 1 - 8 * dt);
          p.vy *= Math.max(0, 1 - 8 * dt);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
      } else {
        const t = aiTarget(p);
        movePlayer(p, t.tx, t.ty, t.speed, dt);
      }
    }

    // --- human / AI actions with the ball ---
    if (ball.owner) {
      const o = ball.owner;
      if (!autopilot && o.team === HOME && o === ctrl) {
        if (control.shootReleased) {
          const aimY = 392 + (control.move.y || 0) * 46;
          events |= shoot(o, 0.4 + 0.6 * (control.charge || 0), aimY);
        } else if (control.passPressed) {
          events |= passBall(o, control.passTarget || null);
        }
        state.charge = control.shootHeld ? (control.charge || 0) : 0;
      } else if (o.team === AWAY || autopilot) {
        events |= aiAct(o);
      }
      // Tackles: an opponent sprinting into the carrier can win it.
      if (ball.owner) {
        for (const q of state.players) {
          if (q.team === ball.owner.team) continue;
          if (dist(q.x, q.y, ball.owner.x, ball.owner.y) < PLAYER.radius + 6) {
            const closing = (q.vx * (ball.owner.x - q.x) + q.vy * (ball.owner.y - q.y)) > 0;
            if (closing && random() < 1.15 * dt) {
              const a = Math.atan2(ball.owner.y - q.y, ball.owner.x - q.x) + (random() - 0.5);
              ball.vx = Math.cos(a) * 200;
              ball.vy = Math.sin(a) * 200;
              ball.owner = null;
              break;
            }
          }
        }
      }
      // The ball rides with its owner.
      if (ball.owner) {
        const o2 = ball.owner;
        ball.x = o2.x + o2.faceX * BALL.dribbleGap;
        ball.y = o2.y + o2.faceY * BALL.dribbleGap;
        ball.vx = 0;
        ball.vy = 0;
      }
    }

    // --- loose ball physics ---
    if (!ball.owner) {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const fr = Math.max(0, 1 - BALL.friction * dt);
      ball.vx *= fr;
      ball.vy *= fr;
      const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      if (speed > BALL.maxSpeed) {
        ball.vx = (ball.vx / speed) * BALL.maxSpeed;
        ball.vy = (ball.vy / speed) * BALL.maxSpeed;
      }
      // Top / bottom walls bounce.
      if (ball.y - BALL.radius < PITCH.y0) {
        ball.y = PITCH.y0 + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.6;
      } else if (ball.y + BALL.radius > PITCH.y1) {
        ball.y = PITCH.y1 - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.6;
      }
      // Goal lines: a goal inside the mouth, a bounce outside it.
      if (ball.x - BALL.radius <= PITCH.x0) {
        if (ball.y > GOAL_Y0 && ball.y < GOAL_Y1) {
          return registerGoal(AWAY);
        }
        ball.x = PITCH.x0 + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
      } else if (ball.x + BALL.radius >= PITCH.x1) {
        if (ball.y > GOAL_Y0 && ball.y < GOAL_Y1) {
          return registerGoal(HOME);
        }
        ball.x = PITCH.x1 - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }
      // Pick-up: a player reaching a slow-enough loose ball takes it.
      if (speed < 520) {
        for (const p of state.players) {
          if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 2) {
            ball.owner = p;
            ball.vx = 0;
            ball.vy = 0;
            break;
          }
        }
      }
    }

    return events;
  }

  function registerGoal(team) {
    state.score[team] += 1;
    state.kickoffTeam = team === HOME ? AWAY : HOME;
    state.phase = 'celebrate';
    state.celebrateT = 2.6;
    state.banner = {
      text: 'GOOOL!',
      sub: team === HOME ? 'Garuda Biru scores!' : 'Macan Merah scores!',
      team,
    };
    state.ball.vx = 0;
    state.ball.vy = 0;
    return EVENT_GOAL;
  }

  reset();

  return {
    state,
    reset,
    step,
    controlledPlayer,
    goalTeamName(team) {
      return team === HOME ? TEAM_HOME.full : TEAM_AWAY.full;
    },
  };
}
