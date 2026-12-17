# Direct from the voice

## Record before drawing

For a 49-second brief, try 110–125 words, then time the actual take. Start mid-event. Use a concrete noun and a visible verb in the first breath. Let each sentence change the viewer's prediction. Trade one long explanatory sentence for two short reversals around the climax. End with a callback that changes the meaning of the first image. Remove filler, greetings and spoken titles. Read numbers aloud. Check facts, pronunciation and emphasis.

Direct one consistent, conversational documentary voice. Start close and curious. Underplay the impossible comparison. Increase urgency by shortening clauses. Let the first impact have a gap. Slow down on the last concrete noun. Audition the hook, hardest technical line and ending. Reject flat cadence, breathless delivery and clipped consonants. Re-record problem lines with context. Preserve small breaths.

Save script.txt. Prefer an approved human or high-quality neural performance. Import a dry take with `node voice.cjs take.wav` (also accepts MP3). For an authorized online alternative, install edge-tts in a Python virtual environment and run `node voice.cjs --edge en-GB-RyanNeural +6%` with that environment active. This sends script.txt to an external speech service. Confirm permission to share the script and check usage rights. This preset is an audition choice. The original narrator is not bundled. If a provider fails, use an approved local take or ask for one. Never ship a robotic placeholder. Archive earlier takes before recording again.

The importer normalizes to stereo 48 kHz and writes voice.wav and timing.json. Silence candidates are rough. Listen and mark the onset of each key word in a shot sheet. For a ~49s film, aim for speech from the opening to about 46.5s. Let the last image land. Rewrite and retake before forcing a time stretch.

## Edit the action

Use the following timing as a starting point. Rebuild it around this performance. In production.json set duration and beats to the exact shot starts used in episode.js. Make beats[0] zero. Keep one line per shot in shots.md with the spoken phrase, stressed word time, anticipation, contact frame, camera move, effect peak and exit pose. At 30 fps each 0.1s is three frames.

| Reference seconds | What to stage | Example for a bubble |
|---|---|---|
| 0–4.62 | Familiar action gets interrupted within two seconds | A child sees a second sun in a bubble |
| 4.62–11.1 | Sudden change of scale | Dive into one colored band, carry the reflected window through the cut |
| 11.1–18.3 | Introduce the mechanism, accelerate | Split a light pulse at the two surfaces and follow both paths |
| 18.3–24.18 | First irreversible change | Rejoin the pulses and cancel one color |
| 24.18–30.67 | Pull out to explain the whole | A draining droplet changes the path difference |
| 30.67–33.8 | Show the trigger close up | The thinning front outruns a reflection |
| 33.8–40.09 | Consequences arrive in waves | The colors race down the curved surface |
| 40.09–45.04 | Reduce movement and sound | A dark patch grows at the top |
| 45.04–49 | Pay off the opening | The bubble bursts and only the window remains |

Within each shot stage two or three distinct changes. At least one must alter the subject's state. A camera drift alone cannot carry an explanation. Track a single feature through each scale jump. Budget time for a facial reaction, a foreground pass, a cutaway, a fast physical event with secondary motion, and a quieter return where relevant. Vary shot lengths. Avoid a sequence of centered icons, constant zooms or slide transitions.

## Score and effects

Run `node mix.cjs` after editing production.json. It reads voice.wav and writes production.wav. The built-in score follows the shot changes, adds percussion at impact, then thins out at resolve. Adjust bpm, chord voicings and rhythm for the topic. Prefer licensed studio tracks for the closest finish. Drop a full music.wav into the project. Set musicStart to the source offset where the main swell will hit the first big action. Set musicReturn to a quieter source offset for a 1.4s crossfade at resolve, or null for continuous playback. Example for a long recording with a downbeat at 72.30s and a quiet section at 132s: musicStart 54, impact 18.30, resolve 40, musicReturn 132, swell 45.8. Keep enough audio after each offset.

Each effects row is [name, timeline start, source in, source out, gain dB, fade in, fade out]. Drop cleared clips at sfx/name.wav, including new names. Match source trims and gains to each file. The six supplied names have procedural fallbacks. Shift each cue until the transient lands on the contact frame. The original first boom began at 17.97 for an impact at 18.30. The riser ended just before it. The later fracture used a low hit and a separate high crack. Replace these with subject-specific details where appropriate. Remove unmotivated effects. Check the mixer log for unintended fallbacks.

The mixer measures speech and score level, ducks with 50 ms lookahead, dips the score for 140 ms before impact and raises it at swell. Review production.wav in Studio.html against the picture, then rebuild the mix after any changes. For an already mastered full soundtrack use --audio finished.wav instead. Match duration within 50 ms.

## Approval pass

Watch the full proof with audio at normal speed. Check the first two seconds, every reveal, every effect peak, the quiet passage and the final frame. Check once on a phone-sized view and once in mono. If a visual leads or trails a stressed word by more than a few frames, fix the timing or document why. Rework confusing or sparse shots. Compare the opening, middle and payoff to the desk benchmark. A short motion study is never the delivery.

Measure the exported MP4 with `ffmpeg -i out/custom-render.mp4 -af loudnorm=print_format=json -f null -`. Aim near −15 LUFS integrated with true peak below −1 dBTP. Listen for pumping, clipped endings, distracting loops and masked syllables, especially over impacts. Adjust gains and remaster when needed. If playback or listening is unavailable, report exactly what remains unchecked.
