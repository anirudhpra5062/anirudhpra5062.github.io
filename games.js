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
    status      – (optional) "coming-soon" keeps it as a chapter of the story only:
                  no Play button, no page and no card at the top of the site

  Extra fields for a full cinematic page (all optional):
    key      – short name; also the file names in media/ (key-trailer.mp4,
               key-loop.mp4, key-1.jpg to key-5.jpg, key-key.webp,
               poster-key.webp and poster-key-hero.webp, the two
               layers of the home page poster; the trailer plays on it)
    page     – the game's own page on this site
    age      – which age of the 3D background it uses, 0 (oldest) to 6
    color    – accent colour
    line     – the big line on its page
    features – [title, text, picture number]
    facts    – (optional) [label, text] rows for its page
    shots    – what pictures 1 to 5 show
    era, when, year, lore, relic, aside – its place on the home page timeline.
               The list is in the order it happened, oldest first.
    gap, valley – (optional) what the year counter says on the way to this age, and
               the line under the title when the valley shows it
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
    title: "Capsule: Rise",
    description: "From nameless prisoner to Emperor. Fight your way out of the pits, win a city's heart, and decide what the crown is for.",
    tags: ["Action RPG", "Story", "Single player"],
    thumbnail: "images/capsule-rise.jpg",
    folder: "capsule-rise",
    key: "rise", page: "rise.html", age: 1, color: "#ffd98a",
    era: "Age of Empire", when: "About 800 years ago", year: 800,
    lore: "The explorers' descendants settle the mainland, and their harbor towns grow into one great empire of white marble, straight roads and arenas that hold a whole city. Its crown goes to whoever is born to it, buys it or takes it. Then a prisoner with no name walks out onto the sand, and the crowd stands up.",
    line: "They took your name. Make them chant it.",
    features: [
      ["Every weapon is a different fight", "Ten of them, from gladius and shield to trident, net and twin blades. Block late, step aside, wait for the opening. Swinging wildly gets you carried out.", 1],
      ["The arena fights too", "Floors give way, lions get loose, and the Grand Colosseum floods. Nine arenas, and a crowd that throws you flowers or tells the Emperor you bore them.", 3],
      ["A capital worth getting lost in", "Caelora has fifteen districts, a harbor full of ships and one white palace on the highest hill. The gates up there open as you rise. The first time you see the throne room, you are not the one sitting down.", 2],
      ["They remember you", "Spare a rival and one day they may jump into the arena to save you. Shame one and they will be waiting after dark. Shopkeepers, guards and children talk about what you did.", 5],
      ["Five ways to a crown", "The army, the Senate, the people, your honor or a very careful plan. Then the hard part: years of petitions, wonders, wars and taxes.", 4],
      ["One life, twelve legacies", "Marry, raise children, grow old. In the end the historians get the last word: Liberator, Tyrant, Wise Builder, or something they have to invent for you.", 6],
    ],
    facts: [
      ["Players", "1"],
      ["Genre", "Story-driven action RPG"],
      ["Controls", "Keyboard and mouse, on a computer"],
      ["Arenas", "Nine, from a cellar under a gladiator school to a Colosseum with 100,000 seats"],
      ["The capital", "Fifteen districts, twelve hidden places, and streets that change with the hour"],
      ["War", "Six campaigns, with a shield wall, a charge and archers to command"],
      ["Endings", "Twelve, decided by how you ruled"],
    ],
    shots: ["The end of a duel at the Sun's Judgment", "The High House at sunset", "The Grand Colosseum, flooded in the middle of a fight", "The walk to the throne", "An afternoon in the Imperial Forum", "Festival night in Caelora"],
  },
  {
    title: "Capsule Royale",
    description: "Ninety-nine capsules drop into the kingdom of Dragonspire, back when it still stood. One leaves with the crown.",
    tags: ["Battle Royale", "Solo & Duos", "Party + Voice"],
    thumbnail: "images/capsule-royale.jpg?v=3",
    folder: "capsule-royale",
    key: "royale", page: "royale.html", age: 2, color: "#ff8a6b",
    era: "Age of Champions", when: "About 650 years ago", year: 650,
    lore: "No empire lasts forever. On one green hill in the north, its people start again and build Dragonspire. They remember the arenas, and they make one rule: nobody is born to this crown. Every spring ninety-nine champions drop from a dragon's back, and the last one standing keeps the peace for a year. Under the streets, the miners have started to hear something.",
    relic: "The settlers brought the black stone with them and built the castle around it. Champions touch it for luck before they jump.",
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
    title: "Capsule: Exodus",
    description: "Forty years after the dead, a hundred and forty-two ships sail off the edge of the map. You start as the newest sailor on one of them.",
    tags: ["Story RPG", "Sailing", "Single player"],
    thumbnail: "images/capsule-exodus.jpg",
    folder: "capsule-exodus",
    key: "exodus", page: "exodus.html", age: 4, color: "#7cc8ff",
    era: "Age of Hope", when: "Forty years later", year: 0, gap: "Forty years pass", valley: "The valley, forty years after it fell",
    lore: "The dead are gone. The markets are open again, and children play in the streets, but every city still sleeps behind a wall. Then a ship comes home with fruit nobody can name and a scrap of map with land at the edge of it. The nations build a fleet, fill it with farms and schools and families, and send it to find out.",
    line: "Nobody knows if there is land.",
    features: [
      ["A whole town, under sail", "Farm ships, a school, a hospital, a floating market. When the fleet drops anchor, the bridges go down and you can walk from deck to deck, meet people and stay for the music.", 2],
      ["Find your way by looking", "There is no arrow on the screen. Dark water is deep and pale water is not. Birds fly home at dusk, and one star never moves. Read it wrong and the detour costs weeks of food.", 8],
      ["You are not born a captain", "You start by hauling rope. People trust you because of what you do in storms, at funerals and when the flour runs out. They remember it years later.", 1],
      ["Some water belongs to somebody", "Pay the pirate admiral, talk to her, sneak past her or load the guns. Broadsides and boarding parties are there when talking fails.", 3],
      ["The sea is stranger than the map", "A frozen sea under green light, a forest that floats, a volcano, and something in the storm that has a lot of arms.", 4],
      ["Land is only the start", "If you find it, you build the first town: where the road goes, who gets a roof first, and whether it needs a wall.", 6],
    ],
    facts: [
      ["Players", "1"],
      ["Genre", "Story RPG with sailing, exploration and a town to build"],
      ["Controls", "Keyboard and mouse, on a computer"],
      ["The voyage", "Nine seas, more than two years in the story, and three save slots"],
      ["Your ship", "Eleven upgrades, two bigger hulls and your own colors"],
      ["Your journal", "Draws what you find while you play, and uses the names you give places"],
    ],
    shots: ["The fleet in the evening sun", "Lantern night, with the bridges down", "The Crimson Current does not want visitors", "Northern lights over the Frozen Sea", "The morning somebody whispers “Land”", "The first town, on its first shore", "Something has hold of the ship", "Under the Sleeping Volcano"],
  },
  {
    title: "Capsule: Origins",
    description: "Live an ordinary life in Halden Bay until the sky breaks open. Then decide what kind of hero the city gets.",
    tags: ["Open World", "Superhero RPG", "Solo or 2 players"],
    thumbnail: "images/capsule-origins.jpg",
    folder: "capsule-origins",
    key: "origins", page: "origins.html", age: 5, color: "#ff8fd0",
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
  {
    title: "Capsule: Aftermath",
    description: "The last day of the world was a Wednesday. Come up from the shelter, find out who is still alive, and look for your sister.",
    tags: ["Survival Horror", "Open World", "Single player"],
    thumbnail: "images/capsule-aftermath.jpg",
    folder: "capsule-aftermath",
    key: "aftermath", page: "aftermath.html", age: 6, color: "#f0a848",
    era: "Age of Silence", when: "Decades from now", year: 0, gap: "A few good decades pass", valley: "The valley, after the last day",
    lore: "Nobody remembers who fired first. It took one day. Forty days later a few people climb out of a subway station into a city with no sound in it, and somewhere under the old capital a light is still on. Whoever is down there has kept everything.",
    relic: "The stone is still on its hill, and still warm. Somebody finally finds out what it is.",
    line: "What remains when everything is gone?",
    features: [
      ["Start with an ordinary morning", "Walk your sister to school. Have breakfast. Then the diner's television changes, and you have less than a minute to reach the stairs.", 1],
      ["Afraid of the next door", "There are only a few things out there, and each one hunts in its own way. One hears you. One moves when your torch is off it. Fighting is the worst plan you have.", 3],
      ["Something tall in the rain", "Ash, fog and black rain change where you can go. When the lightning starts, look down the street.", 5],
      ["People, underground", "A hospital that never switched off, a harbor that mends boats, and a town on a subway platform where it is always morning. Bring people home, and build your shelter around them.", 4],
      ["A city that had a life", "A ferris wheel that still turns. A ship with breakfast on the tables. Papers and tapes tell you who was here, and six older ages left something behind too.", 6],
      ["Somebody in a long coat", "At the end of the street, or behind a window. Walk over and there is nobody there. You will want to know why.", 7],
    ],
    facts: [
      ["Players", "1"],
      ["Genre", "Survival horror with exploration and a story that ends"],
      ["Controls", "Keyboard and mouse, on a computer"],
      ["Watch", "Food, water, warmth, sickness, and how long you have been alone"],
      ["Saves", "Three slots, and it saves by itself"],
      ["Good to know", "Best with headphones. It is tense and sad in places, with no blood"],
    ],
    shots: ["The end of an ordinary Wednesday", "The Halcyon, still at the dock", "It cannot see you, but it can hear you", "Lamplight, where it is always morning", "The Rain, on Linden Street", "Wonder Pier is still running", "Somebody at the end of the street", "The last walk to school"],
  },
];
