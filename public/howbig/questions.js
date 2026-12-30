/* Each set's illustration sheet runs left to right, top to bottom.
   The final frame is the podium. Units are plural. Targets are rounded estimates. */
(function (root) {
  'use strict';
  const q = (title, prompt, unit, target, tip, math, alt) => ({title, prompt, unit, target, tip, math, alt});
  const sets = [
    [
      q('Goal to goal', 'How many soccer balls would fit in a line from goal to goal on a full-size field?', 'balls', 480,
        'Imagine a field 105 meters long. A size 5 ball is about 22 cm across, so a little under five balls fit in each meter.',
        '10,500 cm ÷ 22 cm ≈ 480 balls', 'A penguin referee inspects a long line of soccer balls on the grass.'),
      q('Breakfast tower', 'How many fluffy pancakes would you stack to reach a basketball hoop?', 'pancakes', 200,
        'Picture the rim about 3 meters above the floor. Give each pancake 1½ cm of fluff and, by breakfast magic, let the bottom ones stay fluffy.',
        '300 cm ÷ 1.5 cm ≈ 200 pancakes', 'A penguin chef balances a tall stack of syrupy pancakes.'),
      q('Waddle parade', 'How many minutes would it take 1,000 penguins to waddle past you in single file?', 'minutes', 33,
        'Picture a meter from one beak to the next. At a leisurely half meter per second, you see a new beak every two seconds.',
        '1,000 × 2 seconds ÷ 60 ≈ 33 minutes', 'A penguin leads a parade of friends across the ice.'),
      q('Candy canoe', 'How many jelly beans would fill a 25-meter swimming pool?', 'beans', 150000000,
        'Say the pool is 10 m wide and 1.5 m deep. That’s 375,000 liters. Picture about 100 beans in a quarter-liter cup, including the gaps.',
        '375,000 liters × 400 beans per liter ≈ 150 million', 'A penguin paddles across a pool of jelly beans.'),
      q('Lunar popcorn', 'At one piece per second, how many years would it take to string popcorn from Earth to the Moon?', 'years', 610,
        'Use a distance of 384 million meters. At 2 cm per puff, you need 50 puffs per meter. A year has about 31.5 million seconds. No snack breaks!',
        '384 million × 50 ÷ 31.5 million ≈ 610 years', 'A penguin astronaut trails a string of popcorn toward the Moon.')
    ],
    [
      q('Make a wish', 'Save every birthday candle from your first cake through your tenth. How many have you collected?', 'candles', 55,
        'Use one candle per year of age at each party. Pair the first birthday with the last, then the second with the ninth. Every pair adds up to 11.',
        '5 pairs × 11 candles = 55 candles', 'A penguin faces a birthday cake ablaze with candles.'),
      q('Wheelie fast', 'How many times does one skateboard wheel spin on a 100-meter ride?', 'turns', 600,
        'A wheel about 5½ cm in diameter travels roughly three times its diameter per turn. Call that 17 cm, or about six turns per meter.',
        '100 meters × 6 turns per meter ≈ 600 turns', 'A helmeted penguin whizzes along on a skateboard.'),
      q('The leaning tower', 'How many closed pizza boxes would you stack to match a 30-story apartment building?', 'boxes', 2250,
        'Allow 3 meters per floor, including the ceiling. A closed pizza box might be 4 cm tall. That’s 25 boxes per meter.',
        '30 × 3 meters × 25 boxes per meter ≈ 2,250 boxes', 'A hard-hat penguin surveys a tower of pizza boxes.'),
      q('Banana balance', 'How many bananas would balance an adult African elephant on a seesaw?', 'bananas', 30000,
        'Put both loads the same distance from the pivot. Pick a big elephant of 5,000 kg. Picture six unpeeled bananas weighing a kilogram together.',
        '5,000 kg × 6 bananas per kg ≈ 30,000 bananas', 'A penguin, bananas and an elephant share a seesaw.'),
      q('Wrap the world', 'How many days would it take to wrap a ribbon around Earth’s equator by boat, sailing 8 hours a day?', 'days', 250,
        'Pretend there’s open water all the way around. Use 40,000 km for the equator and 20 km per hour for a brisk sailing boat. That’s 160 km each day.',
        '40,000 km ÷ (20 km per hour × 8 hours per day) ≈ 250 days', 'A penguin sailor unspools a ribbon across the ocean.')
    ],
    [
      q('Brain freeze', 'How many scoops of ice cream would make a cone a meter tall, including the cone?', 'scoops', 16,
        'Give the cone 20 cm. With scoops about as wide as a small apple, each nestled scoop could add another 5 cm.',
        '(100 − 20) cm ÷ 5 cm ≈ 16 scoops', 'A penguin holds a teetering tower of ice cream on the beach.'),
      q('Flipper power', 'How many lengths of a 25-meter pool would you swim to go a mile?', 'lengths', 64,
        'A mile is close to 1,600 meters. Four lengths make 100 meters. Count each trip across the pool once.',
        '16 hundreds × 4 lengths ≈ 64 lengths', 'A penguin races a turtle underwater in a lap pool.'),
      q('Gum on the run', 'A machine spits out a candy every second. How many packs of 12 can it fill in an 8-hour shift?', 'packs', 2400,
        'In one minute, 60 candies fill five packs. That’s 300 packs every hour if nobody sneaks a sample.',
        '5 packs × 60 minutes × 8 hours = 2,400 packs', 'A penguin works beside a candy factory conveyor.'),
      q('The bounce bus', 'How many tennis balls fit inside an empty double-decker bus with the seats removed?', 'balls', 350000,
        'Approximate the usable space as 10 m long, 2.5 m wide and 4 m tall across both decks. About 15 balls fit along a meter. Use simple rows, leaving air gaps.',
        '100 cubic meters × 15 × 15 × 15 ≈ 350,000 balls', 'A parachuting penguin aims tennis balls at a double-decker bus.'),
      q('Sunrise club', 'How many sunrises could a penguin on the International Space Station see in a year?', 'sunrises', 5800,
        'The station circles Earth about once every 90 minutes. In a 24-hour day that’s roughly 16 laps, each with a chance to see the Sun come back.',
        '16 sunrises per day × 365 days ≈ 5,800 sunrises', 'A penguin in orbit checks the time above Earth.')
    ],
    [
      q('Encore!', 'How many claps can one very excited fan squeeze into a minute of applause?', 'claps', 180,
        'Clap along for a second in your head. A brisk three claps each second is a good starting point. Keep that pace for a minute.',
        '3 claps per second × 60 seconds ≈ 180 claps', 'A penguin plays electric guitar for a cheering crowd.'),
      q('Long lunch', 'How many strands of dry spaghetti would stretch end to end across a 7-meter kitchen?', 'strands', 28,
        'Picture a stick of spaghetti next to a school ruler. A stick about 25 cm long gives you four per meter.',
        '7 meters × 4 strands per meter ≈ 28 strands', 'A penguin chef flings noodles high into the sky.'),
      q('Frosty friends', 'How many carrots would you need to give every snowman a nose along both sides of a 2 km ski run?', 'carrots', 2000,
        'Give each snowman a couple of meters to wave its stick arms. That puts 1,000 snowmen on each side, with one nose apiece.',
        '(2,000 meters ÷ 2 meters) × 2 sides ≈ 2,000 carrots', 'A penguin skier zips past a row of snowmen.'),
      q('Treehouse gym', 'Climb the ladder to a 6-meter treehouse ten times every day for a year. How many rungs do you climb going up?', 'rungs', 88000,
        'Picture rungs 25 cm apart. Four rungs per meter makes 24 on each climb. Ten climbs a day gives 240 rungs before bedtime.',
        '24 × 10 × 365 ≈ 88,000 rungs', 'A penguin explorer looks up at a treehouse ladder.'),
      q('Moon in bloom', 'A flower rocket plants one daisy per square meter. How many daisies would cover the whole Moon?', 'daisies', 38000000000000,
        'The Moon’s radius is about 1,740 km. A ball’s surface is four times the area of its flat circular shadow. That’s about 38 million square km. Each holds a million square meters.',
        '4 × π × 1,740² × 1,000,000 ≈ 38 trillion daisies', 'A penguin watches a rocket scatter flowers above the Moon.')
    ],
    [
      q('Cookie calculus', 'How many chocolate chips would you sprinkle on a dinner-plate cookie, one per bite?', 'chips', 28,
        'Imagine a cookie 24 cm across. A bite about 4 cm by 4 cm fits six times across a square that big. Trim two bites off each corner for the circle.',
        '6 × 6 − about 8 ≈ 28 chips', 'A penguin baker presents a plate-sized chocolate chip cookie.'),
      q('All aboard', 'How long in meters is a toy train with 80 cars, each about as long as a pencil?', 'meters', 14,
        'Try 17 cm for an ordinary pencil. Line the cars up, ignoring the tiny gaps where they hook together.',
        '80 × 17 cm = 1,360 cm ≈ 14 meters', 'A penguin conductor rides a long toy train through the hills.'),
      q('Melon magic', 'One magic watermelon slice doubles into two every minute. How many slices after 10 minutes?', 'slices', 1024,
        'Five rounds of doubling get you from one slice to 2, 4, 8, 16 and then 32. The next five minutes make 32 copies of each of those.',
        '32 × 32 = 1,024 slices', 'A penguin wizard duplicates watermelon slices at a picnic.'),
      q('Bubble bath', 'How many grape-sized bubbles would fill an empty bathtub right to the rim?', 'bubbles', 25000,
        'Give the tub 200 liters of room. A bubble 2 cm across fits five times along each edge of a 10 cm cube. That cube holds one liter, with gaps between the bubbles.',
        '200 liters × 5 × 5 × 5 ≈ 25,000 bubbles', 'A penguin floats in a bathtub on a foamy sea.'),
      q('Cocoa for all', 'How many liters of cocoa would fill a mug for every person in a city with 200,000 homes?', 'liters', 125000,
        'Try two or three people per home, so about half a million people. A mug holds about a quarter of a liter. One liter serves four people.',
        '200,000 homes × 2.5 people ÷ 4 ≈ 125,000 liters', 'A giant penguin pours cocoa across a snowy city.')
    ],
    [
      q('One more page', 'How many nights would it take to read a 300-page adventure for 15 minutes each night?', 'nights', 25,
        'Imagine a page holds 200 words and you read 160 words a minute. In a quarter of an hour you’d read 2,400 words, or 12 pages.',
        '300 pages ÷ 12 pages per night ≈ 25 nights', 'A penguin reads a story by flashlight.'),
      q('Ant delivery', 'How many ants could march in a tight single file along a 2-meter garden path?', 'ants', 400,
        'Choose small ants about 5 mm long, counting the tiny gap between marchers. You could fit two ants per centimeter.',
        '200 cm × 2 ants per cm ≈ 400 ants', 'A penguin watches sugar-carrying ants in the garden.'),
      q('Record breaker', 'A penguin stands on the edge of a record spinning 33 times a minute. How many meters does it ride in a 3-minute song?', 'meters', 93,
        'Imagine a big record 30 cm across. Each lap around it is about 94 cm. The song lasts nearly 100 laps.',
        '0.94 meters × 33 × 3 ≈ 93 meters', 'A penguin in a tutu spins on a vinyl record.'),
      q('Beach ball rodeo', 'How many beach balls make a single layer on a canyon floor 1 km long and 50 meters wide?', 'balls', 200000,
        'Picture balls half a meter across in tidy rows. Two fit per meter in each direction, so each square meter holds four.',
        '1,000 × 50 × 4 ≈ 200,000 balls', 'A penguin cowboy lassos beach balls in a canyon.'),
      q('Flying paper clips', 'How many kilograms would a paper clip chain weigh if it stretched as far as a small plane flies in 2 hours?', 'kg', 10000,
        'Try 150 km per hour, or 300,000 meters in two hours. Allow 3 cm per linked clip. That’s ten million clips. At roughly a gram each, a thousand weigh a kilogram.',
        '300,000 meters ÷ 0.03 ÷ 1,000 ≈ 10,000 kg', 'A penguin pilot trails a paper clip chain in the sky.')
    ],
    [
      q('Apple pack', 'How many medium apples would make a backpack weigh 3 kilograms if the bag itself weighs almost nothing?', 'apples', 18,
        'Imagine carrying six apples in a grocery bag. If that feels like about a kilogram, make three bags like it.',
        '3 kg × 6 apples per kg ≈ 18 apples', 'A penguin stuffs apples into a backpack.'),
      q('Pizza party', 'How many pepperoni slices would go around the edge of a 40 cm pizza in a single ring?', 'slices', 28,
        'Put the centers of the pepperoni on a circle about 36 cm across. Its rim is about 113 cm long. Try 4 cm for the width of one slice.',
        'π × 36 cm ÷ 4 cm ≈ 28 slices', 'A penguin pizza chef tosses pepperoni into the air.'),
      q('Drum roll', 'How many drumbeats do 12 drummers play together in a 20-minute parade?', 'beats', 28800,
        'Count one beat from each drummer on every marching step. At two steps per second, each plays about 120 beats a minute. Count simultaneous beats separately.',
        '12 × 120 beats per minute × 20 minutes ≈ 28,800 beats', 'A penguin drum major leads a parade of musicians.'),
      q('Tiny construction', 'How many grains of sand are in a sandcastle made with one 10-liter bucket?', 'grains', 80000000,
        'A liter is a cube 100 mm on a side. If a sand grain takes up about half a millimeter each way, 200 fit along one edge. Use a simple grid and ignore extra gaps.',
        '10 × 200 × 200 × 200 ≈ 80 million grains', 'A penguin in a bulldozer builds a sandcastle.'),
      q('Stadium showdown', 'How many soccer balls would fill an entire stadium bowl all the way to the top row?', 'balls', 65000000,
        'Start with a field about 100 by 70 m. As the stands flare out, try an average area of 18,000 m² over 40 m of height. Fit about 4½ balls per meter in each direction, or roughly 90 per cubic meter.',
        '18,000 × 40 × 90 ≈ 65 million balls', 'A penguin referee floats above a stadium brimming with soccer balls.')
    ]
  ];
  if (typeof module === 'object' && module.exports) module.exports = sets;
  else root.HowBigSets = sets;
})(globalThis);
