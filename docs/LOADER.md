# Loading screen

A 3D knowledge network in the shape of the Trivuz mark. Preview for admins: `/admin/loader`.

## Files
- `lib/network.ts`: node positions traced from the supplied mark, connections, 8 morph states, timing and quality rules. Tested in `tests/network.test.ts`.
- `ui/loader/engine.ts`: WebGL2 renderer (two instanced draw calls, additive light, no textures, no post-processing).
- `ui/loader/NetworkMark.tsx`: the still mark as SVG (server-rendered first paint, reduced motion, no WebGL).
- `ui/loader/TrivuzLoader.tsx`: `NetworkScene`, `CompactLoader`, `TransitionLoader`.
- `ui/loader/Boot.tsx`: full screen with loading, ready, error and retry states.

## Behaviour
- First screen after opening the app: full screen until the profile has loaded, then a 0.4 s fade. No minimum display time, no percentage.
- Later screens: a small mark that appears only if loading takes over 0.25 s.
- After 7 s it says it is still loading and offers offline practice.
- Motion: corners, then sides, hubs and small nodes; then states blend, returning to the resting mark every third one. Pulses travel along real connections; every 9.5 s a wave starts at all three corners.
- Quality: low, balanced, high chosen from the device, stepped down once measured frames exceed 24 ms. Stops while the tab is hidden.

## Decisions that differ from the brief
- No Three.js: the loader would have to download the library before it could show. The hand-written renderer needs none.
- Compact and between-screens modes use SVG and CSS, because browsers limit the number of WebGL contexts.
- The reference video shows a brain; only its motion language (growth from darkness, fine filaments) was used.
- The wordmark is set as text; the decorative lettering in the reference image was not redrawn.

## Not verified
Real phones (especially mid-range Android), real GPU frame rate, battery use, WebGL context loss on a device.

## Ideas for later
Show the network lighting up by subjects studied; a match-found animation where two corners connect; a vector master of the mark from the designer.
