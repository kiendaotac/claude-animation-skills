---
name: kutzergast
description: Create and render original 2.5D animated science explainers, what-if shorts and visual documentaries with Finn’s narrated V6 Canvas studio. Use for the kutzergast skill, Finn’s animation kit, narrated vector videos, Kurzgesagt-style depth, the One Millimeter demo, or adapting a science idea into a finished MP4 with editable source.
---

# kutzergast · Finn V6

Use the included renderer to produce a film. When the request is for a new topic, design new shots and draw the subject in code. The desk, eclipse and firefly films are working examples. Keep them available for comparison. Never pass off any sample as a new episode.

## First run

Resolve paths relative to this SKILL.md. From the skill folder, create a fresh project in a writable workspace. Replace the sample destination with the chosen project path.

```sh
node scripts/create.cjs /path/to/new-project
cd /path/to/new-project
npm ci --ignore-scripts
node render.cjs check desk
node render.cjs frames desk 2.8 7.2 19.7 27.5 37.6 46.7
```

The studio uses Node 22.12+, FFmpeg including ffprobe and libx264, plus Chrome or Chromium. Set CHROME to the browser executable if detection fails. Open Studio.html directly to inspect the examples without installing dependencies. The dropdown switches films. Scrub or step with arrow keys. Real-time preview can skip frames. Rendered video samples every frame.

## Direct a new episode

1. Read [the production guide](references/direction.md). Inspect the six rendered desk frames for the target level of craft. The detailed drawings, acting, illumination and camera choices set the bar. A generic title template will miss it.
2. Identify what changes, why it changes and what makes the result surprising. Check the premise and any numbers against credible evidence when relevant. Distinguish a hypothetical scenario from an established prediction. Use original characters, scripts and imagery.
3. Read [production](references/production.md) before drawing. Default to a complete 49-second narrated episode, unless the brief specifies otherwise. Write script.txt, record or import an authorized take with voice.cjs, then time the action to that exact performance. If voice is unavailable flag the missing take. Never present an effects-only test as a film.
4. Replace the custom sample using [the engine guide](references/engine.md). The desk film is the production benchmark. The other two are motion studies only. Build shots.md, episode.js and production.json together. Adapt the nine-beat reference to the topic and actual words. Design a distinct visual world, layered physical motion and an opening prop that returns changed. Use the music and effects workflow in production.md.
5. Review the full audio proof and fix weak sections before the final export. Respect explicit requests for silent films or partial tests. Use proof mode for quick sketches.

## Export

After preparing voice.wav and the timed edit, run these in the created project.

```sh
node mix.cjs
node render.cjs frames custom
node render.cjs proof custom --audio production.wav
node review.cjs out/custom-proof.mp4
node render.cjs render custom
node review.cjs out/custom-render.mp4
```

Final rendering expects production.wav and matching shot times. For a pre-mixed local master pass --audio finished.wav to both exports and skip mix.cjs. Proofs without an explicit track use scratch cues. Use a new --name for revisions, or --replace for regenerable exports. Run the approval pass in production.md. Deliver the checked 1080p MP4, script, shot sheet, audio credits and editable project. Exclude node_modules, secrets and materials without redistribution rights. Identify generated audio and any unverified details.
