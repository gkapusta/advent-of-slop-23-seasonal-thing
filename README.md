# It Knows

A winter horror film with you in it. Day 23 of [Advent of AI Slop](https://advent-of-slop.quesma.com),
"Seasonal Thing".

Live: https://gkapusta.github.io/advent-of-slop-23-seasonal-thing/

## What it does

A living room at night, snow outside, a tree, a television. Something else is in the room.

- Sit still for six seconds and it takes you for asleep. The lights go out and it starts to move, one shot closer
  each time.
- Move the pointer, touch the screen or press a key and you are awake again. It freezes, the lights come back, and
  the pointer is a flashlight.
- Switch to another tab and it uses the time you are away.
- The television shows the record it keeps of you. The grandfather clock shows your real time.

Left alone, the film plays from start to finish in about a minute and a half and then begins again. There is a loud moment and a short
burst of static near the end. Sound starts with the first click, touch or key. The button in the corner turns it off.

## What it knows

Movement of the pointer, touches and keys (only that they happened), whether the tab is visible, the clock and time
zone, the battery level where the browser gives it, and the number and time of earlier visits (kept in
`localStorage`). All of it is read in the browser and none of it is sent anywhere.

## Run it

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```

## Sources

- Furniture and textures: [Poly Haven](https://polyhaven.com), CC0: Television 01, Arm Chair 01, Rocking Chair 01,
  Vintage Grandfather Clock 01, Side Table 01, Fancy Picture Frame 01, Decrepit Wallpaper, Dark Paneled Wood, Wood
  Floor Worn.
- Music box: the four-note figure of "Shchedryk" by Mykola Leontovych (1916, public domain), played by a synthesizer.
  All other sound is synthesized too (`src/sound.ts`).
- Fonts: Marcellus and VT323, SIL Open Font License, from Fontsource.
- [three.js](https://threejs.org), MIT.
- The creature, the tree, the presents, the curtains and the snow are made by code in this repository.

## How it was made

- Model: Claude Opus 5.6
- Agent: Claude Code
- Tokens used: not recorded

The creature is sculpted from distance functions and covered with about 40,000 hairs (`src/thing.ts`,
`src/sculpt.ts`). Every shot is an entry in one list (`src/main.ts`). Checked in headless Chrome.
