// Everything Halden University is made of: who studies and works there, what they talk about,
// the physics question bank, the reading room shelves, clubs, café specials and the notice board.

// ---------------------------------------------------------------- people. Friend groups never change, so you learn who is who
const st = (id, name, last, crew, hoodie, pants, o = {}) => Object.assign({ id, name, last, crew, role: 'Student', look: Object.assign({ hoodie, pants, pack: !o.nopack, eyes: o.eyes }, o.look) }, o);
export const CREWS = {
  frisbee: { name: 'the frisbee crew', out: 'frisbee', game: 'foosball' }, robotics: { name: 'the robotics club', out: 'laptop', game: 'chess' }, art: { name: 'the art kids', out: 'sketch', game: 'cards' }, band: { name: 'the band', out: 'guitar', game: 'pool' },
  study: { name: 'the study group', out: 'read', game: 'chess' }, skate: { name: 'the skaters', out: 'skate', game: 'pool' }, gamers: { name: 'the lounge regulars', out: 'laptop', game: 'arcade' }, soccer: { name: 'the soccer team', out: 'picnic', game: 'foosball' },
};
export const STUDENTS = [
  st('priya', 'Priya', 'Nair', 'frisbee', 0xe86a3a, 0x2a3a5a, { phys: 1 }), st('marcus', 'Marcus', 'Bell', 'frisbee', 0x2a6a9a, 0x3a3a3a, { phys: 1 }), st('tomas', 'Tomás', 'Rey', 'frisbee', 0x3aa86a, 0x5a4a3a), st('wren', 'Wren', 'Abbott', 'frisbee', 0xf0d060, 0x2a3a5a),
  st('imani', 'Imani', 'Cole', 'robotics', 0x5a3a8a, 0x1a1a22), st('felix', 'Felix', 'Strand', 'robotics', 0x7a8a9a, 0x2a2a2a, { phys: 1 }), st('noor', 'Noor', 'Haddad', 'robotics', 0x1a8a8a, 0x2a3a5a, { phys: 1 }), st('gus', 'Gus', 'Pellman', 'robotics', 0xc85a2a, 0x4a4a3a),
  st('sol', 'Sol', 'Marín', 'art', 0xd84a8a, 0x1a1a1a), st('bea', 'Bea', 'Whitlock', 'art', 0xf4e8d0, 0x6a3a2a), st('kofi', 'Kofi', 'Mensah', 'art', 0xe8b020, 0x2a2a3a, { phys: 1 }), st('mina', 'Mina', 'Cho', 'art', 0x2a2a2a, 0x8a2a4a),
  st('ezra', 'Ezra', 'Quill', 'band', 0x3a2a2a, 0x1a1a1a), st('lila', 'Lila', 'Fontaine', 'band', 0xa8202a, 0x2a2a2a), st('dmitri', 'Dmitri', 'Volk', 'band', 0x4a5a6a, 0x3a3a5a), st('juno', 'Juno', 'Park', 'band', 0x8a5ac8, 0x2a3a5a, { phys: 1 }),
  st('hana', 'Hana', 'Sato', 'study', 0xc8d8f0, 0x2a3a5a, { phys: 1 }), st('omar', 'Omar', 'Farouk', 'study', 0x2a5a3a, 0x3a3a3a, { phys: 1 }), st('paige', 'Paige', 'Turner', 'study', 0xe8a0b0, 0x4a4a5a, { phys: 1 }), st('jordan', 'Jordan', 'Lee', 'study', 0x3a9a7a, 0x5a4a3a, { phys: 1, main: 1 }),
  st('rio', 'Rio', 'Santos', 'skate', 0x1a1a1a, 0x8a7a5a, { nopack: 1 }), st('dex', 'Dex', 'Hollis', 'skate', 0xd8d8d8, 0x2a2a2a, { nopack: 1 }), st('tansy', 'Tansy', 'Webb', 'skate', 0x6ab82a, 0x3a3a4a, { nopack: 1 }),
  st('leo', 'Leo', 'Brandt', 'gamers', 0x3a4ac8, 0x2a2a2a, { phys: 1 }), st('suki', 'Suki', 'Endo', 'gamers', 0xff7a9a, 0x2a2a3a), st('abel', 'Abel', 'Stone', 'gamers', 0x5a5a5a, 0x3a4a3a), st('nia', 'Nia', 'Osborne', 'gamers', 0xc84a1a, 0x2a3a5a),
  st('mateo', 'Mateo', 'Cruz', 'soccer', 0xb82a2a, 0xf0f0f0, { nopack: 1 }), st('freya', 'Freya', 'Lund', 'soccer', 0xb82a2a, 0xf0f0f0, { nopack: 1 }), st('kwame', 'Kwame', 'Asante', 'soccer', 0xb82a2a, 0xf0f0f0, { nopack: 1 }), st('elin', 'Elin', 'Berg', 'soccer', 0xb82a2a, 0xf0f0f0, { nopack: 1 }),
];
const wk = (id, name, role, look, o = {}) => Object.assign({ id, name, role, staff: 1, look }, o);
export const STAFF = [
  wk('adeyemi', 'Prof. Adeyemi', 'Physics professor', { outfit: 'coat', coat: 0x5a4632, hoodie: 0xe8e0d0, pants: 0x2a2a2a }, { prof: '204', subj: 'PHYS 101', office: '14:00–16:00 weekdays, Room 204' }),
  wk('lindqvist', 'Prof. Lindqvist', 'History professor', { outfit: 'coat', coat: 0x3a4a3a, hoodie: 0xd8c8a8, pants: 0x3a3a3a }, { prof: '201', subj: 'HIST 110', office: 'Tuesday 11:00, Room 201' }),
  wk('baptiste', 'Prof. Baptiste', 'Computer science professor', { outfit: 'shirt', hoodie: 0x2a3a6a, pants: 0x2a2a2a }, { prof: '202', subj: 'CS 101', office: 'Whenever the light in 202 is on' }),
  wk('moreau', 'Prof. Moreau', 'Art professor', { outfit: 'shirt', hoodie: 0x8a3a5a, pants: 0x1a1a1a }, { prof: '205', subj: 'ART 120', office: 'Thursday 13:00, Room 205' }),
  wk('walt', 'Walt', 'Janitor', { outfit: 'shirt', hoodie: 0x4a6a8a, pants: 0x3a4a5a }), wk('bernie', 'Bernie', 'Maintenance', { outfit: 'shirt', hoodie: 0xe87a1a, pants: 0x2a3a5a }), wk('tran', 'Officer Tran', 'Campus police', { outfit: 'shirt', hoodie: 0x12285a, pants: 0x12285a, eyes: 0x9adcff }),
  wk('cleo', 'Cleo', 'Barista', { outfit: 'shirt', hoodie: 0x2a1a12, pants: 0x2a2a2a }), wk('fenn', 'Mr. Fenn', 'Librarian', { outfit: 'shirt', hoodie: 0x6a7a5a, pants: 0x4a3a2a }), wk('dot', 'Dot', 'Front desk', { outfit: 'shirt', hoodie: 0x5a1a1a, pants: 0x2a2a2a }),
];

