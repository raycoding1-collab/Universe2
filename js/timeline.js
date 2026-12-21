// The cut. Times are seconds; tools/score.py and tools/render.mjs read this file too.
// scale: log10 of the width of the view in metres, at the shot's start and end.
window.UNIVERSE_TIMELINE = [
  { "id": "earth",     "at": 0,   "name": "Earth",                   "cut": "black", "len": 0,   "scale": [6.4, 7.8] },
  { "id": "eclipse",   "at": 32,  "name": "Eclipse",                 "cut": "fade",  "len": 2.5, "scale": [8.6, 9.6] },
  { "id": "sun",       "at": 52,  "name": "The Sun",                 "cut": "white", "len": 2.0, "scale": [9.0, 9.6] },
  { "id": "jupiter",   "at": 70,  "name": "Jupiter",                 "cut": "zoom",  "len": 1.8, "scale": [8.0, 8.7] },
  { "id": "saturn",    "at": 85,  "name": "Saturn",                  "cut": "zoom",  "len": 1.8, "scale": [8.6, 9.0] },
  { "id": "helix",     "at": 104, "name": "The solar system",        "cut": "zoom",  "len": 2.0, "scale": [12.6, 13.2] },
  { "id": "nebula",    "at": 123, "name": "A stellar nursery",       "cut": "zoom",  "len": 2.2, "scale": [16.4, 17.2] },
  { "id": "nova",      "at": 146, "name": "Supernova",               "cut": "zoom",  "len": 2.0, "scale": [11.8, 16.6] },
  { "id": "galaxy",    "at": 171, "name": "The Milky Way",           "cut": "zoom",  "len": 2.4, "scale": [18.5, 21.2] },
  { "id": "collision", "at": 198, "name": "Andromeda",               "cut": "zoom",  "len": 2.4, "scale": [21.8, 22.2] },
  { "id": "waves",     "at": 219, "name": "Two black holes",         "cut": "zoom",  "len": 2.0, "scale": [11.5, 11.0] },
  { "id": "hole",      "at": 238, "name": "Supermassive black hole", "cut": "white", "len": 2.2, "scale": [13.8, 12.0] },
  { "id": "bang",      "at": 281, "name": "The beginning",           "cut": "black", "len": 1.0, "scale": [10.0, 23.0] },
  { "id": "web",       "at": 296, "name": "The cosmic web",          "cut": "fade",  "len": 2.6, "scale": [24.4, 25.6] },
  { "id": "all",       "at": 324, "name": "The observable universe", "cut": "zoom",  "len": 2.4, "scale": [26.4, 29.0] },
  { "id": "home",      "at": 345, "name": "Earth, again",            "cut": "fade",  "len": 3.6, "scale": [6.4, 6.4] }
];
window.UNIVERSE_END = 360;
