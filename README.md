# key-eq

Quick view tool for EQing electronic music in key. Pick a key and scale and get EQ Eight settings for every track in a techno mix, in Hz, with the key's notes drawn through an EQ Eight style display.

Live: https://rumcguinness.github.io/key-eq/

- Roots and scale names follow Live 12's scale chooser. Octave names default to Live's (C3 is middle C), with a switch to scientific.
- Nine tracks: kick, sub, bass, leads and stabs, pads and drones, hats, metal and noise, reverb return, delay return. Bands are laid out as you'd set up EQ Eight: 1 low cut, 8 high cut, the rest by frequency.
- Only the kick, sub, bass and the tonal bells follow the key. Cuts and roll-offs follow each track's job.
- Delay, pre-delay, reverb decay and release times for the tempo.
- State lives in the URL (`#F/minor/132/bass`) so a link opens straight to a key and track.

Static HTML, CSS and JS. No build step. Served by GitHub Pages from `main`.