// ---------------------------------------------------------------- what people say
export const TALK = {
  rain: ['My socks are soaked. My soul is soaked.', 'Whoever designed the quad path designed it as a river.', 'I love the sound of rain on these windows. I hate walking in it.'],
  snow: ['Somebody built a snow capsule on the quad. It has a scarf. It has a NAME.', 'First person to bring hot chocolate to class gets my notes for life.', 'I slipped by the clock tower and four people clapped.'],
  sun: ['If they held class on the quad today, I would never complain again.', 'It is way too nice out to be learning about anything.', 'I read half a chapter on the grass and fell asleep on the other half.'],
  autumn: ['The trees outside are showing off.', 'I stepped on a really crunchy leaf this morning. Day made.'], winter: ['The lights on the quad make it feel like a movie.', 'My heater makes a sound like a goose.'], spring: ['Everything is blooming, so I\'m sneezing in three languages.'], summer: ['The lounge has air conditioning. I live there now.'],
  mon: ['Monday. I have been awake for four hours and none of them counted.', 'How was your weekend? Mine was laundry.'], tue: ['Tuesday is just Monday with a fake moustache.'], wed: ['Halfway. We are halfway.'], thu: ['Open mic\'s tomorrow. I am not singing. I am definitely not singing.'], fri: ['FRIDAY. What are you doing tonight?', 'One more class and I\'m free.'], sat: ['You came to campus on a weekend? Respect. Also, why?'], sun: ['I do my best studying on Sundays, in a panic.'],
  exam: ['I have made forty flashcards. I have lost thirty-one.', 'I haven\'t slept. The reading room knows me by name now.', 'If I stop drinking coffee I\'ll turn back into a pumpkin.', 'Quiz me. No, don\'t. Yes. No.'],
  examAfter: ['It\'s over. It\'s actually over.', 'What did you put for the last one? Actually, don\'t tell me.'], holiday: ['Campus is so quiet on holidays. It\'s kind of nice. It\'s kind of haunted.', 'Everyone went home. I like having the whole quad to myself.'], night: ['The vending machine hums in B flat. You notice at this hour.', 'Is it morning yet? Don\'t tell me.'],
  pre1: ['First week! I\'ve been lost six times. Seven now.', 'Is the café line always like this?', 'Which building is this? I\'m asking for me.'], pre2: ['My compass app says north is the mall. Is that normal?', 'Physics people are being weird about the sun today.'], pre3: ['Did you see the sky this morning? It looked wrong. Pretty, but wrong.', 'The lights in the hall keep blinking. Bernie\'s on it.'],
  post: ['I still look up every time I walk outside.', 'My whole dorm slept in the hallway after the Event. Now we\'re all friends, so there\'s that.', 'They closed Kessler Lab. Nobody will say what happened in there.', 'Half my lab group thinks it was aliens. The other half IS our TA, and they won\'t answer.'],
  hero: ['You see that new hero? They pulled people out of a burning building.', 'I bet they go here. Think about it. Nobody\'s ever asleep in class at the right time.', 'My cousin met the hero. Said they were polite.'], feared: ['I don\'t want to be anywhere near somebody with powers. Things break.', 'They should have to register. That\'s all I\'m saying.'], news: ['Did you see the news? {n}.', 'Everyone\'s talking about it: {n}.'],
  frisbee: ['We need a fourth for frisbee. We always need a fourth.', 'I threw one onto the clock tower. It lives there now.'], robotics: ['Our robot can climb stairs now! Down, mostly.', 'Do you have a 10k resistor on you? No? Nobody ever does.'], art: ['Moreau called my sculpture "brave." That\'s bad, right?', 'I\'ve been mixing the same green for two days.'], band: ['We have a show Friday. We do not have a second song.', 'Does this chord sound sad to you, or just wrong?'],
  study: ['We meet in 203 every afternoon. Bring snacks and you\'re in.', 'Rewriting notes is studying. I will not be debating this.'], skate: ['Security says no skating by the tower. The tower never complained.', 'I landed it! Nobody was looking! I LANDED it!'], gamers: ['I have the lounge high score. It says SUKI. Ask anyone.', 'One more game, then class. Okay, two.'], soccer: ['Practice at three. My legs are already filing a complaint.', 'We\'re up against Redwood on Saturday. Come watch.'],
  overheard: ['No, the OTHER library.', 'So I just handed it in. Blank. With confidence.', 'Wait, that was due TODAY?', 'It\'s not a group project if one of us did it.', 'I dreamed I was late, woke up, and was late.', 'He emailed "reply all." To the university.', 'She said it was curved. It was not curved.', 'I\'ll sleep when I graduate.', 'Do you think the professor knows my name?', 'You can\'t cite a dream, Gus.', 'Is that my charger?', 'We should start a podcast. No? Okay.'],
  whisper: ['did you do the reading?', 'what page are we on', 'is it me or is it freezing in here', 'I just realised my shirt is inside out', 'if he calls on me I\'m leaving', 'do you have a spare pen', 'café after this?', 'this part is actually kind of cool', 'he\'s wearing two different shoes', 'I bet you five dollars there\'s a quiz'],
};
export const REPLIES = [['Ha. Same.', 1], ['Tell me more.', 2], ['I should get going.', 0]];
export const LUNCH = [['So what do you actually want to do after this?', ['Help people, I think.', 'Something with a window office.', 'No clue. You?'], 'Honestly? I like that answer.'], ['Okay, serious question. Best seat in Room 204?', ['Front row. I like to see.', 'Back row. Always.', 'By the window.'], 'That says everything about you.'], ['If you could have any power, what would it be?', ['Flying. Obviously.', 'Never being tired.', '…I\'d have to think about it.'], 'I\'d want to know when my laundry\'s done.'], ['Do you ever feel like everyone else got a handbook?', ['Every single day.', 'I think nobody did.', 'I wrote mine on a napkin.'], 'Okay. Good. I thought it was just me.'], ['Rate today\'s special, out of ten.', ['Nine. It\'s soup. I love soup.', 'Four, and I\'m being kind.', 'It\'s free of regret. Seven.'], 'You have strong opinions about lunch. I respect it.']];

