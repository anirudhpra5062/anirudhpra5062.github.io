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
      "A 3D battle royale with 99 cute pill-shaped fighters, buildings to loot, hazards and a shrinking safe zone. Play Solo or Duos, and party up with friends with voice chat.",
    tags: ["3D", "Battle Royale", "Solo & Duos", "Party + Voice"],
    thumbnail: "images/capsule-royale.jpg?v=3",
    folder: "capsule-royale",
    featured: true,
  },
  {
    title: "Capsule Undead",
    description:
      "An epic 3D co-op zombie survival game for 1 to 4 players. Hold the last castle courtyard, rebuild it with Kingdom Points, push out chapter by chapter as the kingdom burns, beat five raid bosses for wonder weapons, and climb Dragon's Peak to escape.",
    tags: ["3D", "Survival", "Co-op 1-4", "Party + Voice"],
    thumbnail: "images/capsule-undead.jpg?v=2",
    folder: "capsule-undead",
  },
  {
    title: "Capsule Catastrophe",
    description:
      "A 3D co-op escape for 1 to 8 players. A tsunami is about to hit a luxury coastal resort: restore power, solve your way up through the flooding hotel, call the coastguard and get everyone onto the rescue helicopter before the building falls.",
    tags: ["3D", "Co-op 1-8", "Escape Puzzle", "Party + Voice"],
    thumbnail: "images/capsule-catastrophe.jpg",
    folder: "capsule-catastrophe",
  },
  {
    title: "Capsule: Origins",
    description:
      "A 3D open-world superhero origin story. Live an ordinary life in Halden Bay as an 18-year-old capsule, until the sky breaks open. Every new life secretly rolls a different origin, with its own powers, allies and villain. Powers grow by use, witnesses film you, and your choices shape the city.",
    tags: ["3D", "Open World", "Superhero RPG", "Single-player"],
    thumbnail: "images/capsule-origins.jpg",
    folder: "capsule-origins",
  },
];
