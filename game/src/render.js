// All drawing: the pitch, the players, the ball, the scoreboard, the banners and the
// screens. Pure canvas 2D, no images, no network. The renderer only reads world state.

import {
  BALL, FIELD, GOAL, GOAL_Y0, GOAL_Y1, MATCH_SECONDS, PITCH, PALETTE, FONT,
  TEAM_AWAY, TEAM_HOME,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hash(i) {
  let t = (i * 2654435761) >>> 0;
  t ^= t >>> 13;
  t = Math.imul(t, 0x5bd1e995);
  t ^= t >>> 15;
  return (t >>> 0) / 4294967296;
}

const CROWD_COLOURS = ['#f2c94c', '#e07b39', '#7db4f2', '#f28b7d', '#eef1f5', '#9fd6a8'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || W;
    const ch = canvas.clientHeight || H;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCrowd() {
    // Stands: a dark band around the pitch with dots of supporters.
    ctx.fillStyle = '#123324';
    ctx.fillRect(0, 72, W, 12);
    ctx.fillRect(0, 696, W, 12);
    ctx.fillRect(8, 84, 44, 612);
    ctx.fillRect(1228, 84, 44, 612);
    for (let i = 0; i < 260; i += 1) {
      const side = i % 4;
      let x;
      let y;
      if (side === 0) {
        x = 16 + hash(i) * 1248;
        y = 75 + hash(i + 500) * 6;
      } else if (side === 1) {
        x = 16 + hash(i) * 1248;
        y = 699 + hash(i + 500) * 6;
      } else if (side === 2) {
        x = 12 + hash(i + 500) * 36;
        y = 92 + hash(i) * 596;
      } else {
        x = 1232 + hash(i + 500) * 36;
        y = 92 + hash(i) * 596;
      }
      ctx.fillStyle = CROWD_COLOURS[i % CROWD_COLOURS.length];
      ctx.fillRect(x, y, 4, 4);
    }
  }

  function drawPitch() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, W, H);
    drawCrowd();
    // Mowing stripes.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      const x = PITCH.x0 + (i * (PITCH.x1 - PITCH.x0)) / 12;
      ctx.fillRect(x, PITCH.y0, (PITCH.x1 - PITCH.x0) / 12 + 1, PITCH.y1 - PITCH.y0);
    }
    // Lines.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x0, PITCH.y0, PITCH.x1 - PITCH.x0, PITCH.y1 - PITCH.y0);
    ctx.beginPath();
    ctx.moveTo(640, PITCH.y0);
    ctx.lineTo(640, PITCH.y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(640, 392, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(640, 392, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes.
    ctx.strokeRect(PITCH.x0, 232, 130, 320);
    ctx.strokeRect(PITCH.x1 - 130, 232, 130, 320);
    ctx.strokeRect(PITCH.x0, 302, 52, 180);
    ctx.strokeRect(PITCH.x1 - 52, 302, 52, 180);
    // Penalty spots.
    ctx.beginPath();
    ctx.arc(PITCH.x0 + 92, 392, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(PITCH.x1 - 92, 392, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x0, PITCH.y0, 0],
      [PITCH.x1, PITCH.y0, Math.PI / 2],
      [PITCH.x1, PITCH.y1, Math.PI],
      [PITCH.x0, PITCH.y1, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
    // Goals with nets.
    for (const left of [true, false]) {
      const gx = left ? PITCH.x0 - GOAL.depth : PITCH.x1;
      ctx.fillStyle = '#dfe9df';
      ctx.fillRect(gx, GOAL_Y0, GOAL.depth, GOAL_Y1 - GOAL_Y0);
      ctx.strokeStyle = '#8b93a3';
      ctx.lineWidth = 1;
      for (let y = GOAL_Y0 + 12; y < GOAL_Y1; y += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + GOAL.depth, y);
        ctx.stroke();
      }
      for (let x = gx + 8; x < gx + GOAL.depth; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, GOAL_Y0);
        ctx.lineTo(x, GOAL_Y1);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.line;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(left ? PITCH.x0 : PITCH.x1, GOAL_Y0);
      ctx.lineTo(left ? PITCH.x0 : PITCH.x1, GOAL_Y1);
      ctx.stroke();
    }
  }

  function drawPlayers(state, controlled, charge) {
    for (const p of state.players) {
      const team = p.team === 0 ? TEAM_HOME : TEAM_AWAY;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 5, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Ring for the controlled player.
      if (controlled === p) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Shirt.
      ctx.fillStyle = team.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.faceX * 12, p.y + p.faceY * 12);
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 0.5);
      // Keeper gloves: a gold band.
      if (p.role === 'GK') {
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 17, -0.6, 0.6);
        ctx.stroke();
      }
      // Shot charge bar above the carrier.
      if (state.ball.owner === p && charge > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(p.x - 22, p.y - 32, 44, 7);
        ctx.fillStyle = charge > 0.66 ? '#e0402f' : PALETTE.gold;
        ctx.fillRect(p.x - 21, p.y - 31, 42 * charge, 5);
      }
    }
  }

  function drawBall(state) {
    const b = state.ball;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x + 3, b.y + 5, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function minuteOf(state) {
    return Math.floor((state.elapsed / MATCH_SECONDS) * 90);
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, W, 64);
    ctx.strokeStyle = PALETTE.hudLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(W, 64);
    ctx.stroke();
    // Team chips.
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAM_HOME.light;
    ctx.fillText(TEAM_HOME.name, 480, 32);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAM_AWAY.light;
    ctx.fillText(TEAM_AWAY.name, 800, 32);
    // Score.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 34px ' + FONT;
    ctx.fillText(`${state.score[0]}  -  ${state.score[1]}`, 640, 32);
    // Clock.
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'right';
    ctx.fillText(`${minuteOf(state)}'`, 1252, 26);
    ctx.font = '14px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('DERBY NUSANTARA', 1252, 50);
    // Match progress bar.
    ctx.fillStyle = '#1e4630';
    ctx.fillRect(28, 52, 200, 5);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(28, 52, 200 * (state.elapsed / MATCH_SECONDS), 5);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px ' + FONT;
    ctx.fillText('GARUDA BIRU  vs  MACAN MERAH  ·  5v5', 28, 26);
    ctx.fillText('WASD move  ·  SPACE shoot  ·  X / click pass  ·  P pause', 28, 44);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10, 26, 17, 0.88)';
    roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6, 18, 11, 0.55)';
    ctx.fillRect(0, 0, W, H);
    panel(340, 150, 600, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 54px ' + FONT;
    ctx.fillText('DERBY NUSANTARA', 640, 225);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('5v5 street soccer', 640, 268);
    ctx.font = '19px ' + FONT;
    ctx.fillStyle = TEAM_HOME.light;
    ctx.fillText('GARUDA BIRU', 520, 312);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('vs', 640, 312);
    ctx.fillStyle = TEAM_AWAY.light;
    ctx.fillText('MACAN MERAH', 760, 312);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '17px ' + FONT;
    ctx.fillText('Move with WASD or arrow keys. Hold SPACE to charge a shot,', 640, 360);
    ctx.fillText('release to shoot. X or click the pitch to pass. First whistle', 640, 386);
    ctx.fillText('starts a 90-minute match (2 real minutes). Most goals wins.', 640, 412);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 21px ' + FONT;
    ctx.fillText('Press ENTER or click to kick off', 640, 462);
    if (best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '16px ' + FONT;
      ctx.fillText(best, 640, 512);
    }
  }

  function drawBanner(state) {
    const b = state.banner;
    if (!b) return;
    const team = b.team === 0 ? TEAM_HOME : TEAM_AWAY;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6, 18, 11, 0.45)';
    ctx.fillRect(0, 250, W, 150);
    ctx.fillStyle = PALETTE.banner;
    ctx.font = 'bold 84px ' + FONT;
    ctx.fillText(b.text, 640, 320);
    ctx.fillStyle = team.light;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText(b.sub, 640, 362);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 18, 11, 0.6)';
    ctx.fillRect(0, 0, W, H);
    panel(440, 280, 400, 160);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 40px ' + FONT;
    ctx.fillText('PAUSED', 640, 340);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('Press P or ENTER to resume', 640, 386);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6, 18, 11, 0.62)';
    ctx.fillRect(0, 0, W, H);
    panel(330, 150, 620, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 44px ' + FONT;
    ctx.fillText('FULL TIME', 640, 218);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 46px ' + FONT;
    ctx.fillText(`${TEAM_HOME.name}  ${state.score[0]} - ${state.score[1]}  ${TEAM_AWAY.name}`, 640, 292);
    const result = state.score[0] > state.score[1]
      ? 'Garuda Biru win the derby!'
      : state.score[0] < state.score[1]
        ? 'Macan Merah win the derby!'
        : 'A derby draw — honours even.';
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillStyle = state.score[0] >= state.score[1] ? TEAM_HOME.light : TEAM_AWAY.light;
    ctx.fillText(result, 640, 344);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText(`Shots on goal — Garuda ${state.stats.shots[0]} · Macan ${state.stats.shots[1]}`, 640, 396);
    const possTotal = Math.max(1, state.stats.possession[0] + state.stats.possession[1]);
    const possHome = Math.round((state.stats.possession[0] / possTotal) * 100);
    ctx.fillText(`Possession — Garuda ${possHome}% · Macan ${100 - possHome}%`, 640, 426);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('Press ENTER to play again', 640, 492);
    if (best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '16px ' + FONT;
      ctx.fillText(best, 640, 528);
    }
  }

  return {
    draw(state, screen, best, controlled, charge) {
      fit();
      drawPitch();
      drawPlayers(state, screen === SCREEN_PLAY ? controlled : null, charge);
      drawBall(state);
      drawHud(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
      else if (state.banner) drawBanner(state);
    },
  };
}