// ---------------------------------------------------------------- café, clubs, notice board
export const SPECIALS = [['Tomato soup and grilled cheese', 6, 26], ['Maple oat latte', 4, 18], ['Breakfast burrito, all day', 6, 28], ['Dumpling Tuesday', 6, 26], ['Mac and cheese in a mug', 5, 24], ['Lemon poppy muffin', 3, 14], ['Ramen Thursday', 6, 28], ['Chai and a cinnamon roll', 5, 22], ['The "I Have a Midterm" (four shots)', 5, 32], ['Harbor clam chowder', 6, 25], ['Peach iced tea and a pretzel', 4, 18]];
export const CLUBS = [['frisbee', 'Ultimate Frisbee', '#2a7a5a', 'No experience needed. No shoes needed either.'], ['robotics', 'Robotics Club', '#2a2e44', 'We build things. Sometimes they build things.'], ['art', 'Open Studio', '#8a2a5a', 'Paint is free. Aprons are not optional.'], ['band', 'Campus Band', '#5a2a8a', 'Open mic every Friday on the quad.'], ['study', 'Study Circle', '#1a4a7a', 'Room 203, every afternoon. Snacks provided.'], ['gamers', 'Game Night', '#a8501a', 'The lounge. Bring a friend or make one.']];
export const EVENTS = [['Club Fair', 'Quad, 11:00–14:00'], ['Free tutoring', 'Room 203, 16:00'], ['24-hour hackathon sign-up', 'Room 202, 16:00'], ['Guest speaker series', 'Room 201, 14:00'], ['Open mic', 'Quad, 17:00'], ['Soccer: Halden vs. Redwood City', 'South lawn, 15:00'], ['Sunday quiet hours', 'Room 203, all day']];
export const LORE = [
  ['The Founding of Halden Bay', 'The first settlers wrote of "a green light under the hill" that kept them awake for nine nights. They built the town anyway. The hill is where the construction site is now.'],
  ['Halden University: A History', 'The clock tower was finished in 1911 and has stopped exactly three times. Each time, every compass in the city turned to face it.'],
  ['The Kessler Lectures, Vol. II', '"We built the collider underground not to protect it from the city," Kessler told her students, "but the other way round."'],
  ['Birds of the Halden Coast', 'The gulls of Pier 9 circle before every solar storm on record. The author asks, politely, that somebody look into this.'],
  ['Aurora: Eyewitness Accounts, 1859', 'A telegraph clerk writes that the machine kept sending after he pulled the wires out. The message was one word, over and over. The page is torn.'],
  ['Harbor Logistics: Annual Report', 'A strangely thick binder for a shipping company with two trucks. Every page about "Site L" is blacked out.'],
  ['On Ordinary Heroes', 'An old student thesis. "People ask what they would do with power," it begins. "They should ask what they did yesterday." It got a B+.'],
  ['The Long Shadow of 204', 'A list of everyone who has carved their initials under the benches in Room 204. The last entry is a date that has not happened yet.'],
];

