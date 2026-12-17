# Capsule Catastrophe: Tsunami (v1)

A co-op escape game for 1 to 8 players. A tsunami hits the Azure Cove resort; the team restores backup power, works up through the flooding hotel and escapes by rescue helicopter. A first run takes about 30 minutes.

The previous prototype is archived in `archive/capsule-catastrophe-v0/`.

## Layout
- `src/engine/`: renderer and loop (`core`), input, collision and props (`physics`), synthesised audio, procedural textures (`materials`), merged-geometry builder (`kit`)
- `src/world/`: the hotel (`hotel` plus one file per floor, `roof`, `site`), furniture library, water and weather/lighting
- `src/game/`: match rules and puzzles (`scenario`), disasters registry (`disasters/`, tsunami only for now), world sync, player, interaction, other actors (avatars, helicopter, CCTV), networking
- `src/ui/`: HUD and the puzzle panels

Water levels are pure functions of the match clock, so only the host's match state is sent over the network.
To add a disaster, add a module to `src/game/disasters/` with the same shape as `tsunami.js`.
