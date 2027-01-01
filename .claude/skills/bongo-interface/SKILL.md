---
name: bongo-interface
description: How to design, build and check a change in the interface of Bongo. Use it for each task that changes what a person sees or does on the screen - a new machine face, editor, button, panel, message, picture, colour or layout, and also for "make this nicer", "this looks odd" or a review of how a screen looks. Skip it for the sound engine, the recipe rules and other work that no person sees.
---

# The interface of Bongo

Users of 7 to 15 years build instruments here. The youngest users read little and miss small targets. The oldest users leave when something looks childish. So Bongo is a real instrument that needs few words.

`docs/design-rules.md` has the rules. Read "Look" and the tables that touch your task. This file has only the order of work.

## 1. Before you write code

Take the pictures as they are now: `pnpm screens test-results/before`. Look at the state that you will change.

Then answer these for yourself, in a sentence each:

- What does the user want to do here, and what do they look at first?
- What shows the sound or the data? That must be the strongest thing. The frame around it is quiet.
- Which part of Bongo already does something similar? Users learn a thing once, so the same job must look the same.

## 2. Build with what is there

Use the parts in this order: a component of `src/lib/ui/`, a class of `src/app.css`, a new component. `IconButton`, `Slider`, `VolumeSlider`, `Range`, `Socket` and `BoxFrame` have behaviour that is easy to forget: labels, keyboard, press areas, and differences between browsers.

These mistakes come back often:

- **A value that is not a token.** If no token fits, the design is usually wrong, not the token. A measure of a drawing can have a name of its own (`--lane-notes`).
- **A strong edge to make something clear.** Use space, or a sunk display. Ink edges are for "the open one".
- **Yellow or blue as decoration.** Yellow says "this one, now". Blue says "sound".
- **A picture alone** when it can mean two things. Add one word.
- **A sentence that explains a control.** Change the control.
- **Only the mouse.** A drag also needs two clicks and the arrow keys.
- **A state that you did not draw.** Think of: rest, hover, pressed, focus, selected, disabled, playing, wrong, empty, and a name with 24 characters.

## 3. Look at the result

Run `pnpm screens`. Open the pictures of your state and both `sheet-` pictures. If your change has a state that is not there, add it to `STATES` in `scripts/screens.ts`.

Look for: text that is cut off, things that touch, a second thing that shouts, and a phone where the new part does not fit. A test cannot see these.

## 4. Ask one fresh reviewer

People and agents judge their own work too kindly. For a change that a person sees clearly, start one subagent, if you can. Give it the pictures from before and after, `docs/design-rules.md`, and one sentence about the goal. Do not give it your reasons. Ask for at most five problems, each with the picture, the rule or the effect on a user, and a proposal.

Correct what you agree with. Leave the rest, and tell the person why. One round is normal and two is the limit: later rounds find small things and make the design worse.

## 5. Check

`pnpm lint`, `pnpm test` and then `pnpm check`. `just test` runs the browser tests, also for contrast and press areas.

Tell the person what you changed, show the pictures, and say what only a user can answer.