// ---------------------------------------------------------------- physics
export const TOPICS = {
  motion: { name: 'Motion', eq: ['v = d / t', 'a = Δv / t', 'd = ½ a t²', 'slope of d–t = speed'] },
  forces: { name: 'Forces', eq: ['F = m a', 'ΣF = 0 → no change', 'F(A→B) = −F(B→A)', 'f = μ N'] },
  gravity: { name: 'Gravity', eq: ['F = G m₁m₂ / r²', 'g = 9.8 m/s²', 'W = m g', 'r × 2 → F ÷ 4'] },
  energy: { name: 'Energy', eq: ['KE = ½ m v²', 'PE = m g h', 'W = F d', 'P = W / t'] },
  momentum: { name: 'Momentum', eq: ['p = m v', 'Δp = F t', 'p before = p after', 'longer t → smaller F'] },
  electricity: { name: 'Electricity', eq: ['V = I R', 'P = V I', '+ attracts −', 'I = Q / t'] },
  circuits: { name: 'Circuits', eq: ['series: R = R₁ + R₂', 'parallel: 1/R = 1/R₁ + 1/R₂', 'V = I R', 'fuse = weakest link'] },
  magnetism: { name: 'Magnetism', eq: ['N ↔ S attract', 'moving charge → B', 'changing B → V', 'F ⟂ v, F ⟂ B'] },
  waves: { name: 'Waves', eq: ['v = f λ', 'T = 1 / f', 'crest + crest = bigger', 'crest + trough = 0'] },
};
// question | right answer | wrong | wrong | wrong | the fact the professor says in the lecture
const Q = {
  motion: `A car covers 100 metres in 5 seconds. What is its average speed?|20 m/s|500 m/s|5 m/s|105 m/s|Average speed is just distance divided by time. A hundred metres in five seconds is twenty metres per second.
What does acceleration measure?|How fast velocity changes|How far you have gone|How heavy something is|How fast you are going|Acceleration is not speed. It is how quickly your velocity is changing.
You run one full lap and end where you started. What is your displacement?|Zero|One lap|Half a lap|It depends on your speed|Displacement only cares about where you started and where you ended. Run a full lap and it is zero.
On a distance–time graph, a flat line means the object is…|Not moving|Moving at a steady speed|Speeding up|Falling|A flat line on a distance–time graph means time is passing and distance is not. It is standing still.
Which of these is a vector?|Velocity|Speed|Time|Temperature|Velocity has a direction, speed does not. That makes velocity a vector.
A ball is thrown straight up. At the very top, its velocity is…|Zero, for an instant|9.8 m/s upward|At its largest|Pointing sideways|At the top of its flight a ball has zero velocity for one instant, but gravity is still pulling the whole time.
A car rounds a corner at a steady 30 km/h. Is it accelerating?|Yes, its direction is changing|No, its speed is constant|Only if it brakes|Only on a hill|Change direction and you are accelerating, even if the speedometer never moves.
Drop a ball and roll one off the same table at the same moment. Which lands first?|They land together|The dropped one|The rolled one|The heavier one|Sideways motion does not slow down falling. Dropped or thrown flat, they land together.`,
  forces: `Which law says every action has an equal and opposite reaction?|Newton's third law|Newton's first law|Newton's second law|The law of gravity|Newton's third law: push on something, and it pushes back exactly as hard.
You push a 10 kg box with a net force of 20 N. Its acceleration is…|2 m/s²|200 m/s²|0.5 m/s²|10 m/s²|Force equals mass times acceleration. Twenty newtons on ten kilograms gives two metres per second squared.
A hockey puck slides on perfectly frictionless ice. It will…|Keep going at the same speed|Slowly stop|Speed up|Curve left|With no net force, a moving object just keeps moving. It does not need a push to keep going.
A book rests on a table. The forces on it are…|Balanced|All downward|Zero because nothing is touching it|Growing|A book at rest is not free of forces. They are balanced: the table pushes up as hard as gravity pulls down.
Why do seatbelts matter in a sudden stop?|Your body keeps moving forward|The car gets heavier|Gravity increases|Air pressure drops|In a sudden stop the car stops. You do not. That is inertia, and it is why we wear seatbelts.
Friction always acts…|Against the sliding|Straight down|In the direction of motion|Away from the Earth|Friction points against the sliding, never with it.
A skydiver falling at terminal velocity has a net force of…|Zero|Their full weight|Twice their weight|It keeps increasing|At terminal velocity air resistance has grown to match weight, so the net force is zero and the speed stays constant.
You double the net force on a cart. Its acceleration…|Doubles|Halves|Stays the same|Quadruples|Double the net force and you double the acceleration, as long as the mass stays the same.`,
  gravity: `Which force keeps the Moon in orbit?|Gravity|Magnetism|Friction|Air pressure|The Moon is falling around the Earth. Gravity is the only thing holding it there.
In a vacuum, a feather and a hammer are dropped together. Which lands first?|They land together|The hammer|The feather|Neither falls|Take away the air and a feather falls exactly as fast as a hammer. They tried it on the Moon.
You move twice as far from a planet's centre. Its pull on you becomes…|One quarter|One half|Double|The same|Gravity follows an inverse square. Twice as far away means a quarter of the pull.
What changes when you go to the Moon?|Your weight|Your mass|Both|Neither|Your mass never changes. Your weight does, because weight is gravity pulling on that mass.
Why do astronauts on the space station float?|They are in free fall|There is no gravity there|They are too light|The air pushes them up|There is plenty of gravity at the space station. Astronauts float because they are falling, all the time, and missing the Earth.
Near Earth's surface, falling objects speed up by about…|9.8 m/s every second|98 m/s every second|1 m/s every second|They fall at constant speed|Near the ground, every second of falling adds about 9.8 metres per second.
Ocean tides are mostly caused by…|The Moon's gravity|Wind|The Earth's magnetic field|Underwater volcanoes|The Moon pulls harder on the near side of the Earth than the far side. That stretch is the tide.
Which planet pulls hardest on you at its cloud tops?|Jupiter|Mars|Earth|Mercury|More mass, more pull. Jupiter is more than three hundred Earths, and you would feel it.`,
  energy: `A roller coaster at the top of its hill has mostly…|Potential energy|Kinetic energy|Sound energy|No energy|At the top of the hill it is all potential. At the bottom it is all kinetic. The total barely changes.
You double your speed. Your kinetic energy becomes…|Four times bigger|Twice as big|Half as big|The same|Kinetic energy goes with speed squared. Double the speed, four times the energy. Think about that when you drive.
Energy can be…|Changed from one form to another|Created from nothing|Destroyed by friction|Used up forever|You cannot make energy and you cannot destroy it. You can only change its form.
What is the unit of energy?|Joule|Newton|Watt|Volt|Energy is measured in joules. A joule is one newton pushed through one metre.
Power is…|How fast energy is used|How much force you have|Energy times time|The same as energy|Power is not energy. It is how fast you are using it.
When a car brakes, most of its kinetic energy becomes…|Heat|Light|Gravity|Mass|Brakes turn motion into heat. Touch a brake disc after a hill. Actually, please don't.
You hold a heavy bag perfectly still. The work you do on the bag is…|Zero|Huge|Equal to its weight|Negative|Work needs movement. Hold a heavy bag still and, to physics, you have done no work on it at all. Unfair, but true.
In E = mc², what does c stand for?|The speed of light|Charge|A constant of gravity|Heat capacity|The c in E = mc² is the speed of light. It is enormous, so a little mass holds a lot of energy.`,
  momentum: `Momentum is mass times…|Velocity|Height|Force|Time|Momentum is mass times velocity. A slow truck can have more than a fast bicycle.
Two skaters push off each other from rest. Their total momentum afterwards is…|Zero|Doubled|Whichever is heavier|Impossible to know|Start with zero momentum and push off each other: one goes left, one goes right, and it still adds up to zero.
Why do airbags reduce injury?|They make the stop last longer|They make you lighter|They stop the car faster|They add momentum|An airbag does not change how much momentum you lose. It stretches the time, and that shrinks the force.
Impulse equals force times…|Time|Mass|Distance|Speed|Force times time is impulse, and impulse is the change in momentum.
In a collision with no outside forces, what is always conserved?|Total momentum|Speed of each object|Kinetic energy, always|The shape of the cars|In any collision with no outside force, total momentum stays the same. Kinetic energy is only sometimes so lucky.
A rocket in empty space moves forward because…|It throws gas backward|It pushes on the air|Space pulls it|Of solar wind|A rocket pushes against its own exhaust. It throws gas backward and goes forward. No air needed.
A ball bounces straight back at the same speed. Its change in momentum is…|Twice its original momentum|Zero|Half its momentum|Equal to its mass|Bouncing changes momentum more than stopping. It has to lose all of it and then gain it back the other way.
Which has more momentum: a 1000 kg car at 2 m/s or a 0.1 kg ball at 40 m/s?|The car|The ball|They are equal|Neither has any|A thousand kilograms at walking pace beats a fast ball easily. Mass counts just as much as speed.`,
  electricity: `Ohm's law says V equals…|I × R|I ÷ R|P × R|I + R|Ohm's law: voltage equals current times resistance. If you remember one thing today, that one.
What actually flows through a copper wire?|Electrons|Protons|Copper atoms|Photons|In a metal wire it is the electrons that move. The atoms stay put.
Two positive charges will…|Repel each other|Attract each other|Cancel out|Do nothing|Like charges repel, unlike charges attract. Atoms are not complicated about it.
A 12 V battery drives 2 A through a lamp. The power is…|24 W|6 W|14 W|10 W|Power is voltage times current. Twelve volts, two amps, twenty-four watts.
Why does a balloon rubbed on a sweater stick to a wall?|Static charge|Magnetism|Glue|Air pressure alone|Rub a balloon and you move electrons onto it. That static charge is what holds it on the wall.
Which is the best electrical insulator?|Rubber|Copper|Salt water|Aluminium|Rubber holds its electrons tightly, so current cannot flow. Copper gives them away to anybody.
Lightning is…|A huge electrical discharge|Burning clouds|Reflected sunlight|Falling plasma from space|Lightning is static electricity with ambition: charge building up in a cloud until the air itself gives way.
Current is measured in…|Amperes|Volts|Ohms|Joules|Current is measured in amperes, which is just how much charge goes by each second.`,
  circuits: `Two 10 Ω resistors in series make…|20 Ω|5 Ω|10 Ω|100 Ω|In series, resistances simply add. Ten and ten make twenty.
Two 10 Ω resistors in parallel make…|5 Ω|20 Ω|10 Ω|0 Ω|In parallel you give the current more paths, so the total drops. Two tens in parallel make five.
One bulb in a series string burns out. The others…|All go out|Get brighter|Stay the same|Change colour|Series circuits have one path. Break it anywhere and everything goes dark.
How are the outlets in a house wired?|In parallel|In series|In a spiral|They aren't connected|Your house is wired in parallel, which is why turning off a lamp does not turn off the fridge.
What does a fuse do?|Breaks the circuit if current is too high|Stores charge|Raises the voltage|Cools the wires|A fuse is a sacrifice. Too much current and it melts, so your house does not.
Which component stores charge?|Capacitor|Resistor|Switch|Lamp|A capacitor stores charge and lets it go all at once. That is your camera flash.
A 9 V battery is connected to a 3 Ω resistor. The current is…|3 A|27 A|6 A|0.33 A|Voltage over resistance: nine volts across three ohms is three amps.
A short circuit is dangerous because…|Resistance is tiny, so current is huge|The wire is too short|Voltage drops to zero safely|The battery gets cold|A short circuit has almost no resistance, so the current becomes enormous. That is how fires start.`,
  magnetism: `Opposite magnetic poles…|Attract|Repel|Ignore each other|Spin|Opposite poles attract, like poles repel. You all learned this on a refrigerator.
A compass needle points to…|Magnetic north|The North Star|The Sun|The nearest ocean|A compass points to magnetic north. Unless something very large tells it otherwise.
You cut a bar magnet in half. You get…|Two smaller magnets, each with N and S|One north and one south piece|Two pieces of plain iron|Nothing magnetic|Cut a magnet in half and you do not get a lone north. You get two whole magnets.
Moving electric charge creates…|A magnetic field|Gravity|Sound|Friction|Every electric current makes a magnetic field around it. That discovery started with a twitching compass in a lecture hall.
How does a generator make electricity?|By moving a magnet near a coil|By burning copper|By squeezing air|By cooling a wire|Move a magnet near a coil and you push current through it. That is every power plant you have ever seen.
Auroras are caused by…|Charged particles guided by Earth's field|Moonlight on ice|Volcanic ash|Reflections from the sea|Auroras are charged particles from the Sun, funnelled down by the Earth's magnetic field.
Which of these is strongly attracted to a magnet?|Iron|Copper|Wood|Aluminium|Iron, nickel, cobalt. Most metals do not care about magnets at all.
How do you make an electromagnet stronger?|Add more turns of wire|Paint it red|Use a shorter battery|Heat the core|More turns of wire, more current, or an iron core. That is how you lift a car with a coil.`,
  waves: `Wave speed equals frequency times…|Wavelength|Amplitude|Energy|Time|Wave speed is frequency times wavelength. If one goes up at the same speed, the other must come down.
Which colour of light has the shortest wavelength?|Violet|Red|Green|Yellow|Red waves are long and lazy. Violet waves are short. Everything you see is in between.
Sound cannot travel through…|Empty space|Water|Steel|Air|Sound needs something to shake. In empty space, nobody hears your explosion.
An ambulance siren drops in pitch as it passes. That is…|The Doppler effect|Refraction|Resonance|An echo|The siren is not changing. It is moving away, so the waves reach you stretched. That is the Doppler effect.
A higher-pitched note has a higher…|Frequency|Amplitude|Speed|Mass|Pitch is frequency. Loudness is amplitude. Do not mix them up in front of a musician.
Two crests meet exactly. The result is…|A bigger crest|Flat water|A smaller crest|Nothing changes|When two crests meet they add. When a crest meets a trough they cancel. That is interference.
A straw looks bent in a glass of water because of…|Refraction|Reflection|Diffraction|Gravity|Light slows down in water, so it changes direction. The straw is fine. That is refraction.
Pushing a swing at just the right rhythm is an example of…|Resonance|Refraction|Friction|Inertia|Push at the natural rhythm and small pushes build up. That is resonance: swings, wine glasses and, once, a bridge.`,
};
export const BANK = []; for (const k in Q) Q[k].split('\n').forEach((l, i) => { const p = l.split('|'); BANK.push({ id: k + i, topic: k, q: p[0], a: p.slice(1, 5), fact: p[5] }); });
// made fresh every time, so the numbers never repeat
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), num = (q, right, wrongs, u, fact) => { const f = v => (Math.round(v * 100) / 100) + ' ' + u, seen = new Set([f(right)]), a = [f(right)]; for (const w of [...wrongs, right * 3, right + 7, right * 10]) { if (a.length > 3) break; if (w > 0 && !seen.has(f(w))) { seen.add(f(w)); a.push(f(w)); } } return { q, a, fact }; };
export const MAKE = {
  motion: () => { const t = ri(3, 9), v = ri(4, 30); return num(`A drone flies ${v * t} m in ${t} s. Its average speed is…`, v, [v * 2, v + t, v * t], 'm/s', 'Distance over time. That is all average speed ever is.'); },
  forces: () => { const m = ri(2, 12), a = ri(2, 9); return num(`What net force gives a ${m} kg cart an acceleration of ${a} m/s²?`, m * a, [m + a, m * a * 2, Math.max(1, m * a - m)], 'N', 'F equals m a. Multiply and you are done.'); },
  gravity: () => { const m = ri(3, 20) * 10; return num(`Using g = 10 m/s², what does a ${m} kg person weigh?`, m * 10, [m, m / 10, m * 100], 'N', 'Weight is mass times g.'); },
  energy: () => { const m = ri(1, 6) * 2, v = ri(2, 8); return num(`A ${m} kg cat runs at ${v} m/s. Its kinetic energy is…`, m * v * v / 2, [m * v, m * v * v, m * v / 2], 'J', 'Half m v squared. Square only the speed.'); },
  momentum: () => { const m = ri(2, 15), v = ri(3, 12); return num(`A ${m} kg cart rolls at ${v} m/s. Its momentum is…`, m * v, [m + v, m * v * v, m * v / 2], 'kg·m/s', 'Mass times velocity.'); },
  electricity: () => { const i = ri(2, 6), r = ri(3, 12); return num(`${i} A flows through a ${r} Ω resistor. The voltage across it is…`, i * r, [r / i, i + r, i * i * r], 'V', 'V equals I times R.'); },
  circuits: () => { const a = ri(2, 9), b = ri(2, 9); return num(`${a} Ω and ${b} Ω are connected in series. The total is…`, a + b, [a * b / (a + b), a * b, Math.abs(a - b) || 1], 'Ω', 'Series adds.'); },
  magnetism: () => { const n = ri(2, 6); return num(`A transformer has 100 turns on one side and ${n * 100} on the other. 12 V goes in the 100-turn side. Out comes…`, 12 * n, [12 / n, 12, 12 + n], 'V', 'Voltage follows the turns ratio.'); },
  waves: () => { const f = ri(2, 12), l = ri(2, 9); return num(`A wave has frequency ${f} Hz and wavelength ${l} m. Its speed is…`, f * l, [f + l, f / l, f * l * 2], 'm/s', 'Frequency times wavelength.'); },
};
// demos: the class predicts, then the real apparatus in the back of the room answers
export const DEMOS = [
  { app: 'vac', ask: 'The air is out of this chamber. I drop a feather and a steel ball together. What happens?', a: ['They land together', 'The ball lands first', 'The feather floats'], say: 'No air, no argument. They land together.' },
  { app: 'vacAir', ask: 'Same drop, but now with air in the chamber. Which lands first?', a: ['The ball', 'The feather', 'They land together'], say: 'Air changes everything. The feather takes its time.' },
  { app: 'pend', ask: 'I release this pendulum from the height of my nose and I do not move. When it swings back…', a: ['It stops just short of my nose', 'It hits me', 'It stops halfway'], say: 'It never comes back higher than it left. I trust physics. Mostly.' },
  { app: 'coil', ask: 'I switch on the Tesla coil next to a light tube that is not plugged in. The tube will…', a: ['Light up', 'Stay dark', 'Shatter'], say: 'The field alone is enough to light it. No wires. Please do not hug the coil.' },
  { app: 'laser', ask: 'I turn this mirror by 15 degrees. The reflected beam turns by…', a: ['30 degrees', '15 degrees', '7.5 degrees'], say: 'Twice the mirror\'s angle. Look at the dot on the wall.' },
  { app: 'mag', ask: 'Two carts with matching magnetic poles facing. I push one toward the other. They will…', a: ['Push apart without touching', 'Snap together', 'Pass through each other'], say: 'They never even touched. The field did all the work.' },
];
export const GUESTS = [
  { name: 'Dr. Amara Osei', sub: 'astrophysics, Halden U', look: { outfit: 'coat', coat: 0xe8e0d0, hoodie: 0xffd27a, pants: 0x3a3a4a, eyes: 0xffe0a0 }, lines: ['I listen to the Sun for a living. It is not a quiet neighbour.', 'Every atom of iron in your blood was made inside a star. You are not looking at the sky. You are looking at family.', 'Lately the instruments have been picking up something I can\'t name yet. That is the best sentence in science.'], ask: ['What are you picking up?', 'Honestly? A signal that keeps better time than our clocks. Ask me again in a week.'] },
  { name: 'Ruth Calloway', sub: 'bridge engineer', look: { outfit: 'shirt', hoodie: 0xe87a1a, pants: 0x2a3a5a }, lines: ['A bridge is a slow argument with gravity. My job is to keep winning it.', 'We build in ten times the strength we need, because one day somebody will park ten times the trucks.', 'Forces have to go somewhere. If you don\'t decide where, they will.'], ask: ['What was your worst day?', 'A crack the width of a hair. We closed the bridge for a month. Nobody was hurt, so nobody remembers it. That is what a good day looks like.'] },
  { name: 'Teddy Marsh', sub: 'stunt coordinator', look: { outfit: 'coat', coat: 0x1a1a1a, hoodie: 0xd83a2a, pants: 0x2a2a2a }, lines: ['I fall off buildings for a living. The falling is easy. It\'s the momentum you have to spend.', 'A three-metre airbag turns a hard stop into a long one. Same momentum. Much nicer Tuesday.', 'We do the maths twice and the jump once.'], ask: ['Have you ever got it wrong?', 'Once. I forgot to carry the one. I carry it now. In my knee.'] },
  { name: 'Sgt. Ana Pike', sub: 'Halden Bay Fire Dept', look: { outfit: 'coat', coat: 0x3a3020, hoodie: 0x3a3020, pants: 0x3a3020, eyes: 0xffd27a }, lines: ['Fire is energy changing form in front of you, very fast, and it doesn\'t care about your plans.', 'Hot air rises. So you stay low. That one sentence of physics has saved more people than I have.', 'Water doesn\'t "put out" a fire. It steals the heat.'], ask: ['What should we do if it happens here?', 'Low, out, and call. And look for each other. People forget that last one.'] },
];
export const SIDEQ = [['notebook', 'a green notebook', 'My notebook is gone. The green one. It has my whole life in it.'], ['charger', 'a laptop charger', 'I left my charger somewhere and I\'m at four percent. Four.'], ['scarf', 'a striped scarf', 'My grandmother knitted me a scarf and I\'ve already lost it.'], ['drum', 'a pair of drumsticks', 'We play Friday and I don\'t have sticks. I\'ve been using pencils.'], ['usb', 'a tiny robot USB stick', 'My project is on a USB stick shaped like a robot. It is not backed up. Don\'t say it.']];
