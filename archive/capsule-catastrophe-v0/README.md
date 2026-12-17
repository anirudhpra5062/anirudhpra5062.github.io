# Capsule Catastrophe

A 3D co-op escape game for 1 to 8 players. A disaster is minutes away. Solve the puzzles, restore the power, fuel the ride, free the survivors and get out before the clock hits zero.

## A match
- **Random place**: Harbor City, Paradise Island, Frostpeak Ski Resort or Helix Research Facility.
- **Random disaster**: tsunami, tornado, volcanic eruption, blizzard, earthquake, meteor storm or hurricane.
- **Intensity**: Mild, Severe or Catastrophic. This sets the time to impact, the time to total destruction and how often things go wrong.
- **Three ways out** (of the four each map has), each a chain of jobs placed at random: helicopter, boat, metro, convoy, bunker, cable car, train, smugglers' tunnel, snowcat.
- When every job for a way out is done, the ride comes. Board it (E). It leaves when everyone still alive is aboard, after two minutes, or when one person chooses to leave without the others.

## Jobs
- **Puzzles**: breaker grid, pipes, keypad (the code is on 4 notes hidden around the map and shared with the team), wires, radio tuning, sequence (gears, temple mechanisms) and pressure valve.
- **Carry jobs**: fuel cans, the checkpoint keycard, and planks to rebuild a fallen bridge.
- **Teamwork**: valve pairs in two buildings that must be turned within 5 s of each other (solo players get 40 s). Rubble, stuck doors, blast doors and freeing survivors all go faster with more hands.
- **Tools**: crowbar (cracked walls, doors, rubble), extinguisher (fires), medkit (heal, instant revive, saves you once), wrench (twice as fast).

## Disasters
- **Tsunami**: the sea pulls back, a wave sweeps the map, then the water rises floor by floor, with more surges on top.
- **Hurricane**: wind that pushes you outdoors, flying debris, rain, a storm surge and power cuts.
- **Tornado**: a funnel roams the map, pulls and lifts you, and flings debris. Shelter under a roof. A second funnel can form.
- **Volcano**: lava spreads over the ground. Lava bombs fall, ash closes in, bridges give way.
- **Blizzard**: a whiteout, cold outdoors (warm up inside or by a fire), frozen doors, and the generators fail.
- **Earthquake**: the main shock, then aftershocks. Stairs collapse, walls crack open into new routes, lifts jam, bridges fall.
- **Meteor storm**: impacts with warning rings, explosions that open walls, and fires that spread.
- **Events on every disaster**: power failures (lights and lifts out, plus an emergency generator to restart), fires, explosions, sealed doors, jammed lifts, collapsing stairs, fallen bridges, a crashing rescue helicopter.

## Multiplayer
- The party leader runs the world and sends an event log. Members send their actions and positions.
- Up to 8 players, with optional voice chat (open mic or push to talk on V).

## Files
- `core.js`: renderer, physics, water, characters, particles, weather, sound and camera.
- `maps.js`: the four maps and the building kit.
- `puzzles.js`: the puzzle panels.
- `disasters.js`: the disasters and their events.
- `game.js`: match setup, routes, items, survivors, network sync, HUD and screens.
- `party.js` / `voice.js`: the party connection and voice chat.

## Controls
WASD move · mouse look · Shift run · Space jump/swim up · E use (hold for work) · Q drop · H heal · F torch · Tab map · V push to talk · Esc pause.

Add `?dev` to the URL for testing. `CC.G.start(cfg)` starts a match directly.
