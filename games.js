/*
  ================================================================
  THE GAME LIST
  ================================================================
  To add a new game:
    1. Make a folder:      games/your-game-name/
    2. Put your game in:   games/your-game-name/index.html
    3. Add a thumbnail to: images/your-game-name.jpg (or .png / .svg)
    4. Copy one of the blocks below, paste it where it belongs in time, and edit it.
  Only title, description, tags, thumbnail and folder are needed.

  Fields:
    title       – the name shown on the card
    description – one short sentence
    tags        – any labels you like, e.g. "3D", "Multiplayer"
    thumbnail   – path to the image (relative to the site root)
    folder      – the folder name inside games/
    featured    – (optional) true puts this game on the main Play button
    status      – (optional) "coming-soon" shows an "In development" badge
                  instead of a Play button, so it can't be opened yet

  Extra fields for a full cinematic page (all optional):
    key      – short name; also the file names in media/ (key-trailer.mp4,
               key-loop.mp4, key-1.jpg to key-5.jpg, key-key.webp)
    page     – the game's own page on this site
    age      – which age of the 3D background it uses, 0 (oldest) to 4
    color    – accent colour
    line     – the big line on its page
    features – [title, text, picture number]
    facts    – (optional) [label, text] rows for its page
    shots    – what pictures 1 to 5 show
    era, when, year, lore, relic, aside – its place on the home page timeline.
               The list is in the order it happened, oldest first.
    loop, trailer – set to false while there is no video yet
  ================================================================
*/
const GAMES = [
  {
    title: "Capsule Castaway",
    description: "Escape a mysterious island where every choice matters.",
    tags: ["Open-World Survival", "Co-op 1-8", "Party + Voice"],
    thumbnail: "images/capsule-castaway.jpg",
    folder: "capsule-castaway",
    featured: true,
    key: "castaway", page: "castaway.html", age: 0, color: "#35d6c4",
    era: "Age of Discovery", when: "About 1,000 years ago", year: 1000,
    lore: "Capsule explorers cross an empty sea and find an island nobody has drawn. There are temples on it already, and cities, and lamps still burning. Whoever built them had gone long before the first boat landed.",
    relic: "The explorers find a black stone on the cliff. It is warm, and it hums.",
    aside: "The island does not keep to one century. It drifts through the years the way it drifts through the water, so people from every later age still wash up on it.",
    line: "The ship is gone. The island is awake.",
    features: [
      ["An island worth getting lost on", "Flower fields, redwoods, singing dunes, a crystal mountain and stones that float. Climb to the snow, glide off the cliffs, or go down to the city under it all.", 2],
      ["Somebody was here before you", "More than 800 small things are hidden out there: buried treasure, journals, secret treehouses, murals and puzzle shrines. Nothing on the map tells you where until you go and look.", 6],
      ["The island keeps going without you", "Pirate camps grow when you ignore them. The stranger you robbed remembers. Follow the smoke: every few days something new turns up, and nothing marks it on the map.", 1],
      ["Make yourself at home", "Start with driftwood and a sharp stone. End with a castle, a raft town, a tree deck or a glass dome on the sea floor, and a tame panther to share it with.", 4],
      ["Eleven legends are still here", "The Kraken holds the ship graveyard. Something older guards the temple, and three lost peoples left somebody on watch. Beat one and it leaves you a new way to cross the island.", 3],
      ["Seven ways home", "Fix a cargo ship, a seaplane or a very old gate. Lash together a raft, call for rescue, or stay and find out what the island is. The seventh is a secret.", 5],
    ],
    facts: [
      ["Players", "1 to 8, online co-op with voice chat"],
      ["Genre", "Open-world survival adventure"],
      ["World", "65 named regions and 24 caves, from coral reefs and snow peaks to a whole world underground. Four of the islands hide in the fog"],
      ["Survival", "Build shelters, craft tools, farm, fish, hunt and live through the weather"],
      ["Adventure", "Hidden secrets, legendary bosses and the island's own mystery"],
      ["Escape", "Build your own way home, with a different ending for each"],
    ],
    shots: ["Evening over the Thousand Flower Field", "The Unmoored, where the stones float", "The Kraken in the ship graveyard", "A camp on the beach at dusk", "The long raft sets out for home", "Castle Verdance, slowly being taken back"],
  },
  {
    title: "Capsule Chronicles",
    description: "The story of the first sailors, the first kingdom and the first dragons. It is not playable yet.",
    tags: ["Coming soon"],
    thumbnail: "media/chronicles-1.jpg",
    folder: "capsule-chronicles",
    status: "coming-soon",
    key: "chronicles", page: "chronicles.html", age: 1, color: "#ffd98a", loop: false, trailer: false,
    era: "Age of Kingdoms", when: "About 700 years ago", year: 700,
    lore: "The capsules leave the island and take its relics with them. Villages become harbors and harbors become kingdoms. Somebody climbs a mountain and finds out that dragons are real. On one green hill, the first stones of Dragonspire go down.",
    relic: "They build the kingdom around the stone. It is easier than moving it.",
    line: "Before the crown, somebody had to build the castle.",
    features: [
      ["The sea is full of sails", "Every family that leaves the island picks a different direction. Trade routes are only the paths where enough of them met.", 1],
      ["Dragonspire, unfinished", "The great castle starts as three towers, a crane and an argument about stairs.", 2],
      ["Older than all of it", "The relics came with them from the island. They light lamps, turn mills and worry the people who look at them too long.", 3],
    ],
    shots: ["The fleet comes into the harbor below Dragonspire", "The first towers, still in scaffolding", "The black stone above the bay"],
  },
  {
    title: "Capsule Royale",
    description: "Ninety-nine capsules drop into the kingdom of Dragonspire, back when it still stood. One leaves with the crown.",
    tags: ["Battle Royale", "Solo & Duos", "Party + Voice"],
    thumbnail: "images/capsule-royale.jpg?v=3",
    folder: "capsule-royale",
    key: "royale", page: "royale.html", age: 2, color: "#ffc24a",
    era: "Age of Champions", when: "About 650 years ago", year: 650,
    lore: "Dragonspire is at its height. Every spring ninety-nine champions drop from a dragon's back, and the last one standing keeps the peace for a year. Under the streets, the miners have started to hear something.",
    relic: "Champions touch the stone for luck before they jump.",
    line: "99 drop in. One wears the crown.",
    features: [
      ["Watch the sky", "A dragon carries you in, and it isn't the only one up there. Meteors, portals, caravans and world bosses turn up in the middle of a match.", 1],
      ["Two maps, two moods", "Fight through Dragonspire at dusk, or drop into Winter Wonderland under the northern lights.", 3],
      ["There's a way down", "Old mines, a sunken keep and a temple older than the kingdom run under the map. Vaults are down there. So is whoever got there first.", 5],
    ],
    shots: ["The dragon circles Dragonspire Castle", "A knight and two wizards wait for the storm", "The Ice Castle in Winter Wonderland", "A village built around the great tree", "The village market at dusk"],
  },
  {
    title: "Capsule Undead",
    description: "The night Dragonspire fell. Hold the last castle with up to three friends, and rebuild it before the dead come back.",
    tags: ["Survival", "Co-op 1-4", "Party + Voice"],
    thumbnail: "images/capsule-undead.jpg?v=2",
    folder: "capsule-undead",
    key: "undead", page: "undead.html", age: 3, color: "#5dffa6",
    era: "Age of Darkness", when: "The date is lost", year: 0,
    lore: "One page of a forbidden book is read aloud, and the graves open. Vorgath, who carried the champions, dies on the north wall and gets up again with green fire in his eyes. The bells ring until there is nobody left to ring them.",
    relic: "The mark on the stone turns green. Nobody dares to touch it now.",
    line: "The kingdom fell. Hold what's left.",
    features: [
      ["Hold the gate", "The dead push in district by district. Garrisons, towers and wonder weapons push back.", 1],
      ["Rebuild by day", "Whatever stands at dawn is yours to repair. Raise walls, arm the towers and choose what the kingdom can spare.", 4],
      ["Something opened the sky", "A cult is reading from the wrong book. Stop their rituals, beat five raid bosses, then climb Dragon's Peak.", 3],
    ],
    shots: ["The dead reach the castle gate", "The cathedral burns", "The rift opens over the kingdom", "A wizard holds the rampart", "Dragonspire on its last evening"],
  },
  {
    title: "Capsule: Origins",
    description: "Live an ordinary life in Halden Bay until the sky breaks open. Then decide what kind of hero the city gets.",
    tags: ["Open World", "Superhero RPG", "Solo or 2 players"],
    thumbnail: "images/capsule-origins.jpg",
    folder: "capsule-origins",
    key: "origins", page: "origins.html", age: 4, color: "#ff8fd0",
    era: "Modern Era", when: "Today", year: 0,
    lore: "Centuries later there is a city where the kingdom was. What is left of Dragonspire is a school trip now: one broken tower with a fence around it. Then the sky opens, in the same place it always has.",
    relic: "The stone is on a hill above the bay. Some nights, people say, it hums.",
    line: "Every legend begins ordinary.",
    features: [
      ["The sky opens on a Wednesday", "Class, a job, a friend's birthday. Then the Event. Every life rolls a different origin and different powers.", 2],
      ["The city remembers", "Every neighborhood makes up its own mind about you. Be trusted and people wave. Be feared and the shutters come down.", 1],
      ["Villains with plans", "They rob, recruit and steal power whether you show up or not. Jail them, let them go, or win them over.", 3],
    ],
    shots: ["First flight over downtown", "The Event tears open the sky", "Patrol above the bay", "Sunset behind the stadium", "The Dragonspire Ruins, centuries later"],
  },
];
