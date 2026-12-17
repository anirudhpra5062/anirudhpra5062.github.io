# Capsule Undead: The Eternal Kingdom

A 3D co-op zombie survival game in the browser for 1 to 4 players. The kingdom fell in a single night. Hold out as long as you can, then find a way out.

## Play
Open `index.html` in a web browser (Chrome, Edge, Firefox or Safari). An internet connection is needed the first time it loads, for the 3D library and fonts. Party up with friends from the lobby (party invites and voice chat need an internet connection).

## How it works
- Pick a difficulty: Normal, Hard (+25% points) or Nightmare (+50% points).
- You start in the castle courtyard, the last safe haven: a bonfire, chapel, barracks, great hall, forge, merchant, fortune well, training yard, ballista bastions and soldiers on the walls (who fall one by one as the nights go on).
- Kill zombies for points. Spend them on gates, weapons chalked on the walls, perk shrines, the Mystery Chest and the Forge.
- Chapters: districts stay sealed by the dark until a set round, from the Outer Courtyard and the Castle Gate (lower it with two winches) out to the Royal Palace and Dragon's Peak.
- Kingdom Points: surviving rounds, objectives, new chapters, bosses and secrets earn the party Kingdom Points. Spend them at the War Table on 12 upgrades you can see in the castle: walls, gates, barricades, fountains, merchant, faster crafting, beacons, watch tower archers, armoury, bridges, a stronger forge and a magic ward.
- The kingdom falls apart: a gatehouse collapses, the market burns, the cemetery rises, lightning brings down towers, the bridge to Dragon's Peak falls, demon portals open, plus fog, heavy rain, Blood Moons, dragon flyovers and more. Each run picks when.
- Eight wonder weapons: Dragonfire Greatbow, Phoenix Staff, Storm Hammer, Holy Crossbow, Frost Cannon, Soul Lantern, Sunblade and Necromancer's Tome.
- Raid bosses every 7 rounds, in a random order: the Executioner, the Plague King, the Lich King, the Ancient Golem and the Spider Queen. Each has a cinematic intro, three phases, a weak spot, arena attacks, summons and its own music.
- Objectives: restore the power, repair the ballistae, ring the bell, wake the crystals, lower the great gate, light the beacons, defend the cathedral, seal the demon portals, and more.
- The ending: survive round 30, take the Dragon Key to the Dragon Shrine, climb to Dragon's Peak, slay the Undead Dragon King, wake the portal, hold the summit and escape before the mountain falls.
- Sixteen secrets, saved in your browser: hidden rooms, puzzles, a golden zombie, a hooded peddler, a developer's loft and a secret ending.
- Earn titles, calling cards, weapon skins and Undead capsule skins by playing. Nothing is for sale. Your best nights go in the Hall of Survivors.

## The opening
Every new game opens with a short film of how the Eternal Kingdom fell: the sunset, the storm, the rift over Dragon's Peak, the dead rising, the last stand at the walls and the Undead Dragon taking the throne tower. Press Space, Escape or Skip Intro to jump straight to the courtyard. Watch Intro on the title screen plays it any time. Win, and a second film plays: the storm breaks, the dragon falls, the sun rises, the survivors come out, the bells ring and the credits roll.

## The war for the kingdom
The kingdom is the main character. The panel on the left shows the time of night, how much of the kingdom still stands, and the garrison.
- **Soldiers fight beside you, and die.** 80 at sunset. Upgrade them at the War Table: Archers → Crossbowmen → Elite Rangers, Knights → Paladins (they heal you) → Dragon Knights (they breathe fire), Blacksmith → Master → Legendary Smith.
- **Sieges** on rounds 6, 12, 18 and 24: a battering ram, ladders the dead climb, plague catapults, skeleton archers and brutes at one gate. On 18 and 24 two gates are attacked at once and you choose which to hold. If a gate breaks, the dead pour in; repair it between rounds (hold E, 300).
- **King Aldric** is wounded but alive. Stand near him for +15% damage. On round 25 he walks out of the South Gate to save his people.
- **Districts fall** if you ignore them: the Marketplace (villagers, by round 9) takes the shop with it, the Barracks (ballistae, round 11) take 20 soldiers, the Library (crystals, round 13) burns with its shrine. The panel warns you two rounds before.
- **Fire** spreads between buildings, rain puts it out, and smoke closes in. The night runs from sunset to dawn; the power runes can go dark.
- **Champions of the dead:** the Executioner Captain, the Dark Knight, the Necromancer Apprentice, the Giant Wolf and the Spider Queen Hatchling. Zombies grow armour (round 8), mutate (16) and turn into nightmares (25); some retreat, scream for the horde or climb the walls.
- **The dragon** attacks the castle on round 30, flees to the peak, tears down the bridge, and is finished on the summit.
- **One legendary artifact** per match (the King's Crown, the Dragon Egg, the Holy Grail, the Ancient Banner or Excalibur), a hidden cache in a different house every night, and a travelling merchant who stays two minutes.
- **Grades** from S to D at the end. Escape once to unlock the seasons: Winter, Autumn, Spring and Halloween.


## The guide
The top of the screen always shows one objective, with a yellow diamond (or an arrow at the edge of the screen) pointing to it. If it's behind a gate you haven't opened, it tells you which gate to buy first. Press J for the whole roadmap and G for the briefing. Zombies have a red ring under their feet; friendly soldiers and villagers have a blue Ally tag.

## Controls
- WASD: move · Mouse: look and aim (click the game first) · Click: shoot
- R: reload · Q: swap weapons · E: buy, open, use, and hold to revive a friend
- Space: jump · Shift: dash · M: big map · Z: ping · Esc: pause and settings

## Files
`index.html` is the engine (shared roots with Capsule Royale), `kingdom.js` the building kit, `zmap.js` the Eternal Kingdom map, `court.js` the courtyard and Dragon's Peak, `zombies.js` the survival game, `guide.js` the one-objective-at-a-time guide, `intro.js` the opening film and its score, `war.js` the war for the kingdom (sieges, soldiers, the King, fire, night, champions, artifacts, grades, seasons), `outro.js` the ending film, `siege.js` chapters, upgrades, events, wonder weapons, raid bosses, secrets and the ending, `party.js` and `voice.js` the party and voice chat.
