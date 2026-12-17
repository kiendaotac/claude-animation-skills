# Animation engine

All coordinates are in a 1920 × 1080 stage. One second is 30 frames. The screen center is (960, 540). Angles use radians. Edit episode.js, then reload Studio.html and select the third film. Keep new drawings in episode.js or load additional files in both Studio.html and render.cjs.

## Authoring contract

```js
films.custom = {
  title: 'New episode', duration: 14,
  shots: [[0, 'Encounter', encounter], [5.2, 'Inside', inside], [11, 'Return', payoff]],
  blur: [[4.8, 5.6], [10.7, 11.44]],
  cues: [[.6, 'ping'], [5.2, 'sweep'], [11.1, 'hit']]
}
```

Define all three functions. Each takes `(t, seconds, u)`. The first is film time, the second is time since this shot started, and the last runs from zero to one. The shot list starts at zero and increases strictly. Choose a duration in whole frames. Store geometry and colors in the episode, with the concept and timing in named constants. The example above is a schema, not a full episode.

The bundled `custom` entry initially draws the firefly film. Replace its scene callbacks before delivering any new topic. Use a self-contained drawing function for each new shot. Do not edit the desk timeline to stretch it across a new voiceover. The original functions contain absolute-time choreography.

- **main.js** contains the global drawing context `c`, `save(x,y,rotation,scaleX,scaleY)`, `end()`, `fade(alpha)`, `dot(x,y,r,color,verticalRadius,angle)`, `ring`, `poly([x,y,...],color,strokeWidth)`, `path(svgPath,color,strokeWidth)`, `grad(x1,y1,x2,y2,...colors)`, `glow(x,y,r,hex,opacity)` and `text(string,x,baseline,size,color,align,weight,font)`. Supply six-digit hex for glow. A missing stroke width fills the shape. Pair each save with end. The root already applies grain once.
- `S(start,end,t)` smoothly interpolates from zero to one. Reversing the endpoints reverses the ease. `ramp(t,inStart,inEnd,outStart,outEnd)` holds between two fades. `mix(a,b,u)` interpolates values. `rnd(integerSeed)` returns a seeded random function. Derive particle states from time and seed so seeking never changes a frame.
- `space(t,drift,zoom)`, `ball(type,x,y,r,rotation,tilt)`, `asteroid(x,y,r,angle,seed,palette)` and `singularity(x,y,r,t)` illustrate projection and object depth. Sphere types 0, 1, 2 use Earth, rocky and striped maps. The land coordinates in coastlines.js derive from Natural Earth. Avoid loading the entire coordinate file into the agent context.
- **room.js** contains the pose rig and props. Reuse arm, hand and eye logic with your own design. **world.js** demonstrates matching an anchor across a camera change. **end.js** sorts orbital objects by depth. **eclipse.js** shows how a second story uses the same tools and its own drawings. **episode.js** demonstrates a third subject using a hand-built insect rig and layered landscape.
- **timeline.js** composites samples in fast motion windows. **sound.cjs** creates a proof-only cue bed from scratch. Use ping, sweep or hit only where motivated. **render.cjs** renders every frame in a headless browser and checks metadata after encoding. Proof mode renders at half resolution with one temporal sample. Final mode renders at full size with three samples during blur windows.

## Render controls

`node render.cjs render custom --from 2.5 --to 6.5 --name camera-test --audio mix.wav` makes a full-resolution range. Times are in seconds relative to the full film, start inclusive and end exclusive. Use a full-length soundtrack even for a range. Final masters must match picture duration. Files are written under out. The browser audio picker affects preview only.

`node review.cjs out/camera-test.mp4 1.8` extracts adjacent frames near 1.8 seconds into the exported range. Omit the time for a 20-frame overview and checks for black or frozen footage. Review output duration and listen, especially around cuts.

Use production.md for final voice, music and effects.
