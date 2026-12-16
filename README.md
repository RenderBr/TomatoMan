# Tomato Man

[Play on GitHub Pages](https://renderbr.github.io/TomatoMan/index.html)

Open **Tomato Man.html** in Chrome or Edge with WebGL 2 enabled. It contains the entire game and soundtrack and runs offline. The source version also runs directly from **index.html** with the other project files in place.

## Play

Choose **Play → All 24 songs** to see every genre and its instrument. Number keys 1–4 select Original, Dubstep, Country and Rap. **Preview** plays eight seconds of the backing track. Click the instrument name or press D, F, J and K to hear the playable notes. Pick a mode and difficulty, then press **Start**. Tap the matching key as each arrow crosses the illuminated line.

| Direction | Left | Down | Up | Right |
| --- | --- | --- | --- | --- |
| Keyboard | D | F | J | K |
| Alternate | ← | ↓ | ↑ | → |

On touchscreens, tap the lane or its keycap. Hold long notes until the glowing ring completes. Play paired notes together on Expert. Press **Escape**, **P** or **Space** to pause and **M** to mute. Settings include separate music, instrument and sound effects levels, input timing and reduced motion. The instrument slider shows the current instrument's name and sets the playing volume across the library.

Each lane alternates between two moves. Perfect timing gives you the full pose. Paired hits trigger a two-arm jump. Mistakes can make the dancer stumble or land on his backside. The music keeps going and you can hit the next note immediately. Reduced motion turns off these reactions.

**Gameplay preview.mp4** shows a scripted Rap run with a fall and recovery. **Song sampler.m4a** plays 2.4 seconds from each of the 24 tracks in menu order, including successful key presses. **Guitar mix.m4a** contains the full Country performance on Normal. **Dubstep.m4a**, **Country.m4a** and **Tomato Man Rap.m4a** contain their respective backing tracks.

The counts below are for Original. The other arrangements have their own charts and start Quick play at 38.4 seconds.

| Mode | Music | Easy | Normal | Expert |
| --- | --- | ---: | ---: | ---: |
| Arcade | Full 57.6-second performance | 88 notes | 160 notes | 252 notes |
| Quick play | 9.6 seconds starting at 31.2 seconds | 15 notes | 28 notes | 46 notes |
| Endless | Entire performance on repeat | 5 lives | 5 lives | 5 lives |

In Endless, a miss or extra tap costs one life. Every 20 consecutive hits restores one life, up to five. Patterns mirror on alternate passes.

Perfect, Great and Good earn 1,000, 800 and 500 points. The multiplier increases every ten consecutive hits. Reach 30 hits to light the stage in gold and earn 4× points. Misses and extra taps reset the streak. The trophy on the title screen shows your best scores for each song, mode and difficulty. Scores are stored in this browser.

## Character and music

**Six remixes.m4a** gives each revised track 12 seconds. Each segment starts with the four playable notes and continues with a Quick play run. The order is Rap, Dubstep, Metal, Rock, Trap and Reggae.

| Track | Playable sound | Arrangement |
| --- | --- | --- |
| Rap | Horn hits | Swung drums, record scratches and Tomato Man's vocal |
| Dubstep | Growl bass | Snare builds and two bass drops with changing filter sweeps |
| Metal | Muted guitar | Double kicks, low fifths and a half-time breakdown |
| Rock | Lead guitar | Clean opening, bent notes and wide rhythm guitars |
| Trap | Harp pluck | Sliding low bass, claps and triplet hi-hat rolls |
| Reggae | Rotary organ | One-drop drums, offbeat guitar, saxophone and brass |

The six new arrangements include sounds rendered from [GeneralUser GS by S. Christian Collins](https://schristiancollins.com/generaluser.php).

Drag the dancer on the title screen to rotate him or tap to spin. The character has a continuous Blender body sculpt, a 16-bone rig, a modeled face and layered leaves. The game uses two calibrated facial textures made from frames in the supplied Short. The choreography follows the walk, upward glance and turn, with additional reactions to lane hits. Geometry and motion are reconstructions and can differ from individual frames.

**Tomato Man.blend** contains the editable rig, animated expressions, studio lights, camera, and packed audio. The timeline is 30 fps and opens on the upward glance. Jump to frame 0 for the start. **Tomato Man.glb** contains an animated portable model with the lifted expression and no soundtrack. Lighting varies by viewer.

Music is the stereo AAC track copied directly from the supplied [Short](https://www.youtube.com/shorts/lRcM-8vVEx0). The standalone track title and artist are unverified. The game keeps the supplied audio and pads the tiny gap between the end of the audio and the last video frame with silence. The note patterns follow six sections at 100 BPM.

The 23 additional tracks reinterpret the original melody and chords at 100 or 150 BPM. Dubstep, Country and Rap use processed excerpts of the Short. The other tracks are instrumental arrangements built with synthesis and samples. Rap uses original lyrics and a pitched Windows speech voice. The mouth moves with the recorded vocal level. The original face detail stays on the front of the model, with cheek and chin tones sampled around the rest of the head.

Each track has a distinct playable instrument. Notes follow the melody and chord, including Quick play and mirrored Endless rounds. Paired notes add a harmony. Setting the instrument volume to zero also turns off the brief dip in backing volume on hits.

The sampled strings come from [FreePats Electric Guitar Clean](https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html), FSBS bridge pickup, released under CC0. See **assets/guitar-CC0.txt**. The game includes the prepared samples and works offline.

## Source

- **game.js** handles the track, note charts, scoring, input and sound effects. **playfield.js** draws the lanes, keycaps and feedback. **stage.js** draws the neon set.
- Run `npm test` to simulate every chart, including over two loops of Endless, and check scoring, note timing and holds.
- The rendered music and note banks are bundled. To regenerate them use Python with NumPy, SciPy and FFmpeg with the Rubber Band filter. Run `python remix.py`, then run **voice.ps1** in Windows PowerShell with Microsoft David Desktop installed to synthesize **verse.txt**. Run `python library.py rap all pack` and `python instruments.py` to prepare the base library.
- For the six revised tracks, place [GeneralUser-GS.sf2](https://github.com/mrbumpy409/GeneralUser-GS) in **.work**. The render uses sample indices from the bank with SHA-256 `9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe`. Run `python sessions.py all install` after the base library and finish with `node build.mjs`.
- **sculpt.py** creates the rest mesh in Blender. **model.js**, **head.mjs** and **dance.mjs** build, light and animate the character. **moves.mjs** adds the live player reactions. **export-model.mjs** exports the base choreography to GLB.
- **guitar.py** prepares the eight bridge samples for **assets/guitar.js** using Python, NumPy and SciPy. For regeneration, place 32 kHz mono signed 16-bit WAVs for F2, C3, E3, G3, B3, E4, G4 and C5 in **.work/strings** with their original file stems. The game already includes the processed sounds.
- With the existing assets, `node build.mjs` repackages the HTML. After editing the model code, run `npm install` and `npm run build` with Node 24. To regenerate the Blender scene, use Blender 4.5 LTS in background mode with `--factory-startup --python studio.py` from this directory.
- To rebuild the underlying mesh, run Blender with `--factory-startup --background --python sculpt.py`. To regenerate the textures with `npm run bake`, place the 10 fps, 640 × 1120 reference crops from the supplied 720 × 1280 MP4 at `.work/source/050.jpg`, `351.jpg` and `365.jpg`. The crop begins at (40, 100) and numbering starts at zero. The baked files are included.
- Three.js, Outfit and Barlow license files are in **assets**.
