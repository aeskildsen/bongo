# Changelog

All important changes to Bongo are in this file. The format is from [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Bongo uses [Semantic Versioning](https://semver.org/). Each push to `main` publishes the site; a version tag marks a milestone.

## [Unreleased]

### Added

- A button that makes a link to a copy of the patch. The complete patch is in the link, so no server saves it. Before you copy the link, you see the text that others can read, and which of your own sounds do not go along.
- A patch from a link opens without a change to your own patches. You can play it and change it, and then keep it or not. "No thanks" can be undone.

## [0.1.0] - 2027-01-01

The first version: a proof of concept for the volunteers of Coding Pirates.

### Added

- Machines with cables between them. The inside of a machine is a recipe, with one word on each line.
- Sound sources, drums, effects, a keyboard, metronomes, rhythms and rows of steps.
- A machine that plays recorded sounds: the 206 samples of Sonic Pi, in groups. The line has the name of the sound: `sample loop_amen`.
- A picture of each recorded sound, with a start and an end that you can move. One slider makes the sound fade in or fade out, and a check box plays it backwards.
- Your own sound files in the sample machine. They stay in the browser.
- Recordings with the microphone, for testing. This is off, and [Developing](DEVELOPING.md#features-that-are-off) tells how to switch it on.
- Editors for envelopes, rhythms and echoes.
- The numbers on their way through a recipe, and a hint at a line that has no effect.
- Colors and icons for the machines, and a picture for each word.
- Words that a person chooses from a list with pictures, or writes. Danish words find the word of the recipe.
- A ping pong echo, and sound with a left and a right side.
- Many patches, which the browser saves without a button. A deleted patch can come back for 30 days, and undo works after a reload.
- A first patch with a keyboard and a rhythm. New machines that give sound get a cable to the speaker.
- The letters play the last keyboard machine, wherever the focus is. A setting turns this off.
- A reason for each silence: a line that Bongo cannot read, a volume of zero, a socket without a cable, or a sound engine that did not load.
- Limits for circles of cables and for many long sounds, so that one machine does not silence the others.
- Rows with small numbers that count from the middle key, so `steps 0 4 7` is a melody. Older patches keep their notes.
- Machines that look like painted plates, with buttons that go down when you press them, and one meaning for each color.
- Sliders that show their value as a thick bar, and a volume next to the socket that the sound comes out of.
- A font in which similar letters look different, the same on all computers.
- Danish and English.
- Use with a mouse, a finger or only the keyboard, on a computer or a phone.

[Unreleased]: https://github.com/aeskildsen/bongo/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/aeskildsen/bongo/releases/tag/v0.1.0
