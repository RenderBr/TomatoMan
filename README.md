# Tomato Man

[Play on GitHub Pages](https://renderbr.github.io/TomatoMan/index.html)

For offline play, save the [standalone HTML file](https://renderbr.github.io/TomatoMan/Tomato%20Man.html) with **Save link as**. Open it in Chrome or Edge with WebGL 2 enabled. The file includes the model and all 24 songs.

## Play

Choose **Play → All 24 songs** to see every genre and its instrument. Number keys 1–4 select Original, Dubstep, Country and Rap. **Preview** plays eight seconds of the backing track. Click the instrument name or press D, F, J and K to hear the playable notes. Pick a mode and difficulty, then press **Start**. Tap the matching key as each arrow crosses the illuminated line.

| Direction | Left | Down | Up | Right |
| --- | --- | --- | --- | --- |
| Keyboard | D | F | J | K |
| Alternate | ← | ↓ | ↑ | → |

On touchscreens, tap the lane or its keycap. Hold long notes until the glowing ring completes. Play paired notes together on Expert. Press **Escape**, **P** or **Space** to pause and **M** to mute. Settings include separate music, instrument and sound effects levels, input timing and reduced motion. The instrument slider shows the current instrument's name and sets the playing volume across the library.

Each lane alternates between two moves. Perfect timing gives you the full pose. Paired hits trigger a two-arm jump. Mistakes can make the dancer stumble or land on his backside. The music keeps going and you can hit the next note immediately. Reduced motion turns off these reactions.

[Gameplay preview.mp4](media/previews/Gameplay%20preview.mp4) shows a scripted Rap run with a fall and recovery. [Song sampler.m4a](media/audio/Song%20sampler.m4a) plays 2.4 seconds from each of the 24 tracks in menu order, including successful key presses. [Guitar mix.m4a](media/audio/Guitar%20mix.m4a) contains the full Country performance on Normal. [Dubstep.m4a](media/audio/Dubstep.m4a), [Country.m4a](media/audio/Country.m4a) and [Tomato Man Rap.m4a](media/audio/Tomato%20Man%20Rap.m4a) contain their respective backing tracks.

The counts below are for Original. The other arrangements have their own charts and start Quick play at 38.4 seconds.

| Mode | Music | Easy | Normal | Expert |
| --- | --- | ---: | ---: | ---: |
| Arcade | Full 57.6-second performance | 88 notes | 160 notes | 252 notes |
| Quick play | 9.6 seconds starting at 31.2 seconds | 15 notes | 28 notes | 46 notes |
| Endless | Entire performance on repeat | 5 lives | 5 lives | 5 lives |

In Endless, a miss or extra tap costs one life. Every 20 consecutive hits restores one life, up to five. Patterns mirror on alternate passes.

Perfect, Great and Good earn 1,000, 800 and 500 points. The multiplier increases every ten consecutive hits. Reach 30 hits to light the stage in gold and earn 4× points. Misses and extra taps reset the streak. The trophy on the title screen shows your best scores for each song, mode and difficulty. Scores are stored in this browser.

## Character and music

[Six remixes.m4a](media/audio/Six%20remixes.m4a) gives each revised track 12 seconds. Each segment starts with the four playable notes and continues with a Quick play run. The order is Rap, Dubstep, Metal, Rock, Trap and Reggae.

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

[Tomato Man.blend](media/models/Tomato%20Man.blend) contains the editable rig, animated expressions, studio lights, camera, and packed audio. The timeline is 30 fps and opens on the upward glance. Jump to frame 0 for the start. [Tomato Man.glb](media/models/Tomato%20Man.glb) contains an animated portable model with the lifted expression and no soundtrack. Lighting varies by viewer.

Music is the stereo AAC track copied directly from the supplied [Short](https://www.youtube.com/shorts/lRcM-8vVEx0). The standalone track title and artist are unverified. The game keeps the supplied audio and pads the tiny gap between the end of the audio and the last video frame with silence. The note patterns follow six sections at 100 BPM.

The 23 additional tracks reinterpret the original melody and chords at 100 or 150 BPM. Dubstep, Country and Rap use processed excerpts of the Short. The other tracks are instrumental arrangements built with synthesis and samples. Rap uses original lyrics and a pitched Windows speech voice. The mouth moves with the recorded vocal level. The original face detail stays on the front of the model, with cheek and chin tones sampled around the rest of the head.

Each track has a distinct playable instrument. Notes follow the melody and chord, including Quick play and mirrored Endless rounds. Paired notes add a harmony. Setting the instrument volume to zero also turns off the brief dip in backing volume on hits.

The sampled strings come from [FreePats Electric Guitar Clean](https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html), FSBS bridge pickup, released under CC0. See **assets/guitar-CC0.txt**. The game includes the prepared samples and works offline.

## Development

Use Node.js 24 and npm. From the repository root, run

```sh
npm ci
npm run build
```

Open `dist/index.html` in Chrome or Edge. For offline play, copy `dist/Tomato Man.html` anywhere. Rebuild after editing source files. Git ignores the generated `dist/` directory. The music, sculpt and baked textures are included, so a normal build needs no Blender or Python installation.

| File | Responsibility |
| --- | --- |
| [media/](media/) | [Audio samples](media/audio/), [Blender and GLB models](media/models/) and [screenshots and video](media/previews/) |
| [assets/](assets/) | Runtime music banks, mesh, textures, fonts and licenses |
| `src/index.html`, `src/style.css` | Page markup and styling |
| `src/main.js` | Scene transitions, preferences, keyboard and touch events |
| `src/config.js` | Song order, score keys, modes, difficulty and timing constants |
| `src/charts.js` | Session creation, chart generation, lane assignment and mirrored rounds |
| `src/gameplay.js` | Input timing, holds, scoring, lives and dance cues |
| `src/music.json`, `src/arrangement.js` | Melody, chords, harmony and dynamics |
| `src/audio.js` | Web Audio playback, previews, instrument samples and mixing |
| `src/playfield.js`, `src/stage.js`, `src/model/` | Lanes, feedback, scenery and the 3D dancer |
| `scripts/build.js` | Browser bundle, Pages directory and single-file offline build |
| [scripts/audio/](scripts/audio/), [scripts/model/](scripts/model/) | Music rendering, voice synthesis, Blender and model export tools |
| [tests/](tests/) | Gameplay simulations and Chrome checks |

### Checks and deployment

[GitHub Actions](https://github.com/RenderBr/TomatoMan/actions/workflows/pages.yml) checks pull requests targeting `main` and pushes to `main`. To reproduce the checks locally with Chrome installed, run

```sh
npm ci
npm run format:check
npm test
npm run build
npm run smoke
```

Use `npm run format` to apply Prettier. The Node tests simulate every chart, including two mirror transitions in Endless, and cover early releases, timing offsets, extra taps, lives and pause behavior. The Chrome tests play a Rap Quick Play round through to results in both builds. Run `npm run smoke -- https://renderbr.github.io/TomatoMan/index.html` to check the live game.

Only successful runs on `main` can deploy. The deployment job publishes the tested `dist/` artifact to GitHub Pages. Pull requests have read-only repository access. To redeploy the current version, use **Actions → Test and deploy → Run workflow** on `main`. In a fork, choose **GitHub Actions** as the Pages source before deploying.

### Regenerating assets

Run the commands below from the repository root.

- The rendered music and note banks are bundled. To regenerate them use Python with NumPy, SciPy and FFmpeg with the Rubber Band filter. Run `python scripts/audio/remix.py`, then run **scripts/audio/voice.ps1** in Windows PowerShell with Microsoft David Desktop installed to synthesize **scripts/audio/verse.txt**. Run `python scripts/audio/library.py rap all pack` and `python scripts/audio/instruments.py` to prepare the base library.
- For the six revised tracks, place [GeneralUser-GS.sf2](https://github.com/mrbumpy409/GeneralUser-GS) in **.work**. The render uses sample indices from the bank with SHA-256 `9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe`. Run `python scripts/audio/sessions.py all install` after the base library and finish with `npm run build`.
- **scripts/model/sculpt.py** creates the rest mesh in Blender. In **src/model/**, **model.js**, **head.mjs** and **dance.mjs** build, light and animate the character. **moves.mjs** adds the live player reactions. Run `npm run export:model` to update `media/models/Tomato Man.glb`.
- **scripts/audio/guitar.py** prepares the eight bridge samples for **assets/guitar.js** using Python, NumPy and SciPy. For regeneration, place 32 kHz mono signed 16-bit WAVs for F2, C3, E3, G3, B3, E4, G4 and C5 in **.work/strings** with their original file stems. The game already includes the processed sounds.
- To regenerate the Blender scene, use Blender 4.5 LTS in background mode with `--factory-startup --python scripts/model/studio.py` from this directory.
- To rebuild the underlying mesh, run Blender with `--factory-startup --background --python scripts/model/sculpt.py`. To regenerate the textures with `npm run bake`, place the 10 fps, 640 × 1120 reference crops from the supplied 720 × 1280 MP4 at `.work/source/050.jpg`, `351.jpg` and `365.jpg`. The crop begins at (40, 100) and numbering starts at zero. The baked files are included.
- Three.js, Outfit and Barlow license files are in **assets**.
