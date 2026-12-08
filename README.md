# Derby Nusantara

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/taufik52/derby-nusantara/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/taufik52/derby-nusantara/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Derby Nusantara is an original 5v5 street-soccer game — an entry for the make.fun bounty
`best-soccer-game-20261207-1600`.

Garuda Biru take on Macan Merah under the floodlights: a full 90-minute match (two real
minutes) on a striped pitch with two goals, a live scoreboard and clock, keepers who dive,
tackles, charged shots, through passes and a crowd that roars on every goal. Most goals
wins; a draw shares the honours.

## Play

- **WASD / arrow keys** — move the ringed player (auto-switches to the one nearest the ball).
- **Hold SPACE, release to shoot** — longer hold, harder shot; steer the aim with up/down.
- **X or click the pitch** — pass to a team-mate (nearest the click).
- **P / Esc** — pause. **Enter** — kick off, play again.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests: plain static files under `game/`, all sound synthesised
with WebAudio. Screenshots are real renders of the game (`shots.json` lists the scenes).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
