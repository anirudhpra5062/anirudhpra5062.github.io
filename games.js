/*
  ================================================================
  THE GAME LIST
  ================================================================
  To add a new game:
    1. Make a folder:      games/your-game-name/
    2. Put your game in:   games/your-game-name/index.html
    3. Add a thumbnail to: images/your-game-name.jpg (or .png / .svg)
    4. Copy one of the blocks below, paste it at the end, and edit it.

  Fields:
    title       – the name shown on the card
    description – one short sentence
    tags        – any labels you like, e.g. "3D", "Multiplayer"
    thumbnail   – path to the image (relative to the site root)
    folder      – the folder name inside games/
    featured    – (optional) true shows the game as the big card at the top
    status      – (optional) "coming-soon" shows an "In development" badge
                  instead of a Play button, so it can't be opened yet
  ================================================================
*/
const GAMES = [
  {
    title: "Capsule Royale",
    description:
      "A 3D battle royale with 99 cute pill-shaped fighters, buildings to loot, hazards and a shrinking safe zone. Play Solo or Duos, party up with friends with voice chat, or team up against endless waves of the dead in Zombie Survival.",
    tags: ["3D", "Battle Royale", "Zombie Survival", "Party + Voice"],
    thumbnail: "images/capsule-royale.jpg?v=3",
    folder: "capsule-royale",
    featured: true,
  },
  {
    title: "Capsule Clash",
    description:
      "A competitive 3D 1v1 MOBA: pick a capsule hero, fight beside your minions, buy upgrades and destroy the enemy Core. Currently in active development.",
    tags: ["3D", "MOBA", "1v1", "Multiplayer"],
    thumbnail: "images/capsule-clash.jpg?v=2",
    folder: "capsule-clash",
    status: "coming-soon",
  },
];
