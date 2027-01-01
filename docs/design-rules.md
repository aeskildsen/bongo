# Design rules

Rules for the interface of Bongo. They help users to understand the screen on their own, without holding their hand.

Coding Pirates is for ages 7 to 15, and most are 8 to 13. The research below is mostly about ages 8 to 13. Remember the two ends: the youngest read little and find it harder to use a mouse, and the oldest are the first to see that something is childish.

Use them to check each new screen.

This is a draft. The rules come from research on children, on coding tools and on music tools, and from our own choices. No study tested a tool like Bongo, so users have the last word: when they show that a rule is wrong, change the rule.

**Basis** says how sure we are: _strong_ (controlled studies or reviews), _some_ (small studies or observation), _practice_ (the makers of other tools say so), _standard_ (WCAG 2.2), _ours_ (our own choice).

**Check** says who finds a mistake: _lint_, _test_, or a _person_.

## Start

| #   | Rule                                                                                                 | Basis                    | Check  |
| --- | ---------------------------------------------------------------------------------------------------- | ------------------------ | ------ |
| 1   | The first screen is a small instrument that works. One key press gives a sound. No tour comes first. | strong [1], practice [2] | test   |
| 2   | A new machine or line has values that give a result immediately.                                     | practice [2]             | test   |
| 3   | Help never blocks the screen. A user can close it, and it stays closed.                              | strong [3], practice [4] | person |

## Pictures and words

