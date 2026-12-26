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
      "A 3D battle royale for 99 pill-shaped champions in the kingdom of Dragonspire, back when it still stood. Loot buildings and vaults, watch the sky for the dragon, and outlast the storm. Solo or Duos, with voice chat for your party.",
    tags: ["3D", "Battle Royale", "Solo & Duos", "Party + Voice"],
    thumbnail: "images/capsule-royale.jpg?v=3",
    folder: "capsule-royale",
  },
  {
    title: "Capsule Undead",
    description:
      "The night Dragonspire fell. A co-op survival game for 1 to 4 players: hold the last castle, rebuild it between nights, stop the cult's rituals, beat five raid bosses, and climb Dragon's Peak to say goodbye to an old friend.",
    tags: ["3D", "Survival", "Co-op 1-4", "Party + Voice"],
    thumbnail: "images/capsule-undead.jpg?v=2",
    folder: "capsule-undead",
  },
  {
    title: "Capsule Catastrophe",
    description:
      "A tsunami is about to hit a luxury resort built on very old stone. Solve your way through the flooding hotel, find the four people left behind, and get out by helicopter, boat, zip line, gantry or storm drain. 1 to 8 players, 15 endings, never the same night twice.",
    tags: ["3D", "Co-op 1-8", "Escape Puzzle", "Party + Voice"],
    thumbnail: "images/capsule-catastrophe.jpg",
    folder: "capsule-catastrophe",
  },
  {
    title: "Capsule: Origins",
    description:
      "An open-world superhero origin story. Live an ordinary life in Halden Bay until the sky breaks open. Every life rolls a different origin, every neighborhood makes up its own mind about you, and the villains get on with their plans whether you show up or not.",
    tags: ["3D", "Open World", "Superhero RPG", "Solo or 2 players"],
    thumbnail: "images/capsule-origins.jpg",
    folder: "capsule-origins",
    featured: true,
  },
];
