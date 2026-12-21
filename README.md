# Point of light

A six-minute film about the universe, drawn live in the browser with WebGL 2 and set to a score synthesised for it. One continuous journey:

Earth at sunrise → eclipse → the Sun → Jupiter → Saturn → the solar system in motion → a stellar nursery → a supernova and its pulsar → the Milky Way → Andromeda → two black holes merging → a supermassive black hole → the beginning → the cosmic web → the observable universe → the same sunrise.

## Watch it

Open `index.html`. It needs no server and no build step. A recent Chrome, Edge, Firefox or Safari with hardware acceleration is enough. The page sizes the picture to what the graphics card can manage.

While it plays, drag to look around. Keys: space to pause, ← → to skip five seconds, Page Up and Page Down to change shot, M for sound, C for captions, F for full screen.

The line above the controls is the timeline. Its height is the width of the view at that moment, on a logarithmic scale from a few thousand kilometres to past the edge of the observable universe.

## What is real

| | |
|---|---|
| **Computed** | The black hole is ray-traced through Schwarzschild (non-rotating) spacetime. The cosmic web is a particle-mesh gravity simulation of 128³ particles in a 670-million-light-year box (`tools/cosmic_web.py`). The galaxy collision follows 131,072 test stars around two moving galaxies, integrated on the graphics card while the page loads. |
| **Photographed** | Earth by day, Earth by night, its clouds and the Moon are NASA imagery. |
| **Arranged** | Sizes and distances in the solar system shot are compressed. The nebula is invented. The pulsar turns far slower than most real ones. The sheet around the merging black holes is a diagram. The collision's orbit was chosen for the picture and is not a forecast. |
| **Unknown** | What is inside a black hole, what came before the beginning, and what lies past the edge we can see. |

## How it is put together

- `js/timeline.js`: the cut. Every other part, including the score, reads its times from here.
- `js/script.js`: the captions.
- `js/gl.js`: a small WebGL 2 layer, the shared shader code, and the noise and sky volumes.
- `js/film.js`: picks the shots for a moment, joins them, then adds bloom and the colour grade.
- `js/scenes/`: one file per shot (the last two shots share files with the web and with Earth).
- `js/player.js`: preparation, clock, captions and controls.
- `assets/`: textures and simulation data as plain scripts, so the page also runs from disk, and the score.

Every frame depends only on its time, so the film can be scrubbed, and rendered offline.

## The video

The film is rendered in 4K widescreen (3840 × 1608, 24 frames a second) by GitHub Actions: 40 pieces shared between 20 machines, then joined with the score. Each frame averages at least four moments across the open shutter, which gives film-like motion blur, clean edges and smooth volumes. To render again, change `.github/render-request` and push. The result lands in a draft release.

## Tools

The tools need Node with Playwright, Python 3 with numpy, scipy and Pillow, and ffmpeg.

```sh
SUB=0 VOL=.5 node tools/still.mjs out.png 3840x1608 11 166 252   # stills at those seconds, as in the video
node tools/render.mjs film.mp4                                   # the whole video on one machine
node tools/plan.mjs                                              # measure the work, to share it out evenly
python3 tools/score.py                                           # rebuild the score
python3 tools/cosmic_web.py                                      # rerun the gravity simulation
```

## Credits

Earth and Moon textures: NASA, as packaged in [three-globe](https://github.com/vasturiano/three-globe) and [globe.gl](https://github.com/vasturiano/globe.gl) (MIT). Typeface: [Jost](https://fonts.google.com/specimen/Jost) (SIL Open Font License).