| #   | Rule                                                                                                                                                                                                                                                | Basis                                | Check  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------ |
| 4   | If a picture can show it, show it. Do not add a sentence that says the same.                                                                                                                                                                        | some [5]                             | person |
| 5   | Buttons with only an icon are few. Use one only if it is easy to recognise and can mean only one thing, because each new icon makes the others harder to find. Play, stop, volume and trash can work alone. Other icons have one word next to them. | some [6], ours                       | person |
| 6   | A sentence in the interface is short: 12 words at most.                                                                                                                                                                                             | some [7], the limit is ours          | test   |
| 7   | All interface text comes from `messages/`, Danish first. The words in the recipes are English.                                                                                                                                                      | ours                                 | lint   |
| 8   | Use the word that a user can explain after they hear the sound once. See [Words for sounds](#words-for-sounds). No baby talk, praise or points.                                                                                                     | some [7], ours                       | person |
| 9   | Two things that act differently also look different, in shape and not only in colour. Things that you press are raised, and go down when you press them. Displays are sunk. Machines are plates with a thick lower edge. See [Look](#look).         | practice [4], standard (1.4.1), ours | person |

### Words for sounds

Computer music has many difficult words. Bongo must be a serious tool that a musician can also enjoy, but the depth is in what you can build and hear, not in the words.

- **Say what you hear or do**, not how the computer does it.
- **Use the word of the musicians when it is short and clear.** Users meet it again in other programs.
- **A difficult idea is welcome behind a simple word.** The sound explains it.

| Say                            | Do not say                       | Why                                                         |
| ------------------------------ | -------------------------------- | ----------------------------------------------------------- |
| machine                        | box, module, object              | It does something, and you build it                         |
| `echo`                         | delay line, feedback coefficient | Everyone knows an echo                                      |
| `wobble`                       | wow and flutter, LFO             | You hear it at once                                         |
| `dirt`                         | waveshaping, saturation          | It sounds dirty                                             |
| `beat`                         | step sequencer, pattern          | Musicians say it too                                        |
| `kick`, `snare`, `hat`         | low drum, noise drum             | Short, and used in all music programs                       |
| `attack`, `sustain`, `release` | starts, stays, fades             | Used in all music programs, and you see them in the picture |
| `cloud` (an idea)              | stochastic granular synthesis    | Many small sounds together                                  |

## Look

Bongo looks like a painted machine: solid, clear and a little playful, but never babyish. **The frame is quiet and the sound is loud.** The strongest thing on the screen is what a user builds and hears.

The values are in `src/tokens.css`, and the basic styles are in `src/app.css`. The lint finds colours, text sizes, spaces, corners and strokes that do not come from there. The reasons are our own choice, after a look at five coding tools for children and at music tools. The thin coloured edge and the one shape for "you can press this" are common there.

The text is in Atkinson Hyperlegible Next, and the lines of a recipe are in Atkinson Hyperlegible Mono. The Braille Institute made them so that similar letters look different, such as I, l and 1, or O and 0. The fonts come with the site (rule 24).

### What a colour means

| Colour                  | It means                                                                                           | It never means          |
| ----------------------- | -------------------------------------------------------------------------------------------------- | ----------------------- |
| Orange, with a square   | Data                                                                                               | A warning               |
| Blue, with a circle     | Sound                                                                                              | "Press here"            |
| Yellow                  | This one, now: it listens, plays, is selected, or waits for you                                    | "You can drag this"     |
| Red                     | A problem, with what to do                                                                         | Delete                  |
| Plum                    | The main button, the value of a control that belongs to no machine, or (pale) a message from Bongo | Data, sound or a state  |
| Ink                     | Text, drawings, and the edge of the open or chosen thing                                           | The frame of each thing |
| The eight machine tints | Nothing. The user chose it, and it fills only the header                                           | A type of machine       |

The focus ring and links are also blue. The ring has a white edge, so that it is visible on all colours. A machine can have a purple tint, but that tint is pale and never fills a control.

To find the colour of a control, ask these questions in this order:

1. Does it set a value of a line or a machine? Use the colour of what it changes: orange for data, blue for sound.
2. Is it the one main button of the screen? Plum.
3. Does it fill a part of itself to show its value, as a slider or a checkbox does? Plum.
4. If not, it is a normal button, and yellow while it is active.

The tempo is plum because it belongs to no machine. It changes the data machines, and also the length of an echo.

### What a shape means

| It is                  | It looks like                                                          | In the code                                        |
| ---------------------- | ---------------------------------------------------------------------- | -------------------------------------------------- |
| A thing that you press | Raised, with round corners. It goes down when you press it             | `button`, `IconButton.svelte`                      |
| The main button        | The same, but plum. One on each screen                                 | `button` with `main`                               |
| A quiet button         | Only a picture. For tools that repeat on each line                     | `flat`                                             |
| The open or chosen one | White, with an ink edge                                                | `chosen`                                           |
| A display              | Sunk. It shows something                                               | `display`                                          |
| A machine              | A plate. Its edge is a dark version of the colour of its header        | `plate` with `--tint`                              |
| A socket               | A square or a circle                                                   | `Socket.svelte`                                    |
| A slider               | A thick bar with a cap                                                 | `Slider.svelte`, or `Range.svelte` without a label |
| A volume               | A wedge with a speaker, next to the socket that the sound comes out of | `VolumeSlider.svelte`                              |

A message from Bongo is a pale plum card that floats, with a plum edge. It is red only for a problem. A message that stays until the user chooses is a pale plum strip below the top bar, so that it covers nothing.

A trash can always removes something. An X only closes.

### What Bongo never does

- A dark line around each thing. If all things have a strong edge, no thing is important.
- A new colour, size or shape for one place. Use one that is there, or change it everywhere.
- Mascots, gradients, or decoration that shows nothing.

## Seeing the sound

| #   | Rule                                                                                  | Basis           | Check |
| --- | ------------------------------------------------------------------------------------- | --------------- | ----- |
| 10  | A change is audible at once. There is no "run" button between a change and its sound. | practice [2]    | test  |
| 11  | Each machine, cable and line shows its signal, and which way it goes.                 | practice [8]    | test  |
| 12  | A closed machine shows its most important values. They are always the current ones.   | practice [2, 8] | test  |

## Trying things safely

| #   | Rule                                                                                                                       | Basis              | Check |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----- |
| 13  | Every change can be undone. Work is saved without a button.                                                                | practice, some [9] | test  |
| 14  | A button that stops all sound is always visible.                                                                           | some [9]           | test  |
| 15  | Prevent mistakes: show where a cable can go, and keep numbers inside their limits.                                         | practice [2]       | test  |
| 16  | A problem is shown at the machine or line that has it, with what to do. No codes and no blame. The rest continues to play. | some [10]          | test  |
| 17  | A loose cable end looks loose. Moving a machine never makes a connection.                                                  | practice [4]       | test  |
| 18  | The volume has a limit that no patch can pass.                                                                             | some [11]          | test  |

## Hands

| #   | Rule                                                                                                                                                                                                                                                                               | Basis                         | Check |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ----- |
| 19  | Everything that you can drag also works with a click on the start and a click on the end.                                                                                                                                                                                          | strong [12], standard (2.5.7) | test  |
| 20  | Everything works with only the keyboard, and the focus is always visible.                                                                                                                                                                                                          | standard (2.1.1, 2.4.7)       | test  |
| 21  | Things that you press or grab are 44 pixels or more. Sliders and text buttons inside a recipe can be 32 pixels high, and the steps of a rhythm 30 pixels wide. The sign of a line and the button between two lines are smaller, because there is also a larger way to do the same. | some [12], the sizes are ours | test  |
| 22  | The letters play the last keyboard machine that a user used, but not while they write. The machine clearly shows it, not only with a thin line. A setting limits the letters to when the piano has the focus.                                                                      | standard (2.1.4, 2.4.7), ours | test  |
| 23  | Movement on the screen stops when the computer asks for less movement.                                                                                                                                                                                                             | standard (2.2.2)              | test  |

## Respect

| #   | Rule                                                                   | Basis         | Check              |
| --- | ---------------------------------------------------------------------- | ------------- | ------------------ |
| 24  | No accounts, tracking, cookies or requests to other sites.             | guidance [13] | test               |
| 25  | Nothing tries to keep the user here: no streaks, rewards or reminders. | guidance [13] | person             |
| 26  | The user can name, arrange, colour and give icons to their machines.   | strong [14]   | test               |
| 27  | WCAG 2.2 AA applies to all of it.                                      | standard      | lint, test, person |

Automatic tools find only a part of the accessibility problems. A person must also try each screen with a keyboard and a screen reader.

## What we do not know

- No user has seen the painted machines yet. Ask one of the youngest users and one of the oldest who Bongo is for, and what they can press.
- The buttons for a lower and a higher octave are only a minus and a plus, and that does not follow rule 5.
- No study compares icons with and without words for ages 7 to 15. Show the icons to some users and ask what they do.
- No study tests how users connect machines with cables. The nearest is a small one with Pure Data [11].
- The words in the recipes are English by choice. A study of Minecraft Education in Thailand found that limited English was a difficulty for about a fifth of the pupils [15]. Look for this when users try Bongo.

## Sources

1. Alfieri et al. 2011, [Does discovery-based instruction enhance learning?](https://www.fisme.science.uu.nl/publicaties/literatuur/2011_alfieri_discovery_learning.pdf) 164 studies.
2. Maloney et al. 2010, [The Scratch programming language and environment](https://web.archive.org/web/2020/http://web.media.mit.edu/~jmaloney/papers/ScratchLangAndEnvironment.pdf). Resnick and Rosenbaum, [Designing for tinkerability](https://web.media.mit.edu/~mres/papers/designing-for-tinkerability.pdf).
3. Tetzlaff et al. 2025, [on help for beginners and experts](https://d-nb.info/1398457086/34). 60 studies.
4. Fraser 2015, [Ten things we've learned from Blockly](https://web.archive.org/web/2021/https://developers.google.com/blockly/publications/papers/TenThingsWeveLearnedFromBlockly.pdf).
5. [Review of redundancy in learning material](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2023.1148035/full), 2023. 63 studies, mixed results.
6. Nielsen Norman Group, [Icon usability](https://www.nngroup.com/articles/icon-usability/).
7. Nielsen Norman Group, [Children's websites](https://nngroup.com/articles/childrens-websites-usability-issues).
8. Nash 2015, analysis of Max, in the [TENOR 2015 proceedings](http://tenor2015.tenor-conference.org/TENOR2015-Proceedings.pdf).
9. Worsley, [two case studies of Minecraft and code](https://tiilt.northwestern.edu/assets/papers/22-respect-worsley.pdf). W3C, [Making content usable for people with cognitive disabilities](https://www.w3.org/TR/coga-usable/).
10. [Study of a debugger for Scratch](https://arxiv.org/pdf/2309.14465), 125 pupils.
11. [Pure Data in schools](https://zenodo.org/records/1179074/files/nime2015_145.pdf), NIME 2015. Gorson et al. 2017, [TunePad](https://tidal.northwestern.edu/media/files/pubs/gorson-idc-2017.pdf).
12. Inkpen, [Drag-and-drop versus point-and-click for children](https://cin.ufpe.br/~if124/frame/turmas/turma_2013_1/artigos/mouse/MAIN_ARTICLE-p1-inkpen.pdf).
13. Medierådet for Børn og Unge 2024, [ethical guidelines](https://cdn.medieraadet.dk/medieraadet/Media/638632882819785569/De%20etiske%20retningslinjer.pdf).
14. Patall et al. 2008, [The effects of choice on motivation](https://selfdeterminationtheory.org/wp-content/uploads/2019/10/2008_PatallCooperRobinson_PsychBulletin.pdf). 41 studies.
15. [Minecraft Education in Thailand](https://files.eric.ed.gov/fulltext/EJ1480446.pdf), 284 pupils, their own reports.
