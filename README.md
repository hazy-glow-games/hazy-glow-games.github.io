# Hazy Glow Games

A full-screen pixel arcade built with kaji, TypeScript and Vite. The claw
machine contains 25 clear capsules with four playable cartridges and 16
different stickers. The pile refills after the last prize.

## Play

- Drag the joystick, hold an arrow or tap the glass to aim. Press **Drop**
  over the center of an exposed capsule. The claw can slip or miss.
- Take a cartridge from **Prize Out**. Tap the other machine to pan, then
  tap its slot. You can also drag the cartridge to the edge of the screen,
  wait for the pan and drop it into the slot. The CRT reveals the game
  after insertion. Press **Play** to open it and **Cabinet** to return.
- Tap a sticker in the tray, choose a machine, turn it and tap to stick.
  Open the case to move or peel a sticker, pick up a previously won game
  or save its playable PNG.

| Keys | Action |
| --- | --- |
| Arrows or A and D | Aim |
| Space or Enter | Drop or play |
| C | Pan between machines |
| I | Take a prize, insert or eject a cartridge |
| P | Open the prize case |
| M | Toggle machine sounds |
| Arrows, R, Space, Esc | Position, rotate, stick or cancel in the sticker editor |

The collection, sticker positions, sound preference and individual game
saves use browser local storage. Use the same origin, including the port,
to keep them between visits. Blocked storage still permits session play.
A fresh visit always starts at the claw with an empty cabinet.

## Development

Use Node 22.18+ and the Yarn 4 version pinned in `package.json`. Set
`GH_PACKAGES_AUTH_TOKEN` in your shell to a GitHub Packages token with
`read:packages` access to `@hazy-glow-games/kaji`.

```sh
corepack enable
yarn install --immutable
yarn dev
```

```sh
yarn typecheck
yarn test
yarn build
yarn preview
```

`src/crane.ts` runs the kaji physics and spatial plugins at 90 Hz. The
gripper has a stop sensor and two rubber pads. They must both touch the
same capsule to engage a breakable spring. A prize counts when it falls
through the chute. The tests run the scene with kaji's null renderer,
including a full clear and refill.

`src/display.ts` draws the room and machines. The camera and the semantic
HTML controls share `src/layout.ts`. Portrait screens reveal extra rows
of artwork. Sticker positions are stored relative to each machine's panels.

## Cartridges

The four executable PNGs in [public/cartridges](public/cartridges) are the
game builds used by the site. Normal builds use them directly. The case
downloads the same bytes that the cabinet plays. Only pressing **Play**
loads a game. Each game runs in a disposable, sandboxed frame with its own
save namespace. The dev and build commands bundle `src/boot.ts` as a classic
script for that frame. Restart the dev server after editing the boot script.

To update a cartridge set, put copies of the production web builds under
a common directory, each with its own `index.html` and assets. The names
below match [the prize catalog](src/prizes.ts). These are the original
build entries used for the first set.

| Game | Directory | Entry |
| --- | --- | --- |
| Thorge (Sword Forge 1.0.6) | `thorge` | `index-D0meJjN5.js` |
| Mech Survivor | `mech-survivor` | `index-CCKzz9-K.js` |
| Goro Goro Planet | `gorogoro-planet` | `index--0LfB-Ci.js` |
| Kōhi Café | `kohi-cafe` | `index-0L2Akpvv.js` |

Use single-entry Vite builds. Keep original filenames and durations. To fit
the data windows in these cartridge labels, the five long Thorge tracks use
mono 22.05 kHz MP3 at 40 kbps and its lightning impact WAV uses mono 24 kHz.
Mech Survivor's six songs use mono 32 kHz AAC at 56 kbps. Omit embedded cover
art from the converted tracks. See [credits](public/credits.txt).

```sh
yarn cartridges /path/to/builds
yarn test
```

[The packer](tools/cartridges.mjs) combines each build's canvas, CSS, script
and assets with a label from [art](art). It checks that the game manifest
and payload round-trip through the kaji cartridge reader before writing
the PNG. Check each updated game in the cabinet before shipping.

## GitHub Pages

[The Pages workflow](.github/workflows/pages.yml) installs the locked packages,
builds the site and runs the tests before deploying `dist/` on a push to
`main`. Keep the `GH_PACKAGES_AUTH_TOKEN` Actions secret available for
installation. [public/CNAME](public/CNAME) preserves `hazyglow.games`.
The deployment uses the root path.
