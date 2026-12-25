# Ringside playback

## Try it

Serve the repository over HTTP as described in the [README](../README.md). Use a new browser profile for test careers. In a fresh Booker career, go to **Booking** and choose **Watch live** on the house card. The player starts with match cards. Choose **Try 3D** and confirm **I’ll risk it** for the experimental arena. Pause and use the timeline to inspect an exchange. Select the second bout to see the cage. **View finish** jumps to the result. **Night report** leaves playback. Advancing the week remains a separate action.

In **Studio**, switch between a studio photo and **Ring model**. Try the masked Tempest preset with its initial look. Sign the wrestler, book a singles match against Victor Kane in that order and choose Clean Pinfall. Compare both possible winners in separate Booker careers. The Tempest win shows a dive and a three-count. Kane uses a slam. In GM mode, the player uses the locked result. Replaying a completed show leaves the career unchanged.

## Ring practice

After accepting **Try 3D**, open **Moves / practice → Ring practice**. The selected bout supplies the wrestlers and the show supplies the arena. This solo exercise pauses the replay. **Back to match** restores the same bout, camera, timeline position and pin preference. Practice uses its own fatigue and clock. The result, injuries, career energy, finances and show history stay unchanged.

| Action | Keyboard or button | Standard gamepad |
| --- | --- | --- |
| Move and face the direction of travel | WASD or arrows | Left stick or D-pad |
| Sprint | Hold Shift while moving | Hold RT |
| Strafe or backpedal | Hold C and move | Hold LT and move |
| Turn in place | Q or E | Right stick sideways |
| Start or stop the sequence | Run drill | A |
| Cycle through the match participants | Switch wrestler | X |
| Hold fatigue near maximum or allow recovery | Force fatigue / Release fatigue | Y |
| Return to the paused match | Escape or Back to match | B |

**Run drill** starts at centre ring. Walk to the first mark, turn and accelerate, brake near the ropes, turn back, stride across the ring, shuffle sideways and backpedal. Each change depends on position or speed. Take over at any point by moving or turning. Try **Force fatigue** and restart the drill. Look for a lower chest, shorter steps and less arm drive. In free movement, sprinting uses stamina and resting restores it.

The controller uses the browser’s standard mapping. Connect the pad and press a button first. Keyboard and controller input drive solo movement only. Strikes, grapples, climbing and opponents still run on the automatic match timeline. This build has no native console target.

The practice simulation integrates at 120 Hz and keeps each planted boot in ring space during a step. On a long frame it limits the time advanced to 120 ms. Replays use the same stride layer on the opening approach and running clothesline, evaluated from the route at the requested time. Jumping backwards never needs the previous pose. The striking hand follows its own contact track before the clothesline connects.

## Optional 3D and ring gear

The arena loads only after you accept the warning. Press Escape or choose **Stick with cards** to decline. The match pauses while you decide. If it was playing, it resumes afterwards. **Match cards** leaves 3D without restarting the match. Closing the player resets it to cards. A missing WebGL 2 context or unavailable model keeps the match in cards. The Studio ring model is a separate preview.

**Studio → Wrestler** offers Classic, Sash and Fringe. The panels and strips follow the skinned waist seam on both rigs. A short constrained Verlet simulation uses gravity, leg direction, twist and impact response. It reconstructs each sample at the requested time so a seek does not depend on the last frame rendered. The solver checks the canvas, both wrestlers’ arms and hands, and the opponent’s thighs after both poses are set. Check the lifting hand against a sash during a powerbomb or watch fringe move around a swinging hand on the entrance ramp. The contact shapes approximate limbs and groups of fingers. Tight grips and covers can still clip. Fabric does not collide with ropes, other fabric or a waiting tag partner. The fitted suit uses skinning. The photo stays fixed. In the low Ringside camera, the nearest ropes fade to keep contact visible.

## Watch the action

Book a singles bout or two explicit tag pairs. One-night partners work as well as registered teams. **Watch live** follows those matches in card order. The player skips non-match segments and unsupported multi-person fields. The night report still accounts for the entire card.

| Coverage | What plays |
| --- | --- |
| TV cut | Default on new shows. Up to 88 seconds with entrances, opening, complete exchanges from across the match, the tag if applicable and the finish, then the [celebration](#belts-and-the-celebration). The match clock jumps over omitted stretches. |
| Full match | Two seven-second entrances and the full booked time between bells. From a TV cut, switch here to continue at that exact point in the action. |
| Highlights | A compact 27-second sequence with a shared opening and finish. Older shows without a saved match context retain this default and their original full replay. |

A new visit starts with [the show opening](#the-show-opening), and goes on to the first match.

The Booker chooses who wins. A GM commits to the simulation’s decision when the show starts. The player builds exchanges around that decision. Watching, changing cameras and jumping ahead leave the result, score, injuries and payout alone.

### The show opening

**Watch live** and **Watch matches** begin with the opening of the show, once for each visit to the page. **Skip opening** goes to the first match, and **Show opening** at the top of the match list plays it again.

| Part | What is on |
| --- | --- |
| Titles | The night, up to three wrestlers from the top of the card (five on a special event), then the show's name. |
| The arena | A camera cut to the empty ring and stage, with fireworks. |
| Tonight's matches | Every match on the card, one after another, and the main event last in a panel of its own. |

Then the wrestlers of the first match make their entrances. The match list includes the matches the player cannot replay, and says nothing about who wins.

The fireworks fit the venue. A training school has none, since its roof is too low. A community hall has a few small fountains, and a home arena adds a curtain of sparks over the stage. An arena has them on the stage, along the ramp, on the ring posts and in bursts over the stage, seen from four cameras. A stadium sends shells into the open sky. That is the most each building can hold. [What goes off](#what-a-look-costs) is what the show paid for, down to nothing at all, and with none booked no sparks go up at an entrance either. The opening takes from about 15 seconds without fireworks to 33 with a stadium's.

It plays with or without 3D. The match cards draw the same fireworks over the venue's photograph. In 3D they go off in the building, stage and ringside layout booked for the night, and every screen shows the title. Titles and match list are the same in both.

Nothing flashes. The fireworks light the hall in one slow swell however many go off. Measured eight times a second through the arena and stadium displays, no quarter of the picture swings by a tenth of full brightness more than once in a second. With reduced motion it does not play by itself, and choosing it shows three still pictures.

The opening is worked out from its own clock, so a pause holds the sparks in the air and a seek shows the same ones. It reads the report and never writes to it.

Known limits. A big opening is long when all you want is a match, hence the skip button. The fireworks throw no light on single seats or people, only on the hall as a whole, and leave no smoke. Checked in headless software WebGL, where a frame of the arena takes about two seconds; the speed on a graphics card was not measured.

To check a change, run `node --test tests/browser/show-opening.test.cjs` and, with the server running, `node tests/browser/show-opening.cjs`.

### Entrance music and sound

Every wrestler comes out to a theme of their own. It starts with their entrance, plays until the next wrestler starts to enter, and stops at the opening bell. After the finish the winner's theme plays again. A tag team uses the theme of the member listed first. The show opening has music of its own.

There are 27 themes, from metal and punk to brass funk, flamenco and dark orchestra. A wrestler who has not been given one gets one that suits their wrestling style, and keeps it from show to show. If both sides would have the same one, the side that enters first gets its next choice. To pick one yourself, open **Rankings → Locker room**, choose the wrestler and use **Entrance music**. **Listen** plays 15 seconds. The choice costs nothing and is saved with the career.

The bell, the cheers, falls, punches and fireworks are recordings too, over a low murmur from the crowd. A school, hall, fieldhouse or theatre has a small crowd, an arena or stadium a large one. Pausing stops the music, and playing on picks it up at the right place in the entrance. **Highlights** shows no entrances and no celebration, so it has no music.

**Sound effects** in the main menu's settings turns everything off, and then nothing is downloaded. A show with sound downloads just under 1 MB of crowd and effects, and about 0.4 MB for each theme it uses. If a recording is slow or missing, the sound made in the browser plays instead.

All of it is offered as CC0. [Audio credits](AUDIO_CREDITS.md) lists every file with its maker, page and changes, and what to check before a commercial release.

Known limits. Nobody has listened to all of it: the themes were picked from their pages and measured, so some may not suit. The falls were recorded on wood, not a ring. Weapon hits have no recordings in the game yet.

To check a change, run `node --test tests/browser/soundtrack.test.cjs` and, with the server running, `node tests/browser/entrance-music.cjs`.

### Reading the match

The gold corner marker shows who has the initiative. A flurry can draw a duck and a counter. Control switches on the reply. The active wrestler’s energy falls with workload. A worn-out wrestler favours slower holds. Incoming partners bring their own energy and style. Tag specialists have a short-lived advantage during the handoff, whether they give or receive the tag. **Push the pace** leads to more exchanges and faster depletion. **Conserve energy** gives the wrestlers more time between moves. The energy shown here describes the bout. The management simulation applies the actual roster changes on advancing the week.

Powerhouses favour throws, strikers build combinations, technicians try to ground flyers, and flyers use speed against larger opposition. Technique, momentum, morale, repeated pressure and remaining energy influence which corner gets the next exchange. A title bout, qualifier, story beat or pay-per-view can draw a bigger reaction and an extra near fall in longer bouts. These are preferences. The cast, show week, card position, rules and duration make each programme reproducible.

The words over the 3D picture never name a move. The line under the action shows the match, and gives way to the count, a kickout, a rope break, a wrestler coming back into the ring and the result. The commentary says what is happening without the move's name. The names stay where they are the only way to follow or find a move: on the match cards without 3D, in the **Moves / practice** list, in the description for screen readers and in the report's key moments. There, in a run of strikes, each one is named as it lands, and every lift has its own lines for the hold, the lift and the landing.

Open **Match breakdown** on the report or in Show History. Control compares seconds on offence during the generated exchanges. Counters count successful reversals. Near falls exclude a deciding pin. Select one of the three timed calls to pause just before that moment. Its time starts at the opening bell. The full playback bar includes 15.5 seconds for the billing and entrances. The TV cut includes those same three exchanges.

### Playback controls

Use one tab to advance the week. On browsers with Web Locks, if two tabs try to save the same show together, the second tab gets a warning. Check the dashboard for the completed show before retrying. A failed write releases the lock.

Choose a camera in the player.

| Camera | Use |
| --- | --- |
| Broadcast | Watch the opening arena shot, exchanges, finisher, count and result with directed cuts. |
| Impact | Follow the receiving wrestler through a strike and track the landing from near the canvas. |
| Hard camera | See the whole ring from a fixed elevated position. |
| Ringside | Follow the wrestlers from just above mat level. |
| Arena | Inspect the ramp, video wall, lighting grid, seating and barricades. |
| Overhead | Check footwork, spacing and the tag exchange. |
| Orbit | Drag to rotate and tilt, scroll to zoom. With the canvas focused, use arrows and plus or minus. |

Use **Moves / practice** in 3D or **Jump to move** on cards to revisit a section. Set **0.25×** for slow motion. While paused, focus the timeline and press Left or Right to step by 1/30 second. Hold Shift to step a full second. Paused seeking and camera changes are silent.

| Seconds in Highlights | What to look for |
| --- | --- |
| 1.50–4.65 | Walk from the corner, lateral steps, approach |
| 4.65–7.00 | Collar and elbow lock-up, shifting pressure and release |
| 7.00–11.30 | Jab, right cross, counterpunch, front kick, recoil |
| 11.30–15.44 | Circling, or a two-partner tag exchange |
| 15.44–20.62 | Strike into a top-rope splash, high kick or overhead slam. Decisions have a separate exchange. |
| 20.62–23.18 | Pin count at 21.25, 22.03 and 22.81, submission or stoppage |
| 23.18–27.00 | Bell, decision and result card |

The live WebGL scene uses a complete ring with four corner posts and 12 ropes, four walls for cage matches, a referee, a stage, a runway, tiered seating and a crowd sized for the booked venue. The arena and character geometry remain in the scene as the camera moves. Spectators react in waves to impacts and the finish. The referee tracks the action, checks the cover and signals the result. The count drives the hand strikes, captions and mat sounds together.

### Impact camera and replay

1. In a 3D match, choose **Highlights** and pause just past 8.1 seconds, after the cross. Use the camera menu to compare **Broadcast** and **Impact**. The first follows the leading shoulder. The second shows the same exchange from the other side of the pair, closer to ring level.
2. Choose **Moves / practice → Replay last impact**. This becomes available after the first strike or slam. A missed swing and the referee’s count do not trigger it. The most recent hit at or before the current playhead in the selected cut wins.
3. Look for **REPLAY**. The player shows up to 1.4 seconds of setup and up to 0.8 seconds of follow-through at half speed without sound. The show clock stays put. TV replays use the original match clock and stop at the boundaries of the footage shown on air.
4. Let the clip finish or press **Back** or Escape. The desk, camera, playback speed, paused or playing state and time return together. Hiding the tab pauses the match. The same controls work on an archived show without changing the result.

In a full match, jump to a counter or a throw from the timeline. A duck shifts the view across the two wrestlers. The reversal caption waits for the return strike in a newly managed bout. On a lift, Impact pulls back before the opponent goes overhead and lowers the view as they fall. Broadcast has its own path round the ring for each move, chosen by measuring how much of either wrestler hides behind the other. Lifts keep heads below the clock and boots above the caption bar, and pins show both faces and the referee's count. The near post and ropes fade out of close shots and finishes. `ringside-broadcast.mjs` holds the shots and `tests/browser/broadcast-view.test.cjs` checks them. Both views use the existing high angle on top-rope dives.

The camera tracks the active pair’s heads and protects the upper and lower parts of the picture for the clock and desk. Shadows under boots, hands and bodies follow the ramp and the flexing mat. Close shots show a softer skin highlight, iris reflections and fabric trim. At full resolution the directed views soften the distant crowd, and every view takes the [show lighting](#show-lighting-and-sweat). Adaptive low resolution skips that display pass. Performance depends on the device and a slow renderer can stretch the replay in real time.

For a repeatable check, run `node --test tests/browser/{strike,ringside-lens,ringside-shadows,instant-replay}.test.cjs` in Bash. The strike test checks projected fist or sole spacing before, at and after contact with the two body types in both orders. On contact it also checks that a jab or cross has the elbow between 152° and 168° and the front of the fist between 20% and 50% of the way up the receiver's head. The camera test samples throws, a dropkick and a cover at 60 Hz and revisits the landing out of order. These sampled checks cannot rule out fingers, hair or clothing passing through another surface in other poses.

### Venue and close-up detail

Choose **Booking → Venue and event artwork → Arena tier** before the show. The seats below are rendered spectators. The business simulation calculates ticket sales separately.

| Venue | Rows | Floor rows | Spectators |
| --- | ---: | ---: | ---: |
| Training school | 3 | 0 | 192 |
| Community hall | 6 | 0 | 432 |
| Regional fieldhouse | 9 | 0 | 724 |
| Civic theatre | 12 | 0 | 1,128 |
| Broadcast arena | 30 | 4 | 5,680 |
| National stadium | 71 | on the pitch | 27,326 |

Those are the seats with the usual rounded-square [barricade](#ringside-layout). Another shape or a wider floor moves the rows and changes the number a little. The [football ground](#buildings) has no corners and seats 15,018. Every seat is taken whatever the ticket sales were.

The rooms share a ring footprint. The tiers change the seating bowl, overhead rig and stage wings, and each room has its own finish:

| Venue | Stage set | Ramp | Room |
| --- | --- | --- | --- |
| Training school | Pipe and drape with lamps on stands | Rubber gym mats | Maple court floor, padded walls with wall bars, warm dome lamps, most of the house light up |
| Community hall | Painted timber flats and a sign framed in steady bulbs | Boards with grip strips | Parquet, timber wainscot, framed bills on the walls, strings of warm bulbs overhead |
| Regional fieldhouse | Aluminium truss towers with cloth banners between them | Steel tread | Court floor, brick walls with blue padding, title banners and pennants in the show’s colour |
| Civic theatre | Gilt columns, crimson curtains and a cornice over the screen | Red carpet with gold borders | Dark boards, gilt panelling and wall sconces |
| Broadcast arena | LED towers | Steel tread | A dark bowl of 34 rows under a high deck, with light thrown up on it |
| National stadium | LED towers that rise outwards under a truss canopy, with columns of speakers | [Twenty-two metres longer](#the-stadium) | A mown pitch inside two tiers of stands, with a truss on four masts over the ring |

Every set fits the same footprint. The doorway, the screens, pyro and haze are in the same place around the stage in every room, and hired equipment mounts on all of them. The bulbs, sconces and floodlights are steady. Room finishes are part of the venue: they cost nothing, change no ticket sales, ratings or results, and are not saved. Shows booked before this change replay in the new finish for their venue.

Seats are 52 cm wide, down from 58 cm, so every room holds more people than before. The arena grew from 18 rows and the stadium from 24. Both start with folding chairs on the flat floor behind the barricade. The bowl rises behind a padded wall carrying an LED ribbon board. The house lights stay down, and [the stands](#light-on-the-stands) sit well below the ring in brightness.

Every room also has a ringside crew. Seen from the ramp, the commentary desk and the bell table, with the timekeeper and announcer, stand in a line on the left side of the ring. Camera operators with shoulder cameras stand either side of the foot of the ramp, and two security staff face the crowd at the barricade. They use the crowd's figures and lighting but stay still. Use **Arena** to see the ring steps, padded floor mats, apron and runway. Watch the entrance in **Full match** to see the stage light sequence. Spectators in different sections clap, raise signs and react to the action. Reduced motion hides steady spectator phone lights and freezes ambient crowd and stage movement.

### Buildings

Each size of venue has a choice of building. Pick one on the booking board under **Building and ringside**. It is free, changes nothing in the result, and is saved with the show. Each size remembers the building last chosen for it. The layouts follow well-known kinds of building. None is a copy of a real one, and none is named after one.

| Venue | Buildings |
| --- | --- |
| Training school | **School gym:** bar joists and a steel deck |
| Community hall | **Timber hall:** beams, braces and strings of lamps. **Bingo hall:** a low tiled ceiling, tube lights and painted sheets |
| Home arena | **Brick fieldhouse:** red trusses, roof lights and pennants. **Vaulted armoury:** one arched roof on steel ribs |
| Civic centre | **Opera house:** red curtains under a painted dome. **Round concert hall:** lit arches and a fluted dome hung with discs. **Grand ballroom:** coffers, tall mirrors and six chandeliers |
| Special event arena | **Modern arena:** a scoreboard over the ring and halos of light. **Round garden:** a glowing ceiling slung on cables. **Timber-roofed hall:** eight slopes of boards up to a lantern |
| National stadium | **Open-air bowl:** two tiers all the way round, under a dusk sky. **White dome:** the same bowl under a roof of white cloth. **Football ground:** four separate stands and a pylon in each corner |

The first entrance opens on the whole building for 1.6 seconds before the camera drops to the stage. `ringside-rooms.mjs` holds the looks, `ringside-ceilings.mjs` the roofs and `arena-layout.js` the list on the booking board.

### Underground places

The six [underground leagues](WORLD_SHOWS.md#underground-leagues) fight where nobody else wants to be. None of these can be booked in a career.

| Place | What is in it |
| --- | --- |
| **Empty warehouse** | Brick walls, high windows, a loading door |
| **Underground car park** | Bare concrete under a low roof, columns, striped bumpers |
| **Drained swimming pool** | The ring stands in the empty tiled basin, with people along the edge above it |
| **Scrapyard** | Open air at night, stacked containers, crushed cars, a crane and fires in drums |
| **Old barn** | Boards and beams, straw bales and strings of small lamps |
| **Boiler house** | Rusty plate walls, pipes along them and old boilers |

All six have bare lamps, concrete slabs round the ring, a plain ramp from a door, standing crowds and a rusty fence. The fence goes up both sides of the ramp and round the barrier, so nobody gets in or out. There is no stage or screen, and the entrance colours only reach the walls faintly.

`den-plan.mjs` has the sizes, lamps and colours and `ringside-den.mjs` builds them. With software rendering, a match in the boiler house's cage took 674 ms a frame on the Broadcast camera, against 649 ms for the same match in a theatre.

### The stadium

The stadium is the place for one special event a season. Book it on the dashboard with **Take it to the stadium**. It has 20,000 seats at $30, costs $200,000 to hire and takes $50,000 of that when you confirm. Up to popularity 55 it draws no more people than the arena would, so a small promotion loses heavily. The crowd then grows with popularity. The question before you confirm gives the forecast for both buildings.

- **The long ramp.** The stage stands 22 metres further back than in any other venue and 2.9 metres higher. The ramp is one slope all the way down to the ring.
- **The entrance.** The opening shot takes in the bowl, the ramp and the stage. The next shot is on the stage. The third moves ahead of the wrestler down the ramp. The entrance still takes seven seconds, so the camera cuts past the middle of the ramp instead of following the whole walk.
- **Over the ring.** A round truss hangs from four masts on the pitch, clear of the cameras.
- **Light.** Banks of floodlights on the stands, and six searchlights behind the stage that sweep slowly and never flash. In the dome the roof takes a little of the entrance colour.

`tests/browser/rooms.test.cjs` checks every building: that its look is complete, that nothing in the roof comes between the cameras and the ring, that every stadium seat is clear of the ramp and the masts, and that the ramp is one slope with no jump at the cut. `tests/browser/hall-setup.test.cjs` covers the booking rules, the deposit and older saves.

### The ring

A ring is measured inside the ropes, and comes in three sizes:

| Ring | Who has it | Inside the ropes | Cost |
| --- | --- | ---: | --- |
| 16 feet | Every company, from the start | 4.88 m | Free |
| 18 feet | Touring companies | 5.49 m | $1,200 a night, $9,600 to buy |
| 20 feet | National television companies | 6.10 m | $2,400 a night, $19,200 to buy |

Choose one for a date under **Building and ringside** on the booking board, or buy one in [Production & Sponsors](PRODUCTION_INVENTORY.md). The 18-foot ring needs a community hall and the 20-foot one a home arena. Shows from before there was a choice replay with the 16-foot ring.

- **Posts.** Each of the four posts is one steel column that stands on a plate on the floor, passes the edge of the ring and ends above the top rope. It is 2.48 metres tall, a little over eight feet. The ropes do not touch it. They meet 38 cm short of it, where a turnbuckle ties each one back to the post with a pad over its inside end. A company's printed covers or screens run the whole height. The walls of a steel cage stand on top of the posts.
- **Height.** The mat is 1.02 metres off the floor, or 40 inches.
- **What moves with the size.** The mat, ropes, posts, apron, steps and floor mats. The barricade and seats move out too, so the space at ringside stays as booked. The hard and overhead cameras stand further back.
- **What the wrestlers do.** Anything in the middle of the ring is the same in all three. In a bigger ring they run further to the ropes, walk further to a tag, dive further from the corner and have more ground to cover in a [fight at ringside](#fight-at-ringside). They take the same time over it, so they move faster: a run to the ropes for the spinebuster peaks at 3.0 metres a second in the 20-foot ring and 2.3 in the 16-foot one. Results and timing never change.

**Seeing past it.** A rope, corner post or cage wall fades where it crosses in front of a wrestler, and only there. The rest of it stays, and it comes back as they move on. A rope somebody leans on or holds is part of the move and stays. A corner goes as one piece with its pads and ropes. The fade is worked out from the picture on screen, so a pause or a seek shows the same thing, and it is gradual, so nothing blinks. `ui/js/ringside-clearview.mjs` does it for every camera, and `tests/browser/clear-view.test.cjs` checks it.

The measurements come from [Wikipedia](https://en.wikipedia.org/wiki/Wrestling_ring), [Dimensions.com](https://dimensions.com/element/professional-wrestling-ring), [WWE's own look at its ring](https://www.wwe.com/classics/deconstructing-the-wwe-ring) and a [16-foot ring sold by Prolast](https://prolast.com/pro-wrestling-ring-16-x-16-made-in-usa). They agree on 20 feet for the largest companies and 16 to 18 for smaller ones. The length of a turnbuckle has one weak source.

`ui/js/ring-plan.mjs` holds the numbers, and everything else reads them. `tests/browser/ring-sizes.test.cjs` measures each ring, and checks that moves in the middle are identical and that runs and dives land where they should. The tests for tags, corners, hand-overs and the ringside fight run in more than one size. `node tests/browser/hall-setup.cjs` hires a 20-foot ring for one night.

Known limits.

- The referee keeps to the same routes in every size, so stays nearer the middle of a big ring.
- The three sizes were looked at in pictures from the fixed and broadcast cameras, on software rendering. Reduced motion and a real graphics card were not.
- [Ring practice](#ring-practice) and the sculpted-model viewer have the 16-foot ring only.

### Ringside layout

One side of the ring faces the ramp, and the hard camera looks straight across another side. The hall used to be turned 45 degrees, so a corner faced the ramp.

On the booking board, **Building and ringside** sets up the floor for a date. A small plan beside the controls redraws as they move.

- **Barricade.** A rounded square, a circle or a hexagon. Every shape has a gap for the ramp, with a rail down each side of it, and posts where its panels meet. The seats, floor and grandstands follow the shape.
- **Space.** From 2.8 to 5 metres between the ring and the barricade, in steps of 10 cm. The usual gap is 3.6 metres. The desks, seats, cameras and the [fight at ringside](#fight-at-ringside) move with it.

- **Ropes, pads and posts.** Eighteen looks, from **Usual ring** to **Hemp and timber** and **Night club**, in the show's colours.
- **Mat.** Faded blue, faded black or greyish white. The mat is plain cloth with nothing written on it.
- **Edge of the mat.** Plain, one line, two lines, a border or coloured corners.
- **Logo.** Off unless you tick it. The company's logo is then printed in the middle of the mat, faded into the cloth. A promotion of your own has its initials.

A picture of the ring from above shows the choice. `ui/js/ring-looks.mjs` holds the looks and `ui/js/ring-picker.mjs` the controls.

Until something is chosen, every venue has the rounded square, which follows the ring. A choice stays for later dates until it is changed. Apart from a bigger ring it is free, and it changes no ticket sales, ratings or results. It is saved with the show, so an old show replays with the layout it had. Shows held before this change have no layout saved and replay with their venue's usual one, including the turned hall.

The commentary desk seats three at the usual gap. In the narrowest circle there is only room for one commentator, and in the narrowest hexagon there is no commentary desk.

Two flights of steel steps stand beside the corner posts, square to the ring: one towards the ramp, and one on the timekeeper's side.

`tests/browser/ringside-space.test.cjs` checks for every shape and gap that seats and desks stay clear of the wall and the ring, that the barricade is closed except at the ramp, and that the fight reaches the wall with the camera inside it. `tests/browser/hall-setup.test.cjs` checks how the choice is stored. `node tests/browser/hall-setup.cjs` books two shows with different layouts, watches both in 3D, replays the first, then books the stadium and watches a match there.

### Stages, ramps and lights

**Stage, lights and fireworks** on the booking board sets up the entrance for a date. **Choose from 45 stages** opens a picture of each one, and **Or one of the 60 built for the world's big events** opens the stages made for the [ready-made companies' special events](WORLD_SHOWS.md#special-events).

| Stage | What it is | Comes with |
| --- | --- | --- |
| The building's own | The set that goes with the building, as before | Slope |
| Chevrons | Lit arrowheads one behind another, pointing in at the door | Slope, lighting squares, beams on the ramp and into the sky |
| Skyline | Towers of screens that grow out from the door, with beams on top | Slope, full video screen, beams into the sky |
| Sunburst | Frames spread like the rays of the sun, with a screen on each | Runway, lighting squares, beams into the sky |
| Checkerboard | A wall of squares, screens in half and moving lights in the rest | Slope, full video screen, beams on the ramp |
| Wave of light | Rows of light tubes whose ends draw a wave across the stage | Slope, lit floor, beams on the ramp and into the sky |
| Frames in frames | Square frames one inside another, each nearer than the last | Slope, solid metal, beams on the ramp |
| Honeycomb | Six-sided cells packed with screens and lights | Slope, lighting squares, beams on the ramp |
| Circles | Round frames of every size, with rings of light in them | Runway, lit floor, beams into the sky |
| Long lines | Long screens stacked like lines of writing, each pushed along | Slope, solid metal, beams on the ramp and into the sky |
| On the slant | Tall screens and light tubes that all lean the same way | Slope, solid metal, beams into the sky |
| Diamonds | Screens turned on their corners, on crossed frames | Slope, full video screen, beams on the ramp |
| Light tunnel | Ribs of light opening out from the door, under a sunburst | Slope, lit floor, light tubes along the ramp |
| Steel gantry | Scaffold towers, racks of lamps and gates over the ramp | Slope, solid metal, lamps overhead, struts along the ramp |
| Curved wall | One great wall of screens wrapped round the door | Slope, lit floor, screens along the ramp |
| Twin towers | Two lit towers, a gate of lamps and fans of lasers | Slope, solid metal, lasers on the stage, lamps along the ramp |
| Castle | Stone walls, round towers, a raised portcullis and fire | Slope, wooden boards, fire everywhere |
| Neon street | A street at night, with shop fronts and neon signs | Level aisle, rubber matting, lamps on the stage |
| High rollers | Turning wheels, giant cards and rows of bulbs | Slope, red carpet, lamps along the ramp |
| Coliseum | Two storeys of arches, whole on one side and ruined on the other | Slope, red carpet, fire along the ramp, lamps on the stage |
| Galleon | The side of a wooden ship, with a pier to the ring | Runway, wooden boards, lamps along the ramp |
| Fairground | A big wheel, a helter-skelter and a striped tent | Level aisle, wooden boards, light tubes along the ramp |
| The machine | Great gears that turn together, pipes and a furnace | Slope, solid metal, fire on the stage, lasers overhead |
| Scrapyard | Stacked cars, rusty sheets and fires in the aisle | Level aisle, solid metal, fire along the ramp |
| Crystal cave | Shards of lit crystal over a glowing runway | Runway, lit floor, lasers on the stage |
| Hall of screens | Columns of screens with one picture across them all | Runway, lit floor, screens along the ramp, lasers overhead |
| Concert frame | Four towers and a square of lighting frame, with video walls and speakers | Slope, solid metal |
| Catwalk | A long lit walk to the ring between raised blocks and hanging screens | Walkway over the crowd, lit floor, lamps along the ramp |
| Curved frame | A lighting frame that bows out over a curved, lit deck | Slope, lit floor, light tubes along the ramp |
| Petal steps | Rounded steps of light under one broad row of lamps | Slope, lit floor |
| Whirlpools | Small screens spiral out of two great round frames | Runway, lit floor |
| Shattered screen | The big screen has burst, and its pieces hang in the air | Slope, lit floor |
| Rig crash | The lighting rig has come down, and everything still works | Level aisle, solid metal |
| Upside down | Half of the stage hangs from the ceiling the wrong way up | Runway, red carpet |
| Rev counter | Bars of light fan out over the door like a rev counter, with a car on each side | Slope, solid metal, beams on the ramp and into the sky |
| Sweeping header | A great curved header over chequered columns | Slope, full video screen, beams on the ramp and into the sky |
| Ovals | Tall ovals one inside another, beside a great round screen | Slope, lighting squares, beams on the ramp |
| Four turning screens | Four tall screens on masts that turn from side to side | Slope, solid metal, beams on the ramp and into the sky |
| Torn in two | A wall torn down the middle that parts when an entrance begins | Slope, full video screen, beams into the sky |
| Sixteen screens | Small screens round the big one, at different depths, that drift in and out | Slope, lighting squares, beams on the ramp |
| Two tunnels | A round tunnel of light at each side of the door | Slope, lit floor, beams on the ramp and into the sky |
| Giant letters | The company's initials in blocks as tall as a house | Slope, solid metal, beams on the ramp |
| Giant robots | Two robots made of screens and speakers guard the door | Slope, solid metal |
| Metal spider | A spider of lighting frame crouches over the big screen | Slope, solid metal |
| Steel serpent | A great snake of lighting frame coils round the stage | Slope, rubber matting |

They are our own designs for kinds of set that wrestling shows have used for decades: a wall of screens, a tunnel of light, a castle, a ship. The eight from **Rev counter** to **Giant letters** were planned after studying the layouts of famous television sets. None copies a real show's artwork, name or logo.

**Painted or built from screens.** Every stage can be built both ways. With [screen-built scenery](PRODUCTION_INVENTORY.md#what-each-module-shows-in-a-3d-match) each piece of the set is a screen, and an entrance takes the whole stage over with the wrestler's face, name and colours. Without it the pieces are painted wood, metal and cloth. The big companies own it, middling ones hire a centrepiece for a big night, and small ones build by hand.

- **Ramp.** A slope down to the floor, a level aisle between the fans, a runway as high as the canvas, or a walkway above the crowd that comes down to the ring. The walkway needs the height of an arena or a stadium. Smaller buildings use the runway.
- **Floor.** Solid metal, a full video screen, squares that light up in different colours at different times, a lit floor in the wrestler's colour, red carpet, wooden boards or rubber matting.
- **Lights along the ramp.** Moving lights in pairs down both sides. They shine on the ramp, up into the sky, or take turns, and there are eight ways for them to move.
- **Other lights.** Light tubes, lamps, lasers, fire, extra screens and struts. Each can go along the ramp, on the stage, overhead, everywhere or nowhere.

Choosing a stage sets its own ramp, floor and lights, and each can then be changed. **Put back this stage's own ramp and lights** undoes the changes. Every stage is built to the size of the building, so a school gym gets a small castle and the stadium a large one. Hired screens, lamps, banners and the standing area still go up around it. To put a stage together yourself, use the [stage builder](ARENA_WORKSHOP.md#build-a-stage).

The lights take each wrestler's entrance colour. They lean, sweep and change colour over seconds and never flash, and reduced motion holds them still.

The choice stays for later dates until it is changed and is saved with the show. It has [a price](#what-a-look-costs) and adds presentation points. It changes no match result and no ticket sale. Shows held before this keep the stage they had.

### What a look costs

The building's own stage, a plain ramp, the barricade, the ropes and the mat are free. So are the fireworks the crew bring as part of the running costs: a few fountains on a weekly show, fountains and a curtain at a special event. Everything else has a price, shown beside it on the booking board before you choose it.

| Example | School gym | Community hall | Home arena | Theatre | Arena | Stadium |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Scrapyard, a small set | $400 | $650 | $1,000 | $1,300 | $3,900 | $7,800 |
| Castle | $1,000 | $1,700 | $2,500 | $3,350 | $10,050 | $20,100 |
| Sweeping header, a large set | $1,400 | $2,350 | $3,550 | $4,700 | $14,100 | $28,200 |

- **A stage's price includes its own ramp, floor and lights.** Changing one adds a line to the bill.
- **A bigger building takes more of everything**, so the same stage costs more there.
- **A stage you have used before costs a quarter.** It comes out of the truck.
- **[Screen-built scenery](PRODUCTION_INVENTORY.md#what-each-module-shows-in-a-3d-match) halves a stage's price**, since the artwork is a picture and not a build.
- **Your own stage** from the [stage builder](ARENA_WORKSHOP.md#build-a-stage) costs by the piece. Screens cost most, and there is an upper limit.
- **Fireworks** cost $1,500 for fountains and a curtain, $6,000 for the full display and $18,000 for a stadium sky, less 5% for each level of the fireworks package in Touring. A display is booked for one night only, so an expensive one never repeats by itself.

The panel under the stage picture shows tonight's bill, the money in the bank, what a steady night should leave and the points gained. **You cannot run a show whose look and hired equipment cost more than there is in the bank.** **Use the building's own stage, free** always puts that right. The report charges the bill once, as **Stage, lights and fireworks**, and keeps it with the show.

A stage chosen in a career before there were prices now has one. If a finished show used it, it costs the quarter. A finished show from before then keeps its full display.

`bill()` in `ui/js/arena-layout.js` holds the prices. `tests/browser/show-budget.test.cjs` checks them, and `node tests/browser/show-budget.cjs` pays for a night in a real career.

`ringside-stages.mjs` builds the solid stages, `stage-classics.mjs` the eight planned from television sets, and `event-stages.mjs` with `event-scenery.mjs` the 60 for special events. `tests/browser/stage-classics.test.cjs` checks what turns into a screen for each company, that lights, frames and cars never do, and that the torn wall opens and shuts. `tests/browser/event-stages.test.cjs` checks the event stages in every building.

Eighteen of the stages are lists of separate frames, screens, tubes and lamps from the [stage kit](ARENA_ASSETS.md#how-the-pieces-go-together). `tests/browser/stage-build.test.cjs` checks that every one stands up in every building with nothing loose, that no frame goes through a screen, and that 120 rounds of random changes in the builder break neither rule. `tests/browser/stages.test.cjs` builds every stage in every building. It checks that the door, the walk, the picture on the screen and the standing area stay clear, that lasers and fire keep away from the walk, that boots and the ramps are at the same height, and that nothing moves quickly or keeps moving with reduced motion. `node tests/browser/hall-setup.cjs` chooses a stage, floor and lights on the booking board and watches them in 3D.

Known limits. In an arena the lighting truss over the ring crosses part of the overhead lights in the opening shot. The pictures on the booking board show an arena, whichever building is booked, and painted scenery. Building a stage from screens added 4 to 6% to the time to draw a frame in software rendering. It was not measured on a graphics card.

At full resolution, a close camera switches each nearby body from 26,756 to 107,024 triangles. The original vertices stay at the same indices for gear and facial targets. New points curve along the surface and retain the rig weights and texture coordinates. The Studio model also uses this level. Distant shots and half-resolution playback use the base mesh. A shared surface texture adds small changes in colour, pore relief and roughness. Skin highlights are softer under the same lighting.

The six staff referees have distinct models. Replays use the name recorded in the show report, so a later staffing change leaves an earlier match intact. Older reports with no assigned referee use the default official.

### Show lighting and sweat

The 3D match is lit like a televised show, with the house lights down. To see it, book a singles match of ten minutes or more, choose **Watch live → Try 3D → I’ll risk it** and select **Full match**.

1. Pause during an entrance. The hall is dark and a follow spot stays on the wrestler on the ramp. The video wall and the strip lights on the stage keep their full brightness.
2. Jump to any exchange and choose **Arena**. The truss lights the ring and its apron. The first rows catch the spill. In the arena the hall is dimmed to 56% before the contrast curve, in the colour of the room's own lamps. Each building sets its own level.
3. Choose **Impact** during a lock-up or a hold. Skin and fabric darken where an arm lies against the ribs, under the chin, between the two bodies and where a boot or a back meets the canvas. The wrestlers have less fill light and a harder key from above than in the Studio.
4. Stay on **Impact** or **Broadcast** while one wrestler has a guard up or stands across the other. An arm throws a shadow on its own chest, the head shades the neck and collarbone, and the wrestler nearer the lamp shades the other. Step through a lift at 0.25× to watch the shadow move across both bodies.
5. Pause in the first minute, then jump to the closing stretch. Both wrestlers are dry on the ramp and wet by the end, with a tight highlight on the shoulders, arms and scalp and a finer sparkle in close-up where the sweat beads.

| Measured from the fixed Arena camera, same frame | Evenly lit hall | House lights down, before the stands were lit |
| --- | ---: | ---: |
| Ring canvas brightness against the stands | 4.0× | 10.7× |
| Video wall brightness against the stands | 3.0× | 8.1× |
| Ring canvas brightness (0 to 1) | 0.40 | 0.39 |

The stands have since been [lit again](#light-on-the-stands). In the fieldhouse the ring is now about 4.7 times as bright as they are.

How it works:

- One display pass draws the picture from the colour and depth of the frame in hand. It never reads an earlier frame and has no random or timed input, so a paused frame is stable and a seek gives the same pixels.
- Contact shading reads the depth buffer at half resolution. Each pixel looks at 12 points within 27 cm and darkens by how steeply they rise above its own surface. It used to weigh them by closeness as well, and anything within about 25 cm of something else went black: a chest behind a raised arm, the canvas round a pin, hair on a shoulder. A crease now keeps some of its light. A four-by-four pattern turns the points and the display pass averages each tile, with far-side samples left out at a silhouette.
- The house lights use the world position of each pixel. `show` in `ringside-show.mjs` holds the three numbers: full light to 3.4 m from the centre of the ring, none of it left by 9.6 m and 42% of the original brightness beyond. The follow spot is full within 1.3 m of the wrestler on the ramp and gone by 4.4 m.
- The picture is drawn with four samples a pixel. Ropes, hairlines and waistbands used to break up into steps and dots. Along a straight tilted edge the steps fell from 0.27 to 0.06 of a pixel. The 640 × 360 path has no smoothing.
- Cast shadows come from a 1,024 × 1,024 depth map drawn from the key light on every frame, a 5.2 m square centred on the action. Only the wrestlers and the official are drawn into it, with the poses, expressions and gear already solved for that frame. Skin, boots and waist gear test nine texels of the map and lose up to 78% of the key where something stands in the light. The fill, back light and kicker stay, so a shadow is never black. Surfaces already turned away from the key keep their soft terminator.
- The video wall and stage strips mark themselves as lamps. Other pixels count as a lamp only when they are clipped white, which a paper sign is not.
- The picture then gets a firmer contrast curve, 7% more colour and darker corners. The clock, desk and captions are drawn afterwards and are not graded.
- Sweat is a number from 0 to 1 per wrestler from the match clock alone. It starts shortly after the opening bell, reaches its peak at 80% of the booked time and stays through the finish. The peak is `0.3 + minutes / 22`, so a three-minute opener raises a shine and a match of about 15 minutes or more soaks both. A wrestler who came in tired starts sooner and peaks up to 0.15 higher. The official gets 30% of it.

To check a change, run `node --test tests/browser/show.test.cjs`. It covers the light at the ring posts, the front row, the back of the hall and under the follow spot, and sweat at 60 samples a second through a 13-minute match, across match lengths, in highlights and without a match clock. It also checks the lamp's view against the athlete shader's key direction and that every part of a wrestler both casts and is wired to receive. With the server running, `node tests/browser/studio-play.cjs` measures the ring, the video wall and both stands in a rendered Arena frame. `node tests/browser/shading.cjs` measures a wall behind a bar, a tilted edge and long fair hair. `node tests/browser/key-shadows.cjs` renders a wrestler alone and with a second wrestler standing 1.3 m up the line to the lamp. Alone, self-shadowing takes 4% of the brightness. Behind the other wrestler it falls by 36%. The same poses give identical pixels, and a map centred elsewhere changes nothing.

Known limits. This is a lighting and surface pass on the existing models, and the result is closer to a broadcast, not photographic. Cast shadows fall on the wrestlers and the official only. The canvas, ropes, posts and crowd do not receive them, so the deck keeps its existing projected shadows, which do not show a raised arm or a body held overhead in outline. Hair and eyes cast but do not receive. A partner on the apron or anyone more than 2.6 m from the action is outside the map and stays lit. There is one lamp, where a real truss has many, so shadows have a single direction and an edge about a centimetre wide at every distance. Contact shading is a screen effect, so it cannot see what is behind another surface or off the edge of the picture, and its reach shrinks in the closest shots. Sweat covers all skin evenly. It does not wet fabric or hair, drip, or follow who took the beating. Each building has its own lamp colour and house-light level, but the lamps over the ring are in the same plan in every venue and on every show. The follow spot lights anything standing in its circle. The 640 × 360 path skips the pass, so there the hall stays evenly lit and the wrestlers keep the Studio light, although they still sweat. In this container's software renderer a redraw rose from about 227 ms to 333 ms on Broadcast and from 101 ms to 159 ms on Arena. About 40 ms of that is the display pass and the rest is drawing the cast a second time for the shadow map. The cost on a graphics card was not measured. A device that slows down enough to switch to 640 × 360 loses all of this until it is paused.

On machines without WebGL 2, the fallback plays cards and captions. Previously created photographic inserts remain available in the fallback for the original Tempest vs Victor Kane and Raven Blade vs J. Strike singles matches, and L. Cross vs Victor Kane in a cage. A finish photo requires the matching move and winner. In 3D the action continues without photo freezes.

### Light on the stands

The crowd used to be one dark mass, and an entrance changed the light on the stage but not on the seats. To see the difference, open a match in 3D, choose **Full match** and pause during an entrance, during an exchange and after the bell. Use **Arena** for the whole hall.

- **People, not a mass.** Light off the ring falls on faces and chests and thins with distance. Lamps behind each block catch hair and shoulders, so each row stands clear of the row above. The steps in the arena and stadium are paler.
- **The room's own light.** The stands take the colour of the lamps in that room: warm in the school, hall and theatre, neutral in the fieldhouse, cool in the arena and stadium.
- **The colour on stage.** Fans, seats and walls turn to the entrance colour with the stage, and to the winner's colour after the bell.
- **Pools.** Soft pools of light drift round the hall over tens of seconds. The screens and towers also light the seats beside the stage.
- **Phones and aisles.** More phones are held up during an entrance. The rooms with nine rows or more have small steady lamps on the aisle steps.
- **No holes.** The ends of the stands beside the stage are closed. Before, you could see out of the building between the seats and the set in the theatre, arena and stadium.

| Average brightness of the fans, 0 to 255 | Before | Now | In the winner's red |
| --- | ---: | ---: | ---: |
| Training school | 24 | 42 | 34 |
| Community hall | 19 | 37 | 29 |
| Regional fieldhouse | 14 | 29 | 22 |
| Civic theatre | 18 | 39 | 28 |
| Broadcast arena | 15 | 43 | 31 |
| National stadium | 15 | 74 | 52 |

The stadium is brighter because its stands are under floodlights.

There is no strobe. The hall never gets brighter for a colour. It eases down into one over about 0.9 seconds, by at most 0.5 of 255 per frame, because a strong colour looks brighter than white at the same level. Phones come up and go down with the same ease and never flicker. Reduced motion keeps the colours, holds the pools and the crowd still and hides the phones.

`houseColour`, `poolLight` and `standsLight` in `ringside-show.mjs` hold the plan, and the display pass in `ringside-focus.mjs` applies the same formula to every pixel beyond the ring. All of it follows the match clock, so a seek gives the same picture.

To check a change, run `node --test tests/browser/show.test.cjs tests/browser/venue.test.cjs`. With the server running, `node tests/browser/hall-light.cjs` renders all six rooms. It measures the fans in the picture, both colours, the change after the bell frame by frame, a seek and reduced motion.

Known limits. The fans are still simple figures, and in the front rows it shows. The light is worked out from where each pixel is, not from lamps with shadows, so nobody in the crowd shades anyone else. The visible beams and the pools on the seats are not matched to each other. The 640 × 360 path has no display pass, so its hall keeps one plain colour with a dimmer crowd. It was checked in headless software WebGL, not on a graphics card.

### Hair, beards and ring wear

A wrestler in the 3D match is meant to look like their portrait. To see it, book **Brick Hollow vs. Gus Marlow**, or **Kit Sable vs. Milo Crane**, and compare the ring with the pictures on the match cards.

- **Heads.** There are ten heads for men and eight for women. Everybody is one of them with a share of a second, so two people cast from the same head still differ. The 44 wrestlers with photographs were cast to match them, and the rest from their complexion and permanent ID.
- **Skin.** Fifteen photographed skins of different ages and complexions, each tinted to the wrestler's own. They share one relief map for the muscles, pores and body hair. Muscle shows more on a strong, lean body than on a soft one.
- **Hair, brows and beards.** Seventeen haircuts, from bald and a buzz cut to locs, braids and a ponytail. Ten of them, from curls to locs and braids, are grown lock by lock and kept out of the head and back. The 44 with photographs carry the hair and brow colour read from their picture, and stubble or a full beard where the picture has one. Kit Sable has a painted cheek, and three others a band of paint across the eyes. The 956 with drawn portraits take the hair colour and beard sampled from the drawing by `tools/scan-scouting-looks.cjs`. A bearded portrait always gets the male body.
- **Long hair** rests on the back and hangs by its own weight, and spreads past the head on the mat. `ringside-hair.mjs` works out the fall from the pose alone.
- **Ring wear** comes in five kinds: singlet, trunks, tights, shorts, and a top with tights. Women always wear a singlet, or a top with tights. Photographed wrestlers wear what suits their picture, which mostly stops at the chest, so the lower half is a guess. The rest are dressed from their style and permanent ID.

**Creation Studio → Wrestler** has matching choices for **Face**, **Haircut**, **Hair colour**, **Facial hair** and **Ring wear**. Designs saved before a choice existed keep the look they were signed with.

The look is worked out when a match is shown and is not stored in the report, so an archived show also displays it. Results, timing and saved shows are unchanged.

Known limits. Some portraits and models still disagree: a few drawn portraits show a man where the name and model are a woman's, or no mask where the model has one. Beards are a raised patch with painted strands, and look flat in the closest shots. There are no tattoos or jewellery. All of this was checked in headless software WebGL, not on a graphics card.

To check a change, run `node --test tests/browser/{wrestler-look,ring-wear,looks}.test.cjs` in Bash. With the server running, `node tests/browser/studio-play.cjs` also compares the chest, hair and jaw on the rendered ring model before and after a change of gear.

### Bodies and builds

Lean, Athletic and Heavy used to be one body stretched sideways, head included. Now a flyer, an all-rounder, a powerhouse, a brawler with a belly and a giant are different bodies, for men and for women. To compare them, open **Creation Studio → Wrestler** and change **Build** and **Style**, or put a Heavy and a Lean wrestler in the same match and look from the side in **Orbit**.

- **Shape.** Six real shapes, from spare to full muscle and to a big belly, are blended until the volume of the body times 1.04 kilograms a litre comes to the wrestler's weight. Muscle follows strength. Heads hardly grow with height.
- **Height, weight, strength and belly.** No wrestler in the game has these, so they are worked out from the permanent ID, style and build. They are for drawing only. They are never saved or shown, and the match never reads them. Men come out at 66 to 189 kg and women at 48 to 120.
- **Joints.** The 47 joints the moves are made on have not moved, so holds, landings and results are the same. The skin hangs on 63: collarbones, shoulder blades and halfway joints at the shoulders, elbows, hips and knees are worked out from the finished pose. An arm now keeps its length and thickness whichever way it points, and the turn of a forearm is spread along it.
- **Everybody is drawn equally tall**, a man at 1.87 m and a woman at 1.82. Different heights, arms and legs need every hold checked again, and are still to come.

`ringside-physique.mjs` shapes the body and `ringside-flesh.mjs` hangs the skin. `tests/browser/body-joints.test.cjs` measures the chest, waist, hips, thighs, calves and neck of all ten kinds against [ANSUR II](https://www.openlab.psu.edu/ansur2/), a survey of about 6,000 people, for the same height and weight. It also checks that arms do not change size as they move and that hands, feet, chest and hips stay where the match has them. `tests/browser/physique.test.cjs` checks weights, seams, folds, mirroring, covers and boots.

Known limits. Flesh does not swing or press flat. In a cover, the lightest woman's hooking arm brushes the leg for a few frames when she pins the heaviest men, so `npm run test:pins -- --builds --strict` does not pass. The ordinary `npm run test:pins` does. The military press was fitted to the old bodies and has not been fitted again to a big belly.

### Ring gear

Gear is a layer of cloth over the skin. It used to be painted on.

- Each piece is cut from the wearer's own body along its hem, stood a few millimetres off, stretched across the hollows and closed at the edge with a thickness. It has a waistband or trim, seams, and creases where the body folds.
- Trunks, tights and shorts are worn at the waist, just over the navel and level all round. They used to sit on the hips.
- Pads, wrist tape and laced boots are solid pieces fixed to their joint.
- Skin that is always under gear is left out, so it cannot come through.

`ringside-outfit.mjs` cuts the pieces and `ringside-wear.mjs` holds the fabrics and trim. The checks are in `body-joints.test.cjs` and `wrestler-look.test.cjs`.

Known limits. Shorts do not swing yet. Gear follows the body closely, so it does not lift or bunch in a hold.

### Names, logos and two-colour gear

Every wrestler has gear of their own: two colours and a trim, a print, a logo and a style of lettering. To see it, open **Creation Studio → Wrestler → Ring model**, or watch an entrance in 3D.

- **Colours.** A main colour, a second colour and a trim, such as black and red, blue and white or teal and orange. Between them the 1,000 wrestlers have 41 kinds of pair.
- **Prints.** Thirteen of them: two halves, quarters, a fade, flames, tiger stripes, paint splatter, a sash, hoops, diamonds, broken glass, claw marks, waves and stars. About a third of the wrestlers wear plain panels.
- **Name and logo.** Six in ten have their name on the gear, and the rest their initials or their logo. It goes across the back of the waist or shoulders, on the chest or down a leg, with small logos on the knee pads and boots. Coats and robes carry it on the back. Lettering takes a colour that can be read on both halves of the gear.
- **Logos.** The 36 logos are simple original shapes, drawn in code in `wrestler-badges.mjs`. None copies a real wrestler's.
- **Your own.** The Studio's **Gear design** has the second colour, the trim, the print, what is on the gear, the lettering and the logo. **See the back** turns the model round. Wrestlers signed before these choices look as they did.

`ringside-art.js` picks a wrestler's colours, print and logo from their permanent ID. `ringside-marks.mjs` places the lettering and logos from a list of what, where, how big and at what angle, so a list made by hand could replace it. `tests/browser/attires.test.cjs` checks that every name and logo fits its place and can be read on both colours.

Known limits. You cannot place a logo by hand or upload one for the gear yet. A name on the back of trunks is small, and hard to read from the wide cameras.

### Entrance pyro, haze and finish lights

Book a singles match, choose **Watch live → Try 3D → I’ll risk it** and select **Full match**. Watch both entrances on **Broadcast**, then again on **Arena** for the whole stage.

1. As the music hits, the hall eases into the wrestler’s colour over 0.85 seconds: the lamp columns on the stage, the truss beams and the steady light bars on the ramp. The colour is the wrestler’s gear. Gear in black, white or grey gives way to their accent colour, then to the show’s colour. It is brightened to full strength, so dark gear still gives a strong light.
2. Low haze builds over the stage and the ramp in the first 0.8 seconds and fades away over the last 1.5 seconds of the walk. It takes most of the wrestler’s colour.
3. The pyro fires 1.28 seconds in, as before, and suits how the wrestler works. Powerhouses and brawlers get six gerbs, columns of sparks about five metres high at the front of the stage with a glowing core. High flyers and luchadors get a waterfall of sparks from under the entrance header, behind them. Strikers and kickers get eight comets in their colour, crossing from the side pylons. Everyone else keeps the fan of fountains. Each spark is a glowing streak with a white-hot head, drawn back along its path, and it cools as it flies. The comets have long tapering tails that shed embers, and the waterfall is a curtain of 24 strands with a warm glow behind it. There are 1,800 sparks where there were 720, and the house lights no longer dim them. The nearest columns stand just clear of the outstretched arms, so the close cameras see them.
4. There are **no strobes, camera-flash overlays or impact exposure changes**, even at normal motion. The local particle glow smoothly rises and falls, while the camera exposure remains fixed and the crowd phone lights stay steady. The entrance colour fades out over the last 1.1 seconds.
5. From 0.3 to 1.2 seconds, the truss beams nearest the stage swing round onto the wrestler and follow them down the ramp, with a little drift left in. Beams more than 13 m from the wrestler keep their sweep, so no beam lies flat across the lens.
6. **Moving-head stage lights** hired or bought in Production & Sponsors add two beams from the ends of the portal header. They cross on the wrestler in the same colour for the pose and follow the walk. They matter most in the community hall, which has no moving beams of its own. [Supplemental production modules](PRODUCTION_INVENTORY.md) has the price and limits.
7. Each entrance now opens on the whole stage for 1.6 seconds, from over the ring, then cuts to the wrestler in time for the pose. It is taken from further back when the screen is taller, and from the other side for the second wrestler. Every screen in the building plays [that wrestler's own video](#screens-and-wrestler-videos).
8. On **Arena** the camera backs away ahead of the wrestler and cranes up over the ring, so it clears the corner posts, the ropes and a cage. It used to fly through both posts on the centre line.
9. The action and sound mark a slam, not a lighting flash. After the bell the hall takes the winner’s colour over 0.9 seconds. A match with no winner keeps its lights.

Reduced motion turns off the pyro, haze drift, spectator phone lights and moving beams. The lamps, beams and haze still change colour gradually. Everything is worked out from the match clock and the two wrestlers, so a seek lands on the same lights as playback. Exchanges and **Moves / practice** leave the stage alone.

To check a change, run `node --test tests/browser/stage-fx.test.cjs`. It checks:

- the pyro chosen for each style and the colour fallbacks;
- the colour, haze and pyro timing through an entrance, with one continuous wash and no strobe fields in either motion preference;
- the unchanged stage lighting on finishing slams, the gentle winner’s colour wash, and that a match with no winner and exchanges get no colour;
- a bounded local particle-glow envelope, steady crowd lights, and the removal of the broad flash shader control;
- that each pyro style lights nothing before it fires and after it burns out, with gerbs at the front of the stage and the waterfall under the header, in front of the screen;
- that every close camera has at least 90 sparks well inside the picture for each pyro style, and that sparks and the waterfall's glow leave the screens behind them lit;
- that the beams near the stage find the wrestler and the far ones keep their sweep;
- in `tests/browser/venue.test.cjs`, that hired stage lights hang from the header clear of the doorway and banners in every booked room, ease in brightness, never turn more than 3 degrees in a frame, meet the wrestler in their colour and stand still with reduced motion, and that the wide camera stays above the posts and cage;
- in the same file, that the opening shot shows the whole screen and the wrestler from inside every room, above the seats and with nothing in the way, and holds still with reduced motion;
- that no beam lies flatter than 60 degrees from straight down anywhere along the path from the top of the ramp to the ring, in all four rooms with moving lights;
- that reduced motion keeps the colours and stills the pyro, haze and beams.

With the server running, `node tests/browser/stage-screens.cjs` also measures the light the haze adds down a rendered ramp. It changes by at most 4 levels in 255 between rows. A puff used to end in a hard line where it met the slope, a step of about 11.

Known limits. The pyro is particles and streaks, not smoke or fire, and casts one low-intensity, smoothly faded point light. Close shots still crop the tops of the gerbs. The haze is a few large soft sprites, not lit volume, so it does not shadow and a beam does not show where it crosses it. The colour comes from the leader of a tag team only. A wrestler’s pyro follows their style label, not a chosen entrance. In this container’s software renderer an entrance frame rose from about 205 ms to 241 ms on **Broadcast**, mostly the haze. Exchanges cost the same as before. The cost on a graphics card was not measured. The stage no longer intentionally strobes or brightens the whole picture on beat; this is not a certification that every camera cut or display is safe for someone sensitive to light. Use reduced motion and match cards as needed. The browser regression in `tests/browser/stage-comfort.cjs` samples the actual normal-motion and reduced-motion entrance/finish pictures and checks half-speed replay, without asserting a medical safety guarantee.

### Screens and wrestler videos

Every screen in the building plays what a wrestling show would put on it, in the [company's own lettering, colours and pattern](WORLD_SHOWS.md#each-companys-design), and none of them names the week or what kind of wrestler somebody is. The main screen, the ribbons on the stage and stands, the message boards, the bell table and any [hired screens](PRODUCTION_INVENTORY.md#what-each-module-shows-in-a-3d-match) follow one running order:

| When | What is on |
| --- | --- |
| Before the entrances | The match: both wrestlers, their names and what it is for. |
| An entrance | That wrestler's own video, in their colours. |
| The first few seconds of the match | The match again. |
| The rest of the match | In turn: the show's title, the match, one of the night's sponsors if there are any, the title again, and a call for noise. |
| After the bell | The winner. A match with no winner keeps the running order above. |

A wrestler's video is a run of seven pictures, like the entrance videos in older wrestling games. The seven come from 17: close-ups, poses, a big logo, a torn strip, a name that fills the screen and so on. Each wrestler has their own run and always the same one. A new picture comes every 0.6 seconds or more, on a slanted wipe, and pushes in by small steps. Tag partners share a video.

Everything on it is theirs: the [two colours, logo and lettering of their gear](#names-logos-and-two-colour-gear), over one of 19 moving backgrounds. Somebody with flames on their tights has flames on the screens. The boards round the ring and the whole stage take the same look for the entrance.

In 3D the same look carries on over the picture:

- **Before the entrances,** the match card has both wrestlers in their gear, each half in their own colours.
- **During an entrance,** a caption at the foot of the picture names whoever is walking out.
- **After the bell,** the winner's card is in the winner's colours. The [show's opening](#the-show-opening) introduces its stars the same way.

The pictures are photographs of the wrestler's own 3D model, taken as the match loads, so they match the hair, beard and gear in the ring. If they cannot be taken, the wrestler's portrait is used, and after that the name and colours alone.

Nothing flickers. Measured on each kind of screen, a quarter of the picture at a time, the brightness never swings by a tenth of full brightness more than three times in a second. That is one and a half flashes, and common guidance allows three. With reduced motion each screen holds one picture and only fades between them.

The screens depend on the match clock alone, so a pause holds the picture and a seek lands on the same one. They redraw 30 times a second and not at all while paused. Nothing is stored in the report.

Known limits. The videos are pictures and lettering with movement, not footage. Each one is built from the same few poses. The strip along the foot of the match still uses the portraits, not the 3D models. Broadcast stays on the main screen for only the first 1.6 seconds of an entrance; choose **Arena** to see more of it. The cost of the extra drawing was not measured on a graphics card.

`show-graphics.mjs` lays out the cards, `wrestler-reels.mjs` the pictures of a video, `show-worlds.mjs` the backgrounds and `show-strap.mjs` the caption, with the tools in `show-draw.mjs`. `match-graphics.mjs` loads the portraits and lettering for a match, and `entrance-colours.mjs` picks the colour of an entrance for the lights and the screens alike.

To check a change, run `node --test tests/browser/{entrance-screens,wrestler-screens,led-ring}.test.cjs` in Bash and, with the server running, `node tests/browser/stage-screens.cjs`. The second one looks for flicker in every picture over every background, in harsh pairs of colours.

### Walkout clothes, light walls and cameras

Every wrestler used to walk out in ring gear, past the same black doorway, filmed the same way. Open a match in 3D, choose **Full match** and watch both entrances on **Broadcast**.

- **Clothes.** Most wrestlers wear something over their gear: a sleeveless vest, a biker jacket, a track jacket, a long coat, a hooded robe or a full robe, in leather, satin, velvet or cotton. The colours come from their own ring gear. About one in eleven walks out bare. The clothes are off when the bell rings.
- **Cloth.** Long coats and robes swing with each stride, trail behind the walk and give way to the legs. The cloth keeps its length instead of stretching: it gives by at most 3 cm at the seam on the hips and half a millimetre below it. A champion's coat is cut wider at the waist to sit over the belt.
- **The doorway.** The fieldhouse, arena and stadium have a light wall, and each wrestler has one of six soft designs on it: arches, shafts, columns, square frames, smoke or a lattice. The school, hall and theatre keep their curtain and light it from the floor. Between entrances the doorway glows quietly in the show's colour. The winner's design comes back after the bell.
- **Colour on the body.** The stage colour catches the edges of the wrestler and their clothes, and fades as they reach the ring.
- **Cameras.** Four ways to film the pose: from the front, from low down, circling round and from beside the ramp. Each eases into the walk. The camera now stops short of the ring. Before, it passed through the ropes at the end of the walk and a rope could cover the wrestler.

The clothes, design and shot are worked out from the wrestler's permanent ID and style. They are the same in every match and are never written to a save.

Nothing flashes. Measured on the doorway alone at 30 frames a second, no point changes by more than 2 of 255 levels in a frame once the colour is up, and the average rises by at most 3.4 a frame as it comes on. Reduced motion keeps the clothes and colours, and holds the wall, the cloth's drift and the camera still during the pose.

Known limits. Clothes disappear at the bell. Nobody takes them off or hands them over. Sleeves and shoulders bend with the body and have no folds of their own that move. Nobody carries a prop. Optional sculpted wrestlers wear no walkout clothes. All of this was checked in headless software WebGL, not on a graphics card.

`ringside-jacket.mjs` cuts and moves the clothes, `ringside-portal.mjs` draws the doorway, and `ringside-stagefx.mjs` picks the design and frames the cameras. `tests/browser/entrance-gear.test.cjs` checks the fit on both bodies, the cloth against the legs and the cameras. With the server running, `node tests/browser/entrance-gear.cjs` checks the drawn picture.

### Belts and the celebration

A **Full match** or **TV cut** no longer ends on the bell. The winner walks to the front of the ring and the referee joins them. The 27-second highlights are unchanged.

- **No title.** The referee raises the winner's arm, the free fist goes up for the crowd, and the winner finishes on the pose for their style. This takes 9 seconds, or 9.7 for a tag team, who stand either side of the referee.
- **Title.** The champion wears the belt to the ring. It then waits on the timekeeper's table. After the bell the referee fetches it, walks round and hands it over, and the winner lifts it overhead. The caption changes to "new champion" or "still champion" as the belt goes up. This takes 12.2 seconds. Tag champions each get a belt, which takes 14.
- **The loser** stirs on the mat after a pinfall or submission. After a disqualification, count-out or interference they stay on their feet, argue with the referee and turn away.
- **A draw** has no celebration.

The belt on screen is the one the promotion owns, in the artwork for its [physical grade](LOCKER_ROOM.md) from 1 to 10. Upgrading it in **Titles** changes what the champion wears. A challenger who wins by disqualification or count-out gets no belt, because the title does not change hands. A vacant or interim title starts on the table, with nobody wearing it.

The title is read once, when the show starts, and kept on the report as `matchContext.belt`: the grade and which of the names on the card held it. An archived show therefore plays the same later on. Reports from before this used only the booked name of the champion, so they show a grade 5 belt, and nobody wears it if that name is missing. The settlement never reads this field, and playback never writes to a save.

The TV cut keeps its limit of 88 seconds for the match itself. The celebration comes on top, so it costs no exchange. **View finish** still opens on the moment after the bell, and the chapter is called **After the bell** for every match, so the list gives no result away. Broadcast and Impact change to their own shots for the celebration. The other cameras stay where they were chosen. Match cards show the winner's portrait and the same captions.

`ringside-finale.mjs` plans each person's route once per match from where the finish left them, then works out every pose from the clock. `ringside-belt.mjs` shapes the belt: round the waist on the wearer's own skeleton, or loose between two hands.

To check a change, run `node --test tests/browser/finale.test.cjs tests/browser/belt.test.cjs`. Over 20 kinds of ending and two casts, they check:

- that every frame, caption and sound before the join is the same with and without a title, that no joint jumps more than 6 mm across it, and that the short highlights stay at 27 seconds;
- that hips stay under 2.3 m/s and hands and heads under 5 m/s, that boots slide less than 5 cm a step on average, and that nobody overlaps anyone by more than 9.5 cm, which allows for the referee's hand round a wrist;
- that the winner faces the cameras from either corner, that both hands stay within 2 cm of their grip on the belt, and that it ends overhead;
- that seeking in any order gives the same poses and changes nothing in the match;
- which titles, grades and holders reach the match, including vacant, interim, tag, damaged and missing records;
- that a worn belt goes once round four bodies without folding or sinking into the skin, for all ten grades.

With the server running, `node tests/browser/celebration.cjs` books three title matches from the management screens: a title change, a disqualification and a GM match nobody chose the winner of. It watches each one on cards and in 3D, compares the save before and after, settles the show, and opens the archive.

Known limits. The belt goes from the table to the referee's hands in one step while the Broadcast camera is on the winner. On **Arena**, **Overhead** or a turned **Orbit** view you can see it jump. Nobody wears the belt over a shoulder or leaves with it. Faces do not smile. The winner's hands close round the edge of the belt, not each strap. The celebration is the same length whatever the show's running time. It was checked in headless software WebGL, not on a graphics card.

## Review the movement

To compare one landing with and without the full-body solver side by side, open the [Ringside physics lab](RAGDOLL_PREVIEW.md). It is not a match mode and never changes the match programme. [Landing physics](#landing-physics) covers what the match view does.

Select **Full match** in the player. The first two chapters are the entrances. Each lasts seven seconds and has a pose selected from the wrestler's identity, an instrumental sting, and stage lights, haze and pyro in the wrestler's colour ([Entrance pyro, haze and finish lights](#entrance-pyro-haze-and-finish-lights)). At 00:15.50 the bell starts the match clock. A camera cut moves the performers from the ramp to their starting positions. Broadcast tracks the entrances automatically. Choose **Arena** for a wider view.

Use **Moves / practice** to inspect the holds and throws. Its times are positions on the playback bar, which includes the entrances. The clock on the canvas counts only the booked bell-to-bell time. Switching from TV cut to Full match retains the current action. Other coverage changes restart the selected match. Seeking, switching cameras and stepping while paused do not trigger extra sound cues.

The full program accepts the same 1–180 minute range as the booking board. The match identity and booked minutes seed the sequence. Starting fatigue, elapsed time, tag membership and style influence the exchanges. A tired wrestler lowers their guard, can lose the initiative and may throw fewer strikes. New reports retain starting fatigue alongside each participant. Earlier archives without that field use a neutral value of 20. The program reads the booked or simulated result. It has no independent scoring or combat controls.

### Key moments

In a standard singles or tag bout, select **Full match**, then **Moves / practice**. The **Key moments** group depends on the rules, duration and finish. The **Timeline** group retains the whole program in chronological order. Both show the start time on the playback bar, including entrances. The clock above the ring starts at the opening bell.

| Chapter | What to check |
| --- | --- |
| Running clothesline | In 3D, watch the switch from a retreat to a run, the arm swing giving way to the strike and the braking steps. |
| Turnbuckle climb | On an aerial finish, follow the step onto the lower rope, the transfer to the middle strand, the turn and the two boot plants on the pad. The broadcast lens cuts wide before takeoff. |
| Standing dropkick | Watch for a knee bend, both soles meeting the chest and the two landings 0.42 seconds later. Look for it in bouts featuring a high flyer. |
| Standing wristlock | The defender moves sideways under wrist control, reaches the top strand with the free hand and lets go as the official signals a break. |
| Short-arm knee | The attacker takes a wrist, plants the supporting boot and brings the other knee up. The receiver protects the abdomen after release. |
| Pin attempt | The defender hits the mat first. The attacker hooks the far leg or drapes across the chest. The two lit bars above the ring correspond to two counted slaps. The near shoulder comes up and the official waves off the fall. |

The time between slaps is 0.78 seconds at normal speed. A more fatigued defender escapes later in the interval before three. This sequence replaces part of the booked time and plays independently of the eventual result. Only the deciding pin can light all three bars. The short highlights still last 27 seconds.

Ladder, squash and battle royal formats skip these two attempted finishes. Cage and hardcore matches skip the mandatory rope break. These choices affect the new replay chapters only. The existing limits on supported participant counts and match rules still apply.

### Pinfalls

In **Try 3D**, select **Broadcast** and use **Moves / practice**. Pause during the first count and change **Auto cover** to compare both pin animations at exactly the same time. Switching back to match cards resets the choice. The referee, count times, winner and booking stay the same.

| Moment | What to watch |
| --- | --- |
| **Full match → Pin attempt** | In a competitive match the near shoulder comes off the deck after two. The covering wrestler's arm slides out from behind the knee before the leg drops, and they roll back to their knees. |
| **Deciding pin** | In either playback length this jumps just before the final impact. Available for pinfall finishes. The referee stays low for three slaps. |
| **Leg hook** | The arm on the foot side of the cover reaches across and in behind the far knee, lifts it, then slides through until the knee sits in the crook of the elbow. The leg stands up in front of the shoulder, not beside the armpit, and the near leg stays on the mat. The other arm reaches over the far shoulder. Use Orbit to check from the opposite side. |
| **Tired cover** | The wrestler turns less, drops their hips and spreads their arms across the chest. Both of the defender’s boots stay down through the count. |

Some quick and technical wrestlers use a [sunset flip](#sunset-flip) instead of the leg hook in shows booked from this build on.

On **Auto cover**, the wrestler making the attempt uses a tired cover when their starting fatigue plus 1.8 points per elapsed booked minute reaches 60. Tag matches use the active partner and 1.1 points per minute. This is a playback rule. It spends no energy and changes no saved results.

Run `npm run test:pins` to check for intersecting triangles between the two posed bodies. The audit samples both sides, both body models and opposite build extremes during the entry, counts and release. At each hook count it also requires the far leg to be the higher one, its knee to be at least 10 cm past the shoulder towards the pinner's head, and the correct hand to come within 25 mm of the knee or upper calf. For all nine width pairings use `npm run test:pins -- --builds`. Add `--counts` to isolate the slaps. To inspect an individual moment, run `node tools/audit_pinfalls.mjs near hook 1 female:0.92 male:1.14 .446 --gaps`. The first model is the covering wrestler.

These are sampled body checks. They exclude hair, clothing, facial changes and shader effects. A clear sample cannot rule out clipping between frames. The canvas and referee have separate tests in `npm test`.

### Paired motion

In **Full match**, choose **Moves / practice** and look in **Timeline**. Try **Broadcast** for the camera that follows a lift and **Orbit** from the side for the landing. At 0.25×, follow the supporting foot first, then replay the same moment and follow the hands.

| Exchange | What to look for |
| --- | --- |
| Jab, cross or kick, in shows booked before [exchanges of blows](#exchanges-of-blows) | The supporting ankle steadies as the strike reaches the other wrestler. A jab or cross lands on the nose or cheekbone with the arm almost straight, behind the fist, whichever wrestler is bigger. A jab and a cross turn the head in different directions. A body shot brings the guard down. A missed cross still passes over a duck. |
| Lock-up and side headlock | Hands follow the opponent’s shoulders in the tie-up. In the headlock the attacker turns to the hard camera, takes an arm over the head, clasps both hands and cranks twice while the opponent pushes back. The standing arm hold it replaces read as a hug. |
| Powerbomb and chokeslam | The lifter braces with both feet apart. Watch the eyes follow the lift, the hands drive down, then the hips rise as the receiver’s legs settle. On the classic powerbomb the lifter drives down on to both knees at the landing and comes back up through a half kneel. The chokeslam lifter stays on their feet. |
| Vertical suplex | Both wrestlers go down. After the receiver lands on the far side, each takes a different path back to guard. |
| Overhead slam finish | A true press slam. The winner scoops the opponent across the chest, presses them overhead on flat palms, turns a quarter circle and drops them on their back beside the cover. |
| Submission finish | The winner takes the wrist and sits back into a cross armbar with both legs across. The opponent taps three times before the bell. |
| Tag | Partners wait on the apron with both hands on the top rope. They meet hand to hand over it and step through between the top and middle ropes. Cage matches keep partners inside. |

The active pair shares a coordinate system. Each frame starts with the original motion and estimates the space occupied by each wrestler’s pelvis, waist, chest, neck and head. When those volumes overlap, the lighter or less firmly planted wrestler gives more ground. The player then adjusts wrist and ankle targets and solves the limbs within the existing joint limits. The shadows use the resulting ankles and shoulders. Seeking recalculates the same pose from the match clock.

The collision checks approximate skin and clothing with a few rounded shapes. A hand can still fall short at full extension and boots can slide during recovery. The referee and partners on the apron follow separate tracks.

### Impact reactions

Use **Full match** and **Broadcast**. In the 13-minute Brick Atlas and Raven Blade showcase these times include both entrances. Pause and step through with the timeline arrows to inspect the handoff from the animation to the simulated limbs and back.

| Playback bar | What to watch |
| --- | --- |
| 00:21.46–00:22.58 | The camera stays near the receiver through a jab and cross. Look at the blink, brow, cheek and jaw, then watch the guard loosen and recover. A miss carries no impulse. |
| 00:24.67 | The body kick folds the receiver forward. The standing feet keep their original targets. |
| 02:28.52 | On the chokeslam, the free arm slaps the canvas while the other hand goes to the throat. |
| Powerbomb when selected | On the powerbomb, the shins swing up after the trunk stops. The receiver rolls onto one palm, plants the lead boot and brings the trailing knee under the hips. Use **Ringside** for a lower angle. |
| 05:07.55 | During the suplex lift the draped arm slides towards the base of the neck and returns over the shoulder as the receiver turns upside down. |
| 02:47.25–02:48.10 | The clothesline produces an upper-body reaction followed by a separate response on the mat. |
| 09:53.47 | In the near fall the covering wrestler turns around the supporting shoulder so the hooked knee has room to rise past the hips. |

Strikes use a partial active ragdoll, and so do landings with **Landings: scripted** selected or a cover to follow. Every other landing uses the full body in [Landing physics](#landing-physics). Each sample reconstructs the solved pose at contact and one sixtieth of a second earlier. Each free arm or leg uses two linked masses constrained to the original bone lengths. The simulation advances in steps of at most 1/120 second under gravity with damping, joint limits and floor contact. The build of each wrestler, direction of the blow and speed coming into the mat influence the response. The regular arm and leg solver blends the simulated endpoint back into the recovery and fits the hand and boot to the local surface. The neck follows a separate damped rotation and the face responds to the impact clock.

The performer stays in control of the pelvis, planted feet, protective arm, wrist lock and pin position. A fall follows its planned path down to the canvas. The simulation has no effect on results, injury rolls, championship changes or saves. Rope entanglement and collisions between every skin vertex remain outside this model. Overlap is still possible, particularly between limbs during inversion and the transition into a cover.

Run `npm test` to check the difference between two incoming speeds, hit versus miss, receiver selection, hold protection, return to guard, replay and pin clearance. `npm run test:motion` also checks the height and slide of the posted wrist, movement of the planted boot and height of the trailing knee on both variants of the throw recoveries. Use the same match clock when comparing camera angles.

### Landing physics

**Status: experimental, on by default in 3D.** To compare, open **Moves / practice** and choose **Landings: physics · use scripted** at the end of the list. The same entry switches back. The choice lasts until the player closes and changes only the picture.

Full match, 0.25× speed and **Ringside** show it best. Go to a vertical suplex, chokeslam, powerbomb, running clothesline or standing dropkick and step through the half second after the back lands.

| | Before | Now |
| --- | --- | --- |
| Back | Rose 5–7 cm off the canvas about a tenth of a second after landing and hung there. | Stays on the canvas as it dips and springs back, on average within 2.4 cm for the first 0.4 seconds. |
| Legs | Lifted together to 35–40 cm and hung for about 0.3 seconds. | Swing on about the hips at different speeds, then fall under gravity. Only the clothesline still throws both boots that high, because it takes the feet away. |
| Dropkick receiver's hands | Dropped 6 cm in a single frame as the back landed. | Come down with the fall. |

The booking owns the whole throw, and the moment and place the back meets the canvas. From that frame the wrestler is 18 linked masses which keep the speed they landed with. The trunk stops and the legs swing on, further from a harder drop and for a lighter wrestler. Knees and elbows stop at the rig's own joint limits, limbs stay outside both bodies, and the deck gives under the shoulders exactly as the drawn canvas does. Muscle tone then returns over 0.3 seconds and hands the wrestler back to the authored recovery, 0.5–0.8 seconds after the contact.

The solver runs at a fixed 240 Hz from the contact, so a seek, a reverse step or a replay rebuilds the same fall. It never owns a hold, a lift, a cover, a count or the short finishing sequence. A fall that leads straight into a cover keeps its scripted landing.

`tests/browser/landing-physics.test.cjs` checks, for five moves:

- the pose is identical to the script up to the contact, once the tail ends, and throughout every cover and finish;
- no joint moves more than 3 mm at either handover, or faster than 11 m/s during the fall;
- backward seeks and a cold cache rebuild the same pose exactly, and the match, chapters, sounds, clock and result are untouched;
- the skin of the back stays between 0.8 cm into and 2.5 cm above the moving canvas, on three pairings of heavy, light, male and female rigs, and the hands stay out of it;
- the boots stop rising within 0.3 seconds, never travel as one plank, and no knee folds forwards.

`npm run test:motion` applies its existing limits to the hands, boots and joints of the new landings. In Node on the development container a frame inside a fall costs about 0.5 ms against 0.1 ms scripted, and the first seek into the middle of a fall about 20 ms once. It has not been timed on a real graphics card or a console.

Known limits: a boot can still pass close to a standing attacker's shins after a clothesline, hair and cloth are not part of the body the solver sees, and the last booked finish of each match is still scripted.

### Dropkick and top-rope splash

In the packaged build, import `Arena-Showcase.json` in a spare profile. Choose **Booking → Watch live → Try 3D** and accept the warning. Select **Full match**. The times here use the playback bar including entrances.

| Match | Playback bar | What to look for |
| --- | --- | --- |
| Brick Atlas vs. Raven Blade | 04:05.92 | Choose **Standing dropkick** under **Key moments**. The attacker sets both feet and sinks into a squat. The soles line up with the receiver’s chest. Try **Ringside** at half speed. |
| Same match | 04:06.34 | Two separate areas of the canvas bend beneath the wrestlers. The landing has its own sound and the two recover at different speeds. |
| Same match | 09:52.69 | Choose **Pin attempt**. The referee tracks the wrestlers, drops to both knees and posts a hand. The defender escapes after the second slap. |
| Sol Tormenta vs. Victor Kane | 20:08.68–20:10.72 | Select **Turnbuckle climb**. Watch the hands grasp the ropes as the wrestler steps up and turns. Listen for the softer thumps as each boot plants on the pad. Fingertips can briefly cross the strand. |
| Same match | 20:10.72–20:12.53 | Use **Broadcast** to see the boots load the pad, knees tuck and arms spread. Both bodies follow the same depression in the canvas on impact. Watch the transfer into the pin. |

A wrestler can choose the dropkick when there is room and energy for it. Camera controls, replay speed and seeking leave the score and finish unchanged. The referee’s path and the moves are authored, with pose fitting and physics for selected contacts. Skin and clothing can still overlap briefly, especially at impact. Use **Match cards** to return to the default view.

Run `npm test` for both boot targets, the two impacts, the turnbuckle and the count. Run `npm run test:motion` for joint limits and clearance against the moving mat.

### Canvas and contact

Choose **Watch live**, opt into **Try 3D**, then select **Full match** and **Ringside**. Use **Moves / practice** to find the throw, then slow playback or step through the landing. The following times include the entrances in the 13-minute Brick Atlas and Raven Blade showcase. Other cards have their own timing.

| Playback bar | What to watch |
| --- | --- |
| 00:19.45 | In **Broadcast**, the near hand cups the shoulder while the outside hand comes up under the other arm. |
| 02:28.52 | The chokeslam releases at the upper chest and hip. One hand comes across the chest as the other reaches out. |
| Powerbomb when selected | In **Ringside**, watch the powerbomb from the top of the lift. The hands move from waist to thigh, release and follow the legs. The canvas dips under the back, springs up and sends a wave past the planted boots. |
| 05:09.84 | The vertical suplex presses two separate areas of the mat. Look for the two sets of shoulders turning away from one another. |
| 02:47.25–02:47.91 | The clothesline hits the upper chest first. The mat reacts to the second contact when the back lands. One leg trails as the receiver rolls towards a palm. |

Shoulders, torso and hips use rounded collision volumes scaled to each wrestler. A close pair can move their knees apart while the boots keep their targets. A grip follows the moving shoulder, chest, hip or thigh. Each finger bends according to its own reach. The back contact accounts for differences in the two skeletons. The match seed determines which leg trails, so replaying a move preserves its landing.

The printed deck uses a grid of 80 by 80 cells with fixed edges. Each landing loads the line from the pelvis towards the shoulders. Both backs load the mat on a suplex. The wave fades within 0.94 seconds. The boots, hands and contact shadows sample the triangles under them. The match clock controls the surface, so pausing and seeking work without playing the fall from the beginning. Match results, injuries and save data are unchanged.

Run `npm test` to check shoulder separation with planted feet, the mirrored recoveries, the timing and position of the dent, edge anchoring, surface interpolation and replay. Run `npm run test:motion` for the solved grip distances, weighted hand vertices and boot outlines against the flexing deck. The grip check samples the closest point on each hand during the last fifth of the lift before release. It allows 4 cm to the approximate grip surface. During a landing the nearest hand must come within 1.5 cm of the deck in the first 50 ms.

The underlying throws combine authored motion, contact corrections and the receiver’s simulated follow-through. The deck uses a damped wave model. Fingers and limbs can still overlap during pickups, upside-down transitions and covers. Knee steering eases off as the body tips over. The checks cover the sampled rigs and actions only.

### Ring skirt, lip and floor mats

Choose **Arena** or **Hard cam** to see the ring as a whole. Watch the entrances to see it from the ramp.

- **Lip.** The canvas now wraps over a padded lip, 3 cm in radius, round the edge of the deck. It replaces the flat 12 cm band. The lip turns smoothly at each corner, and the skirt's top edge tucks in under it.
- **Skirt.** The skirt is four separate cloths that hang from a line of eyelets.
  - After each landing the hem swings out and back. It swings at 4.1 rad/s, the natural rate of a hanging sheet 85 cm long, then dies away within 3.2 seconds.
  - The side nearest the fall swings furthest. A faster ripple runs along the skirt from the point nearest the landing.
  - A throw that ended the previous exchange keeps swinging the cloth across the hand-over. The finishing slams also move it.
  - A slow draught moves the cloth slightly at all times. Reduced motion turns the draught off but keeps the swing after landings, as it does for the deck and ropes.
  - The match clock drives the motion, so pausing and seeking show the same folds as normal playback.
- **Mats.** Padded mats, 2.5 cm thick, now surround the ring on the floor. There are four panels a side and a square at each corner. Each mat rolls over at its edge and has a stitched welt, with a dark seam between panels. The mats run all the way round, because the ramp ends short of them. The steel steps stand on the mats, square to the ring. The hall floor around them is now plain painted concrete instead of the checked pattern that stood in for mats.
- **Base.** The ring's base is 8 cm narrower. The cloth can then swing inward without passing into it.

Run `npm test` for `tests/browser/ring-apron.test.cjs`. It checks:

- the skirt hangs still with no landing, and its line of eyelets never moves;
- a landing swings the hem out and back at least three times, the side facing the fall furthest;
- the motion is below 12% of its peak after 2.4 s and gone at 3.2 s;
- under the heaviest pairs of landings anywhere in the ring, the cloth stays out of the base, off the mats and above them;
- exchange landings, carried-over landings and the finishing slams each swing the skirt, and the entrances do not;
- the mats cover the whole band round the ring, with no gaps or overlaps, and stop short of the ramp;
- the skirt's top edge is under the lip.

Known limits.

- The skirt is a fitted model of a hanging curtain, not a cloth simulation. Nothing collides with it, and it has no folds beyond its baked pleats. Wrestlers in a [fight at ringside](#fight-at-ringside) pass in front of it without moving it.
- The swing uses the receiver's current position, not where the fall happened, so a receiver who rolls away moves the strongest part of the swing with them.
- The swing is a few centimetres at most. It reads clearly only in a close view. After the opening bell, **Broadcast** and **Ringside** keep the skirt low in the picture or under the score strip, and the **Orbit** camera cannot drop low enough to look at it.
- The mats are flat. They do not dent under the steps or sag at the seams.
- The cost of redrawing the cloth each frame was not measured on a graphics card.

### Ring apron artwork

The ring has four sides, and each can carry its own sponsor in every 3D match of the show. Choose them under **Ring aprons** on the booking board. The [four posts](#ring-posts-one-at-a-time) work the same way.

- **Artwork.** Each of the 100 invented sponsors has its own panel: an original emblem, the name, the slogan and the brand's colour. The panels are drawn in code by `ui/js/ring-art.mjs`. There are no image files. A very bright brand colour becomes the lettering on dark cloth, so no apron outshines the canvas.
- **Sides.** Seen from above and going clockwise, side 1 is by the stage, side 2 is on the right of the main camera, side 3 faces it and side 4 is on the left. Pick a sponsor for each, or none. A side without one has the [promotion's own print](WORLD_SHOWS.md#each-companys-design). One button gives every side the same choice.
- **Cloth or electronic panel.** Each side is printed cloth or a screen, in any mix. Screens need the [electronic ring aprons](PRODUCTION_INVENTORY.md), which can be hired from the same place.
- **Scrolling or still.** On a screen, the sponsor's name either scrolls along at a walking pace, 0.42 metres a second, or stays where it is. A screen without a sponsor plays the show's own graphics. With reduced motion nothing scrolls.
- **Pay.** Against a presented segment, one side pays a brand's fee 1.2 times, two sides 2 times, three 2.6 times and all four 3 times. Selling every side costs 1 fan trust, because nothing round the ring says whose show it is.
- **Opening shot.** After the title card, **Broadcast** holds on the whole ring for just over a second, with both near sides above the name strip. Then it pushes in and ends where it always did. The strip credits the ring's sponsors for about two seconds, then shows the match type or title. Every match opens this way, with a sponsor or without. The match cards and the other cameras are unchanged.
- **Replays.** The sides and their sponsors come from the payment saved with the show, so an old replay keeps its own whatever is sold later. Shows from before each side had a choice keep their one sponsor on sides 1 and 3. If the brand is no longer on the list, the promotion's print is used.
- **Elsewhere.** The booking board previews every side as it will look, moving if it scrolls. The sponsor list shows all 100, and the [Arena Workshop](ARENA_WORKSHOP.md) tries them on any ring shape.

#### Ring posts, one at a time

Under **Ring posts**, each of the four posts can have a sponsor too, on a printed cover or on a screen from the floor to the top, scrolling or still. Post 1 is between sides 1 and 2, and the others follow clockwise, so posts 2 and 3 are nearest the main camera. One post pays 0.2 of a brand's fee, two 0.36, three 0.5 and all four 0.6. A brand that offers to sponsor the posts starts with all four, and you can then move it or share them out. A sponsor's cover also goes on a small company's bare steel.

`ui/js/ring-parts.mjs` holds the numbering and works out what every side and post shows. The booking board, the match, the damaged boards and the ready-made shows all read it. `ui/js/part-picker.mjs` draws the choices.

Run `node --test tests/browser/ring-parts.test.cjs` for the choices, pay, old saves, where each side and post hangs, and the scrolling: the same moment always gives the same picture.

Run `npm test` for `tests/browser/apron-art.test.cjs`. It checks:

- every sponsor has its own emblem, inside its box, and an unknown brand has none;
- names and slogans keep at least 5:1 contrast with the cloth;
- the sponsor and promotion alternate round four, five, six and eight-sided rings;
- in the opening shot both near sides and both wrestlers are inside the picture, above the strip, with nothing solid in the way in any of the rooms;
- the shot and the credit happen once, for singles and tag matches of 3, 12 and 30 minutes.

`tests/browser/production-inventory.cjs` books sponsors in a real career, with cloth beside screens, scrolling beside still, and different brands on the sides and posts. It reads the cloth's colour, the credit, and every side and post from the live 3D match. It checks that the ring is paid for once and that a later deal does not change the archived replay.

Known limits.

- The apron is clear for only a second or two. After that the cameras are close and the strip covers it. **Arena** and **Orbit** still show it, partly behind the strip.
- The sponsor names and emblems were invented here. A web search for 19 of the newest 60 names found no company using them. That is not a trademark check, and the other names were not searched.
- A brand's panel has one layout and its own colours. Your own sponsors and artwork cannot be uploaded yet.
- Each scrolling name runs at one speed, and always the way it reads.

### Sponsors at ringside

Besides the sides of the ring, brands ask to be seen at a show. Their offers are on the booking board under **Sponsors at ringside**, each with its place and what it pays. Take one and the brand appears there in every 3D match of that show, live and in archived replays.

| Place | What you see | Pay, against a presented segment |
| --- | --- | ---: |
| Mat: main sponsor | The emblem and name on the mat, in the middle until you move it | 1.5× |
| Mat: second sponsor | The emblem and name on the mat, in every corner until you move it | 0.8× |
| Barricade | Panels between your own, or banners on bare rails | 1.2× |
| Ring posts | The covers or the screens on all four posts until you [share them out](#ring-posts-one-at-a-time) | 0.6× |
| Corner pads | The emblem and name on the turnbuckle pads | 0.6× |
| Replays | "Replay brought to you by" with the emblem, whenever a replay is shown | 0.5× |

The [ring's sides](#ring-apron-artwork) are yours to sell, and pay from 1.2× to 3×. A sponsor that **presents a match** also takes the match panels on the barricade, the title card and a turn on the screens while that match is on, then gives them back.

- **Offers.** The more popular you are, the more brands ask, and more ask about a special event: just over one for a weekly show at popularity 10 to 30, nearly four at 80. The offers for a date are fixed by the career and the date. Looking again never changes them.
- **Too many.** Fans put up with two sponsors a show. A brand counts once, however many places it has. Each one after that costs 1 fan trust. The board says so before you run the show.
- **Payment.** Everything is paid once, when the show is settled, and listed on the report. A family brand at ringside pays half if a dangerous match is fought that night.
- **Mats stay plain.** Nothing is printed in the middle unless you put your logo there or sell it.
- **Where they go on the mat.** Under **Building and ringside**, pick one of the mat's sponsors and point at the picture of the ring: the middle, any corner, any side, or a whole set at once. Point again to take it off. A brand can have as many places as you like, for the same money. A sponsor who has paid always keeps at least one. Move them out of the middle and your logo can go back there. The show keeps the choice, live and in archived replays, and your later shows start from it.
- **Any ring.** The same places are worked out for a ring with any number of sides, so a cage has eight corners and eight sides. In the [Arena Workshop](ARENA_WORKSHOP.md) you can try any brand anywhere on a ring of four, five, six or eight sides, aprons, pads and posts included. Matches are still fought in four-sided rings and the eight-sided cage, and the underground leagues that use the cage have no sponsors.

The brands are in `ui/js/sponsors.js`, their emblems in `ui/js/sponsor-emblems.mjs` the prints in `ui/js/sponsor-prints.mjs` and the places round a ring in `ui/js/ring-spots.mjs`. The ready-made companies on [Watch world shows](WORLD_SHOWS.md) carry sponsors too, more of them for a bigger company.

`tests/browser/ringside-sponsors.test.cjs` checks the offers, saves, payments, prints, contrast on each mat, the presenter's panels and the ready-made shows. `tests/browser/ringside-sponsors.cjs` takes and drops offers in a real career, reads the sponsors from the live 3D match, the report and the archived replay, moves the mat's sponsor about first, and checks that they are paid once. `tests/browser/ring-spots.test.cjs` fills every place at once on rings of four, five, six and eight sides and on the cage, and checks that no two names touch, none leaves the mat, all of them read from the main camera, and nobody who has paid is left off.

Known limits.

- A pad sponsor is on every pad in a match. Only the Workshop lets you choose which.
- There is no bargaining over an offer, and no deal lasts longer than one show.
- The sponsor cards on the electronic barricade were tested but not looked at up close.

### Impact timing

In **Full match**, open **Moves / practice** and use **Timeline**. Start at 1× speed to judge the weight of a fall. Rewind, switch to 0.25× or pause and step with the arrow keys. The same scheduled impact drives the canvas sound, rope motion and a short broadcast camera response. Reduced motion suppresses that camera movement. The printed mat flexes and recovers at the landing position.

| Move | What to watch | Descent in the earlier motion audit, previous → current |
| --- | --- | ---: |
| Powerbomb | The receiver keeps their boots down until the lifter pushes up. On the classic powerbomb the hands slide from a waistlock round the flanks to the thighs, and the receiver sits level with the lifter's own shoulders. Watch the knees fold again and the legs swing up after the back lands. | 1.120 → 0.452 s |
| Chokeslam | The attacker takes the throat at arm's length, steps in beside the opponent, lifts them to the end of a straight arm and drives them down past the front boot. The two boots trail by different amounts. | 1.120 → 0.426 s |
| Vertical suplex | The near arm locks round the neck and the far hand takes the ribs. Both wrestlers hit the mat, then recover on opposite sides. | 0.885 → 0.714 s |
| Overhead slam finish | The knees bend again before the final push. Both palms hold the body from beneath and let go as it falls. Also in **Highlights**. | 0.810 → 0.630 s |

Times run from the start of the final downward phase to mat contact. For the three timeline throws, build `da03ea8` spent 13% of the throw clock on that phase. In this match each exchange lasts 8.617 seconds and the suplex uses 79% of the exchange before circling back. The new clock reserves time in seconds for the drive, brace and fall. Longer exchanges put the extra time into the setup. The airborne path accelerates until contact, followed by brief compression and a smaller recoil. These timings are animation choices, not measurements from a paired capture.

**Running clothesline** replaces the cross after a rope rebound. The runner passes to one side and sweeps an arm across the upper chest. The receiver tips back, hits the canvas 0.356 seconds after the strike, kicks the legs up and recovers through a seated position. They stay down for a second, sit up, kneel and stand [where they fell](#between-moves-and-getting-up). The strike and fall have separate sounds. In **Jab and cross**, follow the rear fist by the cheek while the lead fist goes out and back.

The tests sample the solved arm against the chest, check knee extension and guard height, and compare drop speeds in two-minute and thirteen-minute bouts. The motion audit checks the attacker's ankles through the end of the brace. Grip targets allow space for skin around each joint. Some hands can still hover or clip, especially during pickup and when the two bodies differ in size. The paired throws use authored movement paths, joint limits and collision corrections.

### Hands and landings

In **Highlights**, pause the lock-up at 5.6 seconds. Switch to **Orbit** to inspect the shoulder from both sides. The inside hand should reach over the shoulder cap and the outside hand should come up under the arm. Step one frame at a time through the jab at 7.46 and the cross at 8.09. The striking hand closes before contact and relaxes as the guard returns. The head reacts before the torso. The same moments in **Full match** come 14 seconds later because of the entrances.

Use **Full match** and **Moves / practice** to inspect three more details.

- At **Standing wristlock**, follow the defender’s free hand. The fingers extend towards the strand, close for the rope break and release as the wrestlers separate.
- At **Powerbomb**, watch the hands close during the lift, then open as the receiver falls. The receiver accelerates into the canvas. The hips compress briefly and rebound before the hands and legs settle. The mat sound, camera reaction and rope vibration use one landing time. Check the chokeslam and vertical suplex the same way.
- At **Pin attempt**, select **Leg hook** and check the grip and the official’s palm on the two counts. Try returning to a count from the kickout. Finger positions and the result should be unchanged.

The forearm uses the plane through the shoulder, elbow and wrist to guide its rotation. The hand starts opening earlier during a backward fall than during a forward reach. The 60 Hz audit checks the weighted hand surface close to the mat and measures movement of the last knuckle relative to the wrist. It caught fingers reaching 6.7 cm through the canvas during recovery and a 17 cm jump on the climb in an early version of this rig. Neither exceeded the regression limits after the corrections. Those measurements describe the sampled moves only.

The animation uses the original MakeHuman joint weights with authored finger bends, a separate thumb path and hand pressure tied to the action. The palm adjusts to the canvas. Individual fingers can still intersect an opponent, clothing or a rope. The impact response is scripted and has no effect on scoring, injuries or saves.

### Footwork and weight transfer

In **Full match**, watch the first entrance at 0.25×. At 4–7 seconds the wrestler should step off the deck, shift onto each planted boot and swing the opposite arm. The heel lands first, the sole rolls flat, and the boot leaves from the ball with the toes bent. The hips and shoulders turn against each other. The walk covers the ramp at the same speed as before in longer steps, 2.5 a second instead of 3.4. The ramp and the boot solver use the same surface. Each entrance step has a short heel sound timed to the landing. Highlights omit those steps. Seeking is silent.

In the opening exchanges, use **Overhead** to watch the guard change into a clinch. The lead boot moves first and the rear boot follows. In a lock-up during a match, both wrestlers lean in 26–35° with the shoulders ahead of the boots. They used to stand almost upright, at 15°. On guard the weight goes from foot to foot and the chest breathes, more slowly and further on a heavyweight.

On a **Running clothesline**, watch the run off the ropes from the side. The knees drive, the trunk leans and the arms pump. It used to be an upright shuffle. On the front kick, look for the supporting knee to turn out with the boot. From **Moves / practice**, pick a powerbomb or chokeslam and use **Orbit** to watch the feet from the side. The hips should rise and shift between the boots while both soles stay down during the lift.

Each boot has a sole that bends once, at the ball, with crossed laces and a shaft weighted between the ankle and shin. The solver checks the lowest point on each sole after limiting ankle rotation. When a crouch exhausts knee flexion, the foot can slide outward to keep the shin and thigh lengths intact.

The historical comparison below shows the maximum movement of either attacking ankle from its initial position during the loaded part of each lift. The comparison samples 61 poses over 31.9–49% of the throw, before the release. The suplex recovery is excluded. Both rigs and both sides take turns on offense in the three-minute fixture in `tools/audit_ringside.mjs`.

| Lift | Build `6a304af` | Build `da03ea8` |
| --- | ---: | ---: |
| Powerbomb | 186 mm | 3.1 mm |
| Chokeslam | 113 mm | Under 0.1 mm |
| Vertical suplex | Under 0.1 mm | Under 0.1 mm |

The movement audit also samples the sole perimeter independently of the leg solver at 60 Hz. It flags sole penetration over 0.5 mm or gaps under both feet over 2 mm on the ramp. These checks cover the sampled poses. Slides during climbs, large turns and falls can still occur. The steps use the existing motion curves with authored timing and contact constraints.

The walk, the run and the shift of weight on guard are three small tables in `ringside-gaits.mjs`. See [motion sources](#motion-sources-and-adaptation). `tests/browser/gaits.test.cjs` checks that they repeat without a jump, stay inside every joint's range for each body and build, and keep the boots planted on guard. It also checks the lean in a lock-up, fatigue, the knee through the ropes, and each wrestler's own forearms against their thighs.

### Between moves and getting up

In **Full match**, open **Moves / practice**, pick **Powerbomb** or **Running clothesline** under **Timeline** and let it play into the next exchange. Use **Ringside** or **Orbit** at 0.5×.

| Moment | What to look for |
| --- | --- |
| The last second of a throw | The receiver stands up bent forward. After a powerbomb, chokeslam or suplex one hand goes to the lower back and the other arm hangs. A clothesline or dropkick brings a hand to the chest. A short-arm knee leaves a hand on the ribs. |
| Running clothesline | The receiver stays down about half a second longer, more when tired, and rises on the spot where they fell. |
| Dropkick or suplex | Both go down. The wrestler who took the move favours it more than the one who threw it. |
| Into the next exchange | Each wrestler walks from where the last move left them to where the next one starts. Each boot takes one lifted step for every 45 cm. The hunch eases and both hands are free before the next grip. |
| Tired wrestlers | The hunch is deeper and lasts longer. On guard the hips sink, the back rounds and the breathing gets faster. Compare the same throw early and late in a long match. |

Before this change every exchange blended to and from one frozen stance. Between two moves both wrestlers walked out to that reset spot, stopped and walked back in. A frame of the full programme now also names the exchange before and after it when the two are back to back. The handover aims from each wrestler's position at 88% of the last exchange to their position at 12% of the next. Its route and footfalls are measured from the boundary, so a seek from either side rebuilds the same pose.

The table below gives the extra distance each pelvis travels between those two points beyond the straight line. Both builds were sampled at 60 Hz with `896c8eb` as the earlier one.

| Fixture | Joined exchanges | Mean extra, before → after | Worst extra, before → after |
| --- | ---: | ---: | ---: |
| 5 minutes, Striker and Technician | 30 | 0.53 → 0.08 m | 1.39 → 0.52 m |
| 3 minutes, Powerhouse and Striker | 16 | 0.47 → 0.09 m | 1.07 → 0.45 m |
| 13 minutes, High flyer and Powerhouse | 86 | 0.53 → 0.10 m | 1.57 → 0.52 m |

In the three-minute fixture the clothesline receiver used to leave the mat 0.73 seconds after landing, slide 59 cm forward on one knee and stand at 1.17 seconds. They now leave the mat at 1.23 seconds and stand at 1.90 seconds without the slide. The other get-ups keep their timing.

How much of a landing shows depends only on the match clock, the move, the wrestler's fatigue and whether they are upright. It builds over half a second, holds for 2.8 to 5.4 seconds and fades over the next 2.4 to 5 seconds. Fatigue sets the length and the depth. Most matches run from about 20 to 60 on the fatigue scale, so nearly all of the change now falls in that stretch. Before, the two ends of a match looked much the same. The layer waits until the wrestler is standing. It is a pose over the top of the scripted move. It changes no timing, cue, result, score or save. The programme's clock, chapters, sounds and captions matched `896c8eb` exactly across 32 sampled programmes.

Run `npm test`. `tests/browser/handover.test.cjs` checks the neighbouring exchanges on each frame, the walking distance, continuity at 60 Hz across every boundary, planted boots, replay from a seek, the size and length of the hunch against fatigue, and that strikes, landings and counts fall outside the handover. Four of its seven tests fail on `896c8eb`.

Known limits: the first exchange after the opening, the two around the tag or circling, and the last before the finish still ease to the shared stance. A wrestler can carry up to half a metre of a get-up's own travel before turning towards the next spot. The worst sampled case is a suplex into an arm drag. An attacker with nowhere to go waits in guard for about 1.5 seconds with only breathing and sway. A powerbomb, chokeslam or clothesline lands late in its exchange, so the hunch shows for one to two seconds before the next hold takes the hands. There is no limp and no change to the choice or speed of the next move. In the TV cut an exchange can open with a wrestler still favouring a move from an omitted stretch. The hand on the back or chest has no collision check and can clip gear or hair.

### Pop-up powerbomb

A powerbomb whose receiver fights as a high flyer, luchador or striker becomes a pop-up. The choice reads the receiver's style from the roster, so it uses no seeded draw. The programme's chapters, sounds, clock and captions are identical with the pop-up switched on or off, and results, saves and commentary do not change. Both wrestlers play one authored clip on the exchange's own clock. Ragdoll physics plays no part in it.

In **Full match**, open **Moves / practice** and pick **Powerbomb** in a match with an agile receiver. Watch it from the side in **Orbit** and from **Broadcast** at 0.25×, then at 1×. The share of the exchange is given for each beat.

| Beat | What to look for |
| --- | --- |
| Approach, 0–25% | The receiver backs off, then runs in with opposite arm and leg swing and planted footfalls. The attacker stays on the spot, turns to face the run and opens the hands in front of the hips. |
| Pop, 25–45% | Both boots plant at arm's length. The attacker sinks, takes the hips and throws the receiver straight up, then lets go and opens both arms wide. The receiver tucks both knees high over the attacker's head. |
| Top, 45–55% | The legs come down either side of the head. The shins swing back over the arms and hang down the attacker's back. The receiver sits upright on the shoulders with both knees bent. The attacker holds the outside of the thighs with both feet planted. The hands are rig anchors, not a simulated grip. |
| Drop and impact, 55–62% | The attacker drives down into a deep squat. The hands slide under the thighs and the receiver's legs splay round the attacker's arms. The hands let go just before the mat and lift clear inside the legs. The receiver lands face up and astride the attacker's legs. The mat sound and the camera bump fire at 62%, the same landing marker as the classic powerbomb. |
| Recovery, 82–100% | The attacker stands back up. The receiver settles and rises away. There is no second impact cue and no snap into the next exchange. A cover comes only when the programme schedules one as its own exchange. |

The keyframes were authored on two male rigs of the same height. While the receiver is seated, the contact pass raises or lowers them to suit the attacker's actual shoulder height. The female rig's shoulders sit 5.2 cm higher above the pelvis than the male rig's. `tests/browser/popup-powerbomb.test.cjs` checks four pairings: heavy on lean, lean on heavy, a short female attacker under a tall heavy receiver and a tall heavy attacker carrying a short lean female receiver. It requires the seated hips at least 5 cm above the attacker's shoulder line with the knees bent and the trunk upright, the receiver still in the air just before the marker and on the mat at it, the attacker's knees above 30 cm at impact, and planted boots from the catch to the release. It also checks per-frame joint steps against the motion audit's limits and the receiver's legs against the attacker's arms, legs and trunk. The same test switches the choice off in a copy of the programme and compares the two.

`npm run test:motion` replays the fixture's powerbomb in both forms for both rigs and both sides. It checks grips, boot slide, landing and canvas contact and the receiver's leg overlap. The worst leg overlap is 3.1 cm, where the forearm rests on the thigh it holds. Measured the same way on the classic powerbomb before its headscissors lift, the receiver's thigh passed 11 cm into the lifter's holding arm at the top of the lift and the legs passed up to 9 cm into the kneeling lifter just before the landing.

Known limits: contact uses capsules around the bones, so brushing contact of up to 4 cm shows where a forearm holds a thigh, where the thighs sit on the shoulders and where the knees pass the attacker's thighs on the jump. Only builds from lean to heavy and the two rig heights have been checked. The receiver's run starts from wherever the previous exchange leaves them. The classic powerbomb's remaining overlap is described in [Throw technique and clipping](#throw-technique-and-clipping).

### Spinebuster, back-to-back driver and pop-up cutter

Three more slams share the powerbomb's place in a match. All are authored keyframes in `ui/js/ringside-slams.mjs`, drawn from clips supplied by the project owner. The clips were studied for order, timing and body position only. No footage, frame or likeness from them is in the repository or the game.

| Move | What to look for |
| --- | --- |
| **Spinebuster** | The attacker sends the opponent into the far ropes and waits. On the way back the attacker squats with the hips back, locks the arms round the ribs, lifts, turns and drives down. The opponent lands flat on the back. The attacker lands on both knees between the legs with both palms on the opponent, then comes up one boot at a time. |
| **Back-to-back driver** | The opponent's front kick is caught at the ankle. The attacker turns underneath while the opponent hops round the other way on the standing foot, so the legs do not cross, then hooks both arms and hoists them back to back. The opponent goes over upside down, and the attacker sits out to land. The opponent's head stays clear of the canvas. |
| **Pop-up cutter** | A kick to the body doubles the opponent over. The attacker locks both arms round the body, throws them up from palms under the thighs, then turns away underneath with the reaching arm in front. The head is caught over the shoulder on the way down and both fall, the attacker on the back and the opponent face down, heads together. The attacker rocks up on to both feet while the opponent pushes up through hands and knees. |

**Which matches show them.** `matchContext.moves` is the move book a show was booked under. Older reports have no number and keep the throws they were first watched with.

| Book | Against a flyer, luchador or striker | Against anyone else |
| --- | --- | --- |
| None | Pop-up powerbomb | Classic powerbomb |
| `moves: 1` | Pop-up, driver | Classic, spinebuster |
| `moves: 2` | Pop-up, driver, cutter | Classic, spinebuster, cutter |
| `moves: 3` and later | As book 2 | As book 2 |

The third book changes pins, not throws: see [Sunset flip](#sunset-flip). The fourth adds the [fight at ringside](#fight-at-ringside), and the fifth, which this build stamps, the [exchanges of blows](#exchanges-of-blows), the [rope runs](#rope-runs), the [charges into the corner](#into-the-corner), the [time on the mat](#time-on-the-mat) and the [boards that break](#boards-that-break). Each wrestler's powerbombs take turns through their row. The wrestler's own ID decides which comes first, and from the second book the week moves the order on, so the same wrestler does not open with the same throw every show. There is no new random draw. The length of the match, the finish, the results and saves are the same in every book; the chapter title, caption and picture are what change. In the first four books each chapter also starts at the same time. The fifth moves the chapters in between, because a wrestler who stays down takes their time out of the match. The cutter also adds one sound, the kick that sets it up. That kick is not counted as a strike in the match statistics.

**Landing physics.** The spinebuster is a flat back landing, so [landing physics](#landing-physics) takes over from the contact as it does for the classic powerbomb. The other two are not. The attacker still has hold of the body in a sit-out, and the cutter lands the opponent on the front, so both stay authored throughout.

**Different builds.** The carry follows the attacker's shoulder height. A shorter opponent's leg is held lower while they hop round, and the driver keeps the head off the canvas for every pairing checked. In the cutter the boot is aimed at the opponent's body and the head is steered to the attacker's shoulder, whatever the two heights are.

Known limits: limbs still brush, by at most 9.9 cm in any of the three. See [the table of overlaps](#throw-technique-and-clipping). The hands follow the body and are not a simulated grip. The opponent turns at the far ropes and that strand kicks on the clock, but there is no contact solve between the back and the rope. None of the three ends in a pin of its own.

`tests/browser/slams.test.cjs` checks that a match only shows moves from its own book and nothing else in it moves, that the spinebuster lands flat with the attacker on both knees, that the driver ends in a sit-out with the head clear, that the cutter lifts the opponent over the attacker's head and lands both with the heads together, and that no joint jumps between frames for either corner. It also seeks in a shuffled order and expects the same poses. `npm run test:motion` and `tests/browser/joint-limits.test.cjs` include all three.

### Sunset flip

A pin that comes out of a leap instead of a takedown. It takes the place of the leg hook in some pin attempts. The keyframes are in `ui/js/ringside-flips.mjs`, drawn from a clip supplied by the project owner on the same terms as the slams above.

| Moment | What to look for |
| --- | --- |
| **Vault** | The opponent comes in with the head down. The attacker puts both hands on their back, straddles the shoulders and dives over. |
| **Roll** | The attacker takes the waist from behind and rolls through on to the seat. The opponent grabs at the legs, is pulled off balance and sits back over the attacker. |
| **Count** | The opponent lies on the shoulder blades with the hips in the attacker's lap and both legs held. The arms lie out flat. The referee counts two. |
| **Escape** | The legs kick free, the arms come in to the chest and the opponent goes over backwards on to the knees. The attacker catches themselves on both hands. |

**Which matches show it.** Only shows booked under move book 3 or later. The attacker must fight as a quick or technical wrestler and still have the energy for a leg hook on [Auto cover](#pinfalls), and each wrestler uses it on alternate weeks. A tired attacker still drapes across the chest. Archived reports keep the pins they were watched with. The booked result, the exchange's place on the clock and everything outside that one pin are the same in either book. The first slap comes 1.1 seconds after the landing and the second 0.78 seconds later, as in any pin. The leg hook and tired cover buttons do nothing to a flip, which has no leg to hook. The deciding pin is never a sunset flip.

**Different builds.** The attacker stays against the opponent's back on the way over whatever the two sizes are. For the count each opponent is set down on their own skin, at the shoulder blades or the back of the skull, so both body models lie on the canvas.

**Cameras.** Broadcast comes down to a low three-quarter view for the count and rises with the escape. The Mat camera now stays low through every pin attempt; before, it rose behind the caption bar and hid ordinary pins too.

Known limits: limbs still brush. With capsules round the bones over six build pairings, the deepest overlap is 12.0 cm, where the attacker's thighs pass the opponent's upper arms in the dive. Through the count the attacker leans on the backs of the thighs with both palms, and the opponent's arms lie overhead inside the legs. During the count the shoulder blades are between 1 and 4 cm above the canvas, depending on the build, and the head is about 1 cm above it. The rig's neck does not bend as far as a person's, so the hips are lower than in a real one. The move is authored throughout, with no landing physics. It was checked in headless software WebGL, not on a graphics card.

`tests/browser/flips.test.cjs` checks which matches show it, that nothing else in the match moves, the captions and count, the vault, fold and hold for four build pairings from both corners, the mirror image down to the fingers, per-frame steps and shuffled seeks. `tests/browser/pin-canvas.test.cjs` skins the real body meshes and checks that neither goes more than 6 mm into the moving deck from the landing to the knees, and that the shoulders are down at both slaps. `npm run test:motion` and `tests/browser/joint-limits.test.cjs` include it.

### Exchanges of blows

Strikes used to be a routine: both wrestlers stood on their marks while one threw and the other took it. Now both of them fight for the exchange. In **Full match**, open **Moves / practice**, pick a strike exchange under **Timeline** and watch it at 0.5× on **Broadcast**, then from the side in **Orbit**.

| What | What to look for |
| --- | --- |
| **Who throws** | Either of them. Most exchanges change hands at least once, and nobody throws two in the time of one. There are eight blows: jab, cross, forearm, chop, hook to the body, front kick, low kick and high kick. Which ones depends on the style. |
| **Hit** | The part that is hit gives. A blow to the head turns or snaps it. One to the body folds the waist and brings the arms in. A low kick buckles the leg. |
| **Stumble** | A blow drives them back, a hard one further. The feet go after the falling weight, and the attacker has to step in to land the next one. |
| **Block and slip** | About a fifth are answered. A block takes it on the forearms. A slip leans out sideways while the punch goes over the top, and the one who missed falls in a little. The caption and commentary say so, and only what lands makes the sound of landing. |
| **Turning it round** | A counter comes off a blow that missed. |
| **Where it ends** | In the middle, against the ropes or in a corner. On the ropes they give and bring the wrestler back. In a corner the wrestler hits the pads and sinks. The referee gets out of the way. |

**Cameras.** Broadcast and Impact start wide, come in once the two have settled, and pull out for the last big one.

**Which matches show it.** Only shows booked under move book 5 or later, and every match on **World shows**. Archived reports keep the exchanges they were watched with. The plan is drawn from the match, week and exchange, so it is always the same, and a seek rebuilds the same picture. The winner, clock and finish do not change.

`RingsideAI.trade` in `ringside-ai.js` decides who throws what and whether it lands, and `ringside-brawl.mjs` moves the two of them. `tests/browser/ringside-brawl.test.cjs` plays 30 weeks for the rules above. In the 16-foot and 20-foot rings it also checks that a planted boot slides no more than 2 cm, that hips never pass 3.6 metres a second (3.3 over all 30 weeks), that everybody stays inside the ropes, that heads, bodies and the referee keep apart and that each blow arrives at its range.

Known limits. The last blow never knocks anybody down. Arms rest near the top rope rather than hooking over it. There is one stumble for each part of the body, sized by the blow. A walk from one corner to the opposite one has two seconds, which in a 20-foot ring is a jog: 4 of 1,193 walks passed 3.6 metres a second there. It was checked in headless software WebGL, not on a graphics card.

### Rope runs

A clothesline off the ropes used to be one short run at somebody standing still. Now one sends the other into the ropes and has to deal with them coming back. In **Full match**, open **Moves / practice**, pick a clothesline under **Timeline** and watch it on **Broadcast**, then from **Overhead** for the ropes.

| Moment | What to look for |
| --- | --- |
| **The whip** | One takes the other by the wrist, turns them and lets go. They run to the ropes, turn their back into them and lean out on them. The top two strands go with them and ring afterwards. |
| **The middle** | Three ways past. The one waiting **drops flat** and the runner has to step over them, or **leaps** with the legs apart over a runner who ducks, or swings an arm that the runner **ducks under**. |
| **The far ropes** | The runner carries on without losing speed, hits the other side and comes back. |
| **The hit** | After a drop or a leap the one waiting is up again and cuts the runner down. After a duck it is the runner who comes back with the clothesline, and the speed takes them on past the one they hit. |

**Who does what.** The one who takes control in the exchange always gets the clothesline. Only high flyers, luchadors and other air wrestlers leap over, and they run the ropes more often than anybody else. The commentary calls each part as it happens.

**Which matches show it.** Only shows booked under move book 5 or later, and every match on **World shows**. Archived reports keep the short run. The run always takes the same time, so in a bigger ring it is faster: up to about 5 metres a second in 16 feet and 6 in 20.

**Cameras.** Broadcast and Impact hold a wide, still picture for the run and close in for the hit.

`ringside-chase.mjs` has the routes, the footfalls and the poses. `tests/browser/ringside-chase.test.cjs` checks which matches show it, that each boot lands once and does not slide, that the hips meet the ropes at both ends in 16, 18 and 20 feet, that the leap clears the runner's head and the ducking head clears the arm, that no two parts of the bodies overlap by more than 8 cm, that the referee is out of the way and that a seek gives the same picture.

Known limits. The whip is never reversed yet, and every run ends in a clothesline. In the leapfrog a forearm brushes a thigh. On **Orbit** the runner can leave the picture at the ropes in a 20-foot ring. It was checked in headless software WebGL, not on a graphics card.

### Into the corner

About two in five of the runs under move book 5 go to the corner and not the ropes. In **Full match**, open **Moves / practice**, pick clotheslines under **Timeline** until one starts with a whip into the corner, and watch it on **Broadcast**.

| Moment | What to look for |
| --- | --- |
| **The whip** | One takes the other by the wrist and sends them across the ring. They turn and hit the pads with their back, the head goes over the top pad and the arms fall along the ropes. The pads and the strands tied to them shake. |
| **The charge** | The other one comes after them at a run. |
| **It lands** | The attacker leaves the floor and splashes them against the pads with the arms up. They sag, walk out on loose legs and are cut down. |
| **Nobody home** | The one in the corner slips out past the shoulder on the far side. The charge goes chest first over the pads. They back out holding their ribs, turn round and are cut down. |
| **Up and over** | The one in the corner takes the top ropes, hops on to the middle ones and leaps over the charge with the legs apart. It goes in low, shoulder first between the pads. |

**Who does what.** The one who takes control in the exchange always gets the clothesline at the end. If the attacker does the whipping, the charge lands. If they are the one whipped in, they get out of the way. Only high flyers, luchadors, strikers and showboats with the energy for it go up on the ropes. The commentary calls each part.

**Which matches show it.** The same ones as the rope runs: shows booked under move book 5 or later, and **World shows**. Tag and cage matches have it as well. Archived reports keep the short run.

**Cameras.** Broadcast and Impact follow the run across, settle on that corner and wait there for the charge. Ringside goes back and up for the leap. Whoever gets out of the corner always goes round the far side, so they do not stand in front of the crash.

`ringside-charge.mjs` has the routes, the footfalls and the poses. `tests/browser/ringside-charge.test.cjs` checks which matches show it, that both bodies are heard in the pads, and in 16, 18 and 20 feet that no planted boot slides, that backs and shoulders meet the pads and do not go through them, that boots and hands are on the ropes for the climb, that no two parts of the bodies overlap by more than 8 cm, that the referee is out of the way and that a seek gives the same picture.

Known limits. In the splash the bodies press up to 14 cm into each other for a moment, mostly thigh against shin. The whip is never reversed, every charge is a splash, and nobody stays in the corner for more. It was checked in headless software WebGL, not on a graphics card.

### Time on the mat

A wrestler used to be back on their feet about two seconds after every big landing, whether it was the first of the night or the twentieth. Now the damage they have taken decides how long they lie there and how hard it is to get up. In **Full match**, open **Moves / practice**, pick a chokeslam early under **Timeline** and one late in the match, and watch both on **Broadcast**.

| Moment | What to look for |
| --- | --- |
| **The landing** | The move is authored until the bodies touch the mat. From there [landing physics](#landing-physics) has the one who falls: the body bounces, the arms and legs are thrown and drop. The harder the move and the more damage before it, the looser they are. |
| **Lying there** | The chest heaves, the head rolls, a knee comes up and sinks again, a hand goes to the ribs or the head. |
| **Not yet** | Somebody badly hurt pushes up on one arm, holds it for a moment and drops back. It happens once or twice before they make it. |
| **Getting up** | Slower the more they have taken. |
| **The other one** | Puts up to four boots in, walks round them, plays to the crowd or stands bent over getting their own breath back. After a dropkick, a driver or a cutter both of them are down, and whoever is hurt less is up first. |

**How long.** Each fall adds to a count of punishment, and so does lost energy. Over 59 simulated matches, about 17 falls each, the one who took the move was flat for between 1.1 and 8.7 seconds. The middle value was 2.2 seconds in the first third of a match, 3.7 in the second and 4.8 in the last. About half of the falls had one failed try to get up, and one in twelve had two.

**It costs the match nothing.** The clock of the exchange stands still while they lie there, and the exchanges around it give up the time. The match is as long as it was, the finish comes at the same second and the result is the one that was booked. **TV cut** keeps each of its exchanges whole, with the time on the mat in it.

**Which falls.** Clotheslines, suplexes, chokeslams, dropkicks and every throw in the powerbomb's place, in shows booked under move book 5 or later and in **World shows**. Pin attempts and the fight at ringside keep their own timing. The commentary says who is down, who tries, who puts the boots in and who gets up. Archived reports get up as fast as they did.

**Cameras.** Broadcast and Impact come down and closer while somebody lies there. Ringside pulls back so that the one standing keeps their head in the picture.

`ringside-down.mjs` has the poses and each wrestler's own clock, `ringside-match.js` finds the time and `ringside-ai.js` decides how long and what the other one does. `tests/browser/ringside-down.test.cjs` checks that more damage means longer down, slower up and more failed tries; that older books, the length of the match and the finish are unchanged; the commentary; the TV cut; and in 16, 18 and 20 feet that no limb jumps, the body lies on the mat, nobody leaves the ring, no two parts of the bodies overlap by more than 8 cm, the boots land and do not sink in, no planted boot slides, and that any moment gives the same picture when you come back to it.

Known limits. In the first 1.3 seconds after a back-to-back driver a shin and an arm press up to 10 cm into each other. A boot goes up to 9 cm into the body it lands on, and may stop up to 22 cm short on a small opponent. The physics lasts about a second; after that the lying wrestler moves on authored poses. The referee does not count when both are down. Nobody drags them up by the head yet; elbows and knees are dropped on them from move book 6, [below](#beating-on-somebody-who-is-down). It was checked in headless software WebGL, not on a graphics card.

### Beating on somebody who is down

The time a wrestler spends flat on their back is a chance for the other one, and a risk. In **Full match**, open **Moves / practice**, pick a clothesline or a chokeslam from the second half of the match under **Timeline**, and watch on **Broadcast**. Not every fall has one: play a few.

| What happens | What to look for |
| --- | --- |
| **Elbow drop** | The one standing lines it up, cocks the arm with the fist at the chest, and falls on both knees beside the ribs with the point of the elbow in the chest. The one underneath jolts: head and legs come up off the mat, and a hand goes up. |
| **Both knees** | Arms out, a short hop, and both knees come down on the body. They slide off to the mat and stand up one foot at a time. |
| **Rolling out of the way** | Somebody who is about to take the match over does not wait for it. They tuck their arms in and roll once, away from the one coming down, who hits the mat with the elbow or both knees and stays there holding it. The one who rolled is on their feet first and waiting. |

**Who rolls.** Only a wrestler whose turn it is next: the next exchange already belongs to them, or it is the last fall before they win. So a roll is always a change of momentum, and the match never gives it to somebody who then goes on losing. The desk moves **In control** to them at the moment the other one hits the mat, the crowd comes up, and the commentary says who rolled and who is up first.

**How often.** Over 40 simulated matches under move book 6 there were 43 drops that landed, 40 that missed and 68 lots of boots, out of about 700 falls. After their own signature a wrestler plays to the crowd, so nothing is dropped then. Nothing is dropped on somebody face down, or after a driver or a cutter, where both are down.

**It changes nothing else.** The drop happens inside the time the wrestler was going to lie there anyway. The match is as long as it was, the bell comes at the same second and the result is the one that was booked. Because one wrestler is down for longer or shorter, a match can have up to five exchanges fewer than under book 5.

**Which matches show it.** Shows booked from now on, which are saved with move book 6, and **World shows**. Shows booked earlier and archived reports play back exactly as they did.

`ringside-ai.js` decides whether there is a drop, which one, and whether it misses. `ringside-match.js` gives somebody who rolled their short clock and adds the sound. `ringside-down.mjs` has the poses: `dropping` for the one coming down, `takeDrop` for the one under it and `rollAway` for the roll. `tests/browser/ground-attacks.test.cjs` checks, over 40 matches, that drops only happen to somebody lying face up with time left to get up; that only the next one to attack rolls, that they are up first and the desk and commentary say so; that the length, the bell and the finish match book 5; and, in 16, 18 and 20 feet over two of each kind of drop on different pairs of builds, a sixtieth of a second at a time, that no limb jumps, no planted boot slides, nobody goes under the mat or leaves the ring, the elbow or knee lands within 30 cm of the line of the body, a roll gets at least 30 cm clear, both are back on their feet, and the same moment always gives the same picture. `tests/browser/joint-limits.test.cjs` runs its two matches under book 6, so knees, elbows, hips and forearms are checked through the drops as well.

Known limits. At the moment it lands the forearm and the near thigh can be up to 13 cm into the body under them, and the attacker's head pushes them up off the chest by a few centimetres straight after. An elbow or a knee can land up to 26 cm to one side of the middle of the chest on a much bigger or smaller opponent. The one who rolls always rolls once, the same way, away from the attacker; there is no kick-up and no roll towards the ropes. The landing of a miss is authored, not physics. Checked in headless software WebGL, on contact sheets of an elbow that lands, an elbow that misses and both knees landing; a miss with both knees was only measured, not looked at.

### A signature and a finisher for every wrestler

Every wrestler has a move that is theirs and a name for the way they end a match. Open a wrestler in the **Locker room** and both are on their profile, under the record: hold the pointer over either to see what the move is.

| | What it is | When it happens |
| --- | --- | --- |
| **Signature** | One of the moves the ring already has: chokeslam, powerbomb, spinebuster, back-to-back driver, pop-up cutter, vertical suplex, dropkick or running clothesline. Which one follows what they do: a powerhouse slams, a flyer kicks or cuts, a technician throws. | Once in a match, in the last third, on an exchange that is theirs. Never straight after another big throw, and never a move they have just done. The crowd comes up as it lands, and the one who hit it plays to them. |
| **Finisher** | The dive off the top, the running high kick or the overhead slam that already ends a match, with the winner's own name on it. | At the end, by the winner. Nobody has one in a draw, a count-out or a disqualification. |

**The names.** A name is one word from a list of 150 (places, weather, materials: *Harbour*, *Ballast*, *Midwinter*) and what the move is (*Slam*, *Cutter*, *Lariat*), or for a finisher how it ends (*Verdict*, *Curfew*, *Toll*). So Kayla Stone, a technician, has the Backroad Suplex and finishes with the Sandbar Lesson, and J. Strike, a brawler, has the Capstone Charge, a running clothesline. They are worked out from the wrestler's permanent ID and style every time they are wanted. Nothing is saved, old saves need nothing, and no result, rating or injury ever reads them. All of them are invented: no wrestler's own name is in theirs, and none is taken from a real wrestler's move. No two of the 1,000 wrestlers in the game share a signature name or a finisher name: a wrestler's number picks the word and the ending, and every number lands on a different pair. A wrestler made outside that list (a custom or legacy one) gets theirs from their ID the same way, and could share one. A wrestler whose style changes can get a different move with a different ending.

**It is the hardest thing they have.** Whoever takes one lands as if they had already been through a good deal more: the body is thrown about further on the mat and stays limp for longer, and nobody is back up in under about five seconds. Over 40 simulated matches they stayed down 8.0 seconds on average after a signature, against 4.8 after any other throw, and what it took out of them stays with them for the rest of the match.

**What you read.** The desk and the match card call it by name: "Kayla Stone calls for the Backroad Suplex!", then "Kayla Stone hits the Backroad Suplex!". Over the 3D picture, where nothing names a move, it is "calls for the signature!" and "hits the finisher!".

**It changes nothing else.** The signature takes the place of the exchange that would have been there, so the match is as long as it was and the bell comes at the same second. It only happens in shows booked under move book 6 and in **World shows**; older shows and archived reports play back exactly as they did. Where there are no ropes (an open platform or a cage underground) nobody's signature sends anybody into them: those wrestlers keep theirs for a ring that has some.

`repertoire(uid, style)` in `ringside-ai.js` gives both; `plan` puts the signature in, and `call` and `desk` say it. `tests/browser/own-moves.test.cjs` checks that all 1,000 wrestlers have both, that no two share either name, that the names are built only from the lists and never from the wrestler's own name, who gets which move, that each signs at most once, late, on their own offence and not after the same move, that whoever takes one stays down and the one who hit it plays to the crowd, the desk lines and the plain ones over the picture, the cheer, the finisher's lines for all three finishes, rings without ropes, and that books 0 to 5 have neither and the same length, bell and closing.

Known limits. A signature is one of the moves everybody can do: it looks the same as that move, and there is no pose yet for calling for it. The finisher is still one of three endings, so two flyers finish with the same dive under different names. There is no slow motion or flash of cameras on either yet. In a tag match each of the four can sign once. Nothing counts how often a signature has been hit, and nobody kicks out of one because of what it is.

### Fight at ringside

Some full matches spill out of the ring. The attacker clotheslines the opponent over the top rope, follows them out, throws them back into the barricade, lands two chops there and rolls them back in under the bottom rope. The keyframes are in `ui/js/ringside-outside.mjs`.

| Moment | What to look for |
| --- | --- |
| **Over the top** | The arm crosses the throat. The opponent keeps hold of the top rope, which sinks under them, lands feet first on the mats and goes down on their back. |
| **Going out** | The attacker leans on the ropes to look, turns, steps out between them on to the apron and drops to the floor. The referee comes across. |
| **The count** | It starts when both are on the floor. The referee's arm comes down on each number and the caption shows it. |
| **The barricade** | Pulled up by the neck and shoulder, shoved with both hands, back first into the wall with the arms thrown over it. Two chops across the chest. |
| **Back in** | Marched to the apron by the neck, driven into the side of the ring (from move book 5), rolled in under the bottom rope, with the attacker behind them. Both are up again before nine would be called. |

**Which matches show it.** Only shows booked under move book 4 or later, so archived reports keep the match they were watched with. A match has one at most. Over 200 booked weeks, 35% of matches between a technical and a quick wrestler had one, 60% with one brawler and 86% with two. In a Hardcore Match it was 87%, and there the referee does not count. Tag, cage, ladder and squash matches and battle royals never leave the ring. It takes the time of two ordinary exchanges. The booked winner, the finish and the length of the match do not change.

**Cameras.** Broadcast and Impact cut between a low camera in the aisle and a wide one over the barricade. Ringside stays with the one in the aisle. Hard, Arena, Overhead and Orbit turn or move with the fight and return with it. The key moments list has an entry for it.

Known limits: every fight at ringside is this one, or its mirror image over the other near ropes. Nobody is counted out here. With capsules round the bones over four build pairings, a hand goes up to 6 cm into the other wrestler in the shove. The attacker's own forearms pass up to 14 cm into their trunk while they duck through the ropes. Tag partners use the same steps. It was checked in headless software WebGL, not on a graphics card.

`tests/browser/ringside-fight.test.cjs` checks which matches have one, that nothing else changes, the count, the floor, apron and barricade, planted boots, each blow, clear heads, shuffled seeks and both cameras for four build pairings from both corners. With the server running, `node tests/browser/ringside-fight.cjs` books one from the management screens and checks every camera, the captions, the still cards and that nothing is saved.

### Fights underground

Two of the [underground leagues](WORLD_SHOWS.md#underground-leagues) have a ring with no ropes, two have an octagon with a cage, and two have an ordinary old ring. Concrete is all round every one of them. On **Watch world shows**, pick **Underground**, then **RYW Written Off** or **NSW Nobody Leaves**, and watch in **Full match**.

| Ring | What is different |
| --- | --- |
| **No ropes** | A bare platform of boards with the canvas nailed over it. Nobody can run the ropes, hang on to them or reach for them to break a hold, so fights stay in the middle until somebody goes off the edge. They fall back over it, land flat on the concrete and are followed down. The rest is the [fight at ringside](#fight-at-ringside), against the fence. It happens in nearly every match. |
| **Eight sides and a cage** | Wire between eight padded posts, 1.85 metres high. A whip across the ring ends at the wall: they hit it and stop, and it does not send anybody back. The charge that follows lands, or crashes into the wire when the other one slips out. An exchange of blows can end with a back against a post. Nobody leaves, and there are no rope breaks. |
| **Off the top of the cage** | A flyer's finish goes up the wire on to the top of a post, stands there and dives, 45 cm higher than from the top turnbuckle. |

**It takes more out of them.** Somebody thrown off on to concrete, or driven into the cage, loses more energy than from the same thing in a padded ring and [lies there longer](#time-on-the-mat). The winner, the length of the match and the way it ends stay as they were booked.

**Nobody goes through the wire.** The moves were made for ropes, which bend. Where a back, an elbow or a hand would pass the wire or a post, `ringside-cage.mjs` straightens the body and folds the arm until it does not.

**What the cage is based on.** The best-known octagon is about 30 feet across, with a fence just under six feet high and padding on the posts and the top rail, on a platform four feet up. Ours is smaller, 6.6 metres between opposite posts, because the moves were made for the 16-foot ring. The measurements come from [Wikipedia](https://en.wikipedia.org/wiki/Mixed_martial_arts_cage) and [Dimensions.com](https://dimensions.com/element/ufc-octagon).

`ringside-platform.mjs` builds the platform, the cage and its gates. `tests/browser/underground-fights.test.cjs` checks that nothing needing ropes happens without them, in the action or the commentary; that nobody's body or feet cross the open edge before they are thrown off it; the fall, the landing and the way back; that no joint goes through the wire or a post in an exchange of blows or a charge; the climb and the dive; that the length and the bell are unchanged; and that a seek gives the same picture.

Known limits. Nobody climbs the cage in the middle of a match, only for the finish, and nobody fights on top of it. There is one way off the open platform, over the same two edges. A shoulder presses up to 3 cm into the foam of a post. The referee's hand reaches over the open edge when a pin is close to it. A cage match booked in a career still has the old square cage on the ring. All of this was checked in headless software WebGL, not on a graphics card, and nobody has listened to the new sound of the wire.

### Boards that break

An electronic barricade, apron or ring post is a screen, and a body thrown into it leaves a mark. The first hard hits crack that section: the picture runs on behind the cracks, a little out of place, with some lamps dead. More hits on the same section break it: there is a hole with the circuit boards behind it, small pieces fly and lie on the floor, and a few sparks go out. **It stays that way for the rest of the card.** What breaks in the first match is still broken in the main event, and a cracked section is easier to finish off. In **World shows**, watch **Drums of War** from the first match.

| What hits it | How hard |
| --- | --- |
| Thrown into the barricade | The hardest. It cracks the section, and the next one on the same spot usually breaks it |
| Driven into the side of the ring | New in the [fight at ringside](#fight-at-ringside): before they are rolled back in, the opponent is run into the apron |
| Shoulder or chest into the post | When a [charge into the corner](#into-the-corner) finds nobody there |
| A splash in the corner, or a chop against the barricade | A little each time |

**Which shows.** Only those that have the electronic boards, bought or hired, and only the kind they have. A printed barricade, a cloth apron and a printed or plain post do not break, even beside others that are screens. Shows booked under move book 5 or later and **World shows** have it; archived reports keep their boards whole. Over 210 nights of the ready-made shows with such boards, 188 ended with at least one marked. They had 96 broken sections between them (65 posts, 30 barricade, 1 apron) and 310 cracked ones.

**It is only seen and heard.** Nothing is saved, no wrestler is hurt by it, the equipment is whole again at the next show and there is no bill. The commentary calls a new crack or break, there is a sound for each, and **TV cut** keeps the exchange that did the worst of it. **Highlights** shows what earlier matches left and breaks nothing itself. With reduced motion the section is simply broken: no pieces fly and there are no sparks.

`ringside-breaks.js` works the damage out from the resolved matches of the card, in order. The luck in it comes from the match and the moment, so opening the matches in any order gives the same boards. `ringside-cracks.mjs` draws it: one patch over each spot that can be hit, with the board's own picture in it. `tests/browser/ringside-breaks.test.cjs` checks that nothing mends during a card, that older books and shows without the boards are untouched, that a TV cut shows a break, that the cracks are where the body hits in 16, 18 and 20 feet and for all three barricades, that the pieces land and lie still, and that any moment gives the same picture. With the server running, `node tests/browser/ringside-breaks.cjs` watches a ready-made show over two matches, with and without reduced motion.

Known limits. There are six spots: two on the barricade, two on the apron and two posts, because that is where the fights go. The pieces are swept up between matches. Main screens, the ramp and the announcers' desk do not break. On a post the damage is small from the Broadcast camera. Drawing it made no measurable difference in headless software WebGL, 733 ms a picture against 746 without; it was not checked on a graphics card.

### Standing pop-up (viewer only)

The standing pop-up is a second form of the pop-up powerbomb that only the viewer plays. Matches never choose it. `ringside-match.js` is unchanged, so programmes, results, saves and commentary are the same as before, and the generic powerbomb and the run-in pop-up are untouched. It was authored from a written description of the technique: the opponent is thrown straight up from a standing start and caught on the shoulders in powerbomb position in one fluid motion ([Powerbomb, Wikipedia](https://en.wikipedia.org/wiki/Powerbomb)). No video was viewed for it. The clips named in the request were not available in this environment, so no timestamp, pose or pace in this section comes from footage. Every figure here is measured on our own animation.

To open it, serve the browser build as in [Try it](#try-it) and go to `http://127.0.0.1:3000/ui/ringside_viewer.html`. No game page links to it. It replays the first powerbomb of one fictional fixture: a five-minute power match, Powerhouse against High flyer, with the beat at 69.05 s and 8.70 s long. Both panes use the same fixed side camera. The left pane plays the beat as matches do, as a run-in pop-up. The right pane swaps the standing form into a copy of the beat. The clock runs from 0.6 s before the beat to 1.6 s into the next exchange, so both panes show the handover. The gold marker is the landing cue, the programme's own slam sound at 62% of the beat. Use **Play**, the timeline, **1× normal** and **¼ quarter**. Space also plays and pauses.

Times are in seconds before the landing cue, for this beat.

| Moment | Run-in pop-up | Standing pop-up |
| --- | ---: | ---: |
| Approach ends, arm's length | 3.22 | 2.25 |
| Toss starts | 2.90 | 1.99 |
| Top of the toss | 1.84 | 1.14 |
| Seated on the shoulders | 1.48–0.45 | 0.85–0.45 |
| Back on the mat | 0 | 0 |

- **Approach.** After the blend out of the previous exchange, the standing receiver walks straight in at up to 0.66 m/s and never backs off. At that point the run-in receiver is still backing off, by another 0.2 m, then sprints in at up to 1.91 m/s. At the end of the approach the pelvises are 0.81 m apart, against 1.06 m for the run-in, which is still closing. The attacker steps up and opens the hands in front of the hips in both forms.
- **Silhouette.** Both forms use the same toss, so the high shape is the same. At the top of the toss the receiver's pelvis is 19–20 cm above the attacker's head pivot in all four tested pairings: 1.84 m against 1.65 m, or 1.79 m against 1.59 m under the shorter female attacker. The standing toss is shorter, 1.4 s against 1.74 s, and so is the seat, 0.4 s against 1.03 s, so the catch flows into the drive.
- **Settle.** From the start of the drop both forms share the clock, so the drop takes the same 0.45 s and lands on the same cue. From the cue to the end of the beat the two forms stay within 3.4 cm on every joint, from stepping that started differently. At the end of the beat they agree within 2 mm, so the next exchange starts from the same place. The viewer's own check finds 8 differing pixel samples between the panes at the cue and 71 at 1.2 s after it, against 4403 at 1.5 s before it.

`tests/browser/standing-popup.test.cjs` scans programmes for six styles on each side with each of the three finishing moves, and no beat chooses the standing form. It checks that the standing clock reaches the landing marker at 62%, never runs backwards and matches the run-in from the start of the drop. For the four pairings of the pop-up test it checks the walk speed below 1 m/s, a gap that only closes, the pelvis peak at least 10 cm above the attacker's head pivot, the seated top, the attacker's planted boots and standing finish, per-frame joint steps and leg clearance. It also checks that from the cue on the poses stay within 5 cm of the run-in's. Swapping the walk for the run-in's back-off and sprint fails it. `tests/browser/joint-limits.test.cjs` replays the standing form from both sides. With the server running, `node tests/browser/standing-viewer.cjs` loads the page and compares the panes. It is part of `npm run test:browser`.

Known limits: the standing form has not been compared with any footage. The walk uses the default gait. Only the approach, the clock and the length of the seat differ from the run-in: the toss, seat, drive and recovery poses are shared. The viewer uses a plain studio ring, with no crowd, canvas sag, contact shadows, broadcast camera or sound. The near ropes are left out so they don't hide the wrestlers. Only the four pairings above and this one fixture beat have been checked.

### Throw technique and clipping

The tie-up and the three slams were compared with written descriptions of how each is worked and taken safely. The sources are listed at the end of this section. The changes are poses only. The clock, chapters, sounds, captions, results and saves are unchanged, and ragdoll physics plays no part.

In **Full match**, open **Moves / practice** and pick each move. Watch from the side in **Orbit** at 0.25×, then in **Broadcast** at 1×.

| Move | What to look for |
| --- | --- |
| Lock-up and arm control | Each wrestler steps slightly away from their collar arm, so the heads pass ear to ear instead of pressing face into face. |
| Any back landing | Powerbombs, the chokeslam, the suplex, the clothesline, the dropkick and the finishing slams all end the same way. Both arms spread to about 45° and the palms slap flat as the back lands. The chin stays tucked. After a chokeslam the protective hand still goes back to the throat. |
| Jab and cross | The arm reaches out almost straight, at about 160° at the elbow, and the knuckles meet the nose or cheekbone. Before, the bigger wrestler punched with the elbow bent to 109–128°, so the fist rose into the forehead like an uppercut, and the smaller one with the arm locked at 165–176°. |
| Vertical suplex | The receiver ducks under the near arm before stepping in. That arm locks round the neck and the far hand takes the ribs. The receiver's arm lies over the shoulder and behind the lifter's neck, and both arms swing round the outside on the way in and out. On the way down the receiver's inner arm falls clear of the lifter's head. |
| Classic powerbomb | The receiver ducks, then bends forward with the head between the lifter's thighs, a standing headscissors. The lifter stands wide with the knees turned out, bends over the receiver's back and reaches round the outside of the waist to lock the hands under the belly. The receiver holds the backs of the lifter's thighs. On the drive the receiver's legs leave the mat hanging, swing up behind, and the body turns upside down with the back against the lifter's chest, as in a piledriver. The lifter keeps pulling. The receiver flips the legs over the shoulders, knees wide either side of the head, and sits up facing the lifter while the hands slide round the flanks to the thighs. The knees close again before the drive down. The receiver lands astride the kneeling lifter with a boot either side of the hips. |
| Chokeslam | The throat is held at arm's length and shown off. The lift is one push to the end of a straight arm, as high as the attacker's own shoulder and arm allow, with the receiver always on the camera's side. The receiver keeps the legs together and long through the drop, and they fall past the front boot. |
| Selling after a landing | A hand clutching the chest or ribs rests on the hunched trunk. It used to be placed on the upright body, so it sank into the chest as the wrestler bent over. |

`tests/browser/move-realism.test.cjs` checks four pairings in the three-minute fixture: heavy on lean, lean on heavy, a female attacker on a heavy male, and a heavy male on a lean female. Every side and mirror is sampled.

| Check | Requirement |
| --- | --- |
| Back landing, 0.02 s after each slam | Each wrist is more than 55 cm out from the line of the spine and less than 10 cm above the canvas, with the chin tucked. The chokeslam's protective hand is exempt. |
| Classic powerbomb, 0.1 s after landing | The receiver's boots are on opposite sides of the lifter's pelvis, each more than 40 cm out, and more than 80 cm apart. |
| Chokeslam, 0.15–0.05 s before landing | The receiver's ankles are less than 20 cm apart. |
| Vertical suplex, 27–34.5% of the exchange | The lifter's near upper arm and forearm stay more than 10 cm from the line of the receiver's spine. The closest point was 0.2 cm. It is now 13.8 cm. |
| Classic powerbomb, 44–52% of the exchange | The receiver's thighs stay more than 18 cm from the line of the lifter's spine. The closest point was 12.3 cm. It was 22.3 cm after the first pass and is 32.2 cm with the headscissors lift, which turns the receiver over in this window. |
| Side headlock, 25–75% of the exchange | The two head pivots stay more than 30 cm apart. |

All six tests fail on `896c8eb`. The suplex and classic powerbomb checks also fail on `46fd9f1`, the commit before this pass.

`tests/browser/slam-contact.test.cjs` measures how far any limb of one wrestler passes into the other. It puts capsules, a little slimmer than the skin, round the bones of both, and samples every 0.05 s from 4.2 s before the landing to 0.4 s after it, for four build pairings from both corners. Flesh gives where two bodies hold each other, so up to about 10 cm is a grip.

| Move | `f561983` | Now | Where the worst overlap is now |
| --- | ---: | ---: | --- |
| Vertical suplex | 15.5 cm | 9.0 cm | A hand at the waist as they lock up |
| Chokeslam | 11.1 cm | 9.5 cm | The upper arm against the chest as the attacker steps in |
| Classic powerbomb | 12.4 cm | 9.9 cm | A hand at the waist in the headscissors |
| Pop-up powerbomb | 8.5 cm | 8.5 cm | The head against the stomach in the catch |
| Spinebuster | 15.8 cm | 9.8 cm | A forearm under the back just before the landing |
| Back-to-back driver | 15.5 cm | 9.9 cm | A hand on the ribs as the kick is caught |
| Pop-up cutter | 13.7 cm | 9.1 cm | A forearm brushing a shin on the way down |

The same file checks that a powerbomb seats the receiver 10–22 cm above the lifter's shoulders whatever the two heights, that the knee does not jump as the lifter gets up, and that a pinner's forearms stay out of their own chest. A tall lifter used to have a small receiver's hips 6 cm below the shoulders. All of these checks fail on `f561983`. An earlier survey with thicker capsules gave the figures in older notes, so the two sets do not compare.

`npm run test:motion` stays within every per-frame step limit.

The headscissors lift turns the receiver through a whole forward roll, so its drive now takes 0.95 seconds instead of 0.68. The landing, the mat cue and the drop are unchanged. In exchanges shorter than about 6 seconds the lift, brace and drop are compressed together, as they already were below about 5.2 seconds.

Punches used to open the same 8.2 cm gap between the wrestlers whatever their builds. The gap is now worked out for the pair from their poses at the instant of impact, so that the wrist reaches the face at 98.5% of the arm's length from the shoulder. It ranges from 6 to 19 cm in the three-minute fixture and is held for the whole strike. Measuring it every frame instead pushed the roots apart as the shoulder drove forward and the head snapped back, so the bodies moved up to 3.3 cm between frames. With the gap held, the largest root step around a punch is 1.8 cm, the same as before. Across the 17 punches in the opening and the fixture, the elbow now lands at 160–161° and the front of the fist 28–42% of the way up the receiver's head. The forearm still rises 20–39° because the shoulder sits below the face, more steeply when the smaller wrestler punches up.

Known limits:

- The headscissors flip from upside down to seated takes about 0.4 seconds and has no weight shift through the lifter's legs.
- A forearm across a wrestler's own body in a setup or selling pose can pass 15–16 cm into their own trunk. A general self-collision pass was tried and removed because it made elbows and fingers jump between frames.
- The survey also counts a palm resting on the belly as 13–16 cm of overlap with the wearer's trunk. Renders of those frames show the hand on the surface.
- Only the chest and rib clutches follow the hunched trunk. The hand that goes to the lower back now swings wide of the hip, and still brushes the flank by up to 7.5 cm.
- Only the four pairings and the three-minute fixture above were tested, in headless software WebGL rather than on a graphics card.

Technique references: [Professional wrestling throws](https://en.wikipedia.org/wiki/Professional_wrestling_throws) for the suplex, powerbomb and chokeslam; [Bump (professional wrestling)](https://en.wikipedia.org/wiki/Bump_(professional_wrestling)) for the arm slap and chin tuck; [Professional wrestling holds](https://en.wikipedia.org/wiki/Professional_wrestling_holds) for the collar-and-elbow tie-up.

### Joint limits

The limb solver in `ringside-pose.mjs` and the hand code in `ringside-hands.mjs` now treat each limb as a set of joints with a human range of motion. It changes poses only. The clock, chapters, sounds, captions, results and saves are unchanged, and the limits are worked out afresh every frame from the match clock.

- **Knees and elbows are hinges.** The hinge axis is fixed in both bones, so the kneecap and the point of the elbow always face away from the bend. Neither joint can bend backwards or sideways against its upper bone. Before, the skin was turned separately from the bend, so a knee could fold like a bird's leg while the kneecap faced forwards.
- **Hip rotation.** Turning the knee about the hip-to-boot line keeps the boot exactly where it was asked to go. The solver uses that freedom to bring the thigh's rotation back within 45° inward and outward. A knee authored exactly backwards turns back outward rather than flipping side to side between frames.
- **Hip swing.** The thigh stays within 130° of flexion, 30° of extension, 50° of abduction and 30° of adduction, measured in the pelvis frame. When a boot target lies outside that range, the whole leg swings back to the edge of the range, so the boot falls short instead of the hip dislocating. The knee's rotation is then solved again about the new line.
- **High kicks.** The captured kicks kept the spine bend but not the backward tilt of the pelvis, so a head-high kick needed 160–170° of hip flexion while standing upright. A standing kicker now leans back by the shortfall, up to 46°, and the guard hands follow half of that lean. In the test fixtures the kicker leans 34–44°. The boot keeps its authored angle, so the lean does not tip the toes further into the face.
- **Headscissors stance.** The receiver of the classic powerbomb bends over with the pelvis tilted about 115°. With the soles held under the hips, the knees could reach the mat only by bending backwards. The held soles now sit 20 cm further back, side by side, so the knees bend forwards, the hips stay within 130° and both soles stay flat.
- **Pinned backs.** In a cover the defender lies with the elbows bent out along the mat. The upper arm now turns with that bend, which carries the shoulder-blade skin up. Before, a sideways elbow crease dragged it down. The flatter male bind therefore rests 3 mm lower in a cover, and the near fall splays the defender's knees less, so the back and hips stay on the canvas.
- **Free hand in the elbow pull and wrist spin.** The hand that isn't gripping was held out behind the hip with the elbow at the side, so the forearm pointed out and back. That turned the upper arm up to 54° further out than the shoulder window allows, and it read as a stiff, bent-back arm. The free hand now rests out in front of the hip, in a low guard. It comes no closer to the opponent than before: at least 15 cm between the free wrist and the opponent's trunk, thighs and upper arms.
- **Forearm turn.** The rig has no forearm twist bone, so all of the hand's turn shows at the wrist. In a cover and after the bell, the pinned wrestler lies with the arms laid out overhead and, before, with the palms pressed flat to the canvas. That needed up to 157° of pronation, nearly twice a real forearm's 80°, and the wrist tape pinched into a bow tie. While the arms are laid out, a hand whose flat palm would need more than 60° now rolls onto its back, fully by 155°, and the fingers relax into a loose curl. Once the arms are laid out, the pinned hands turn at most 29°. Any turn past 80° either way is then stopped. In the fixture that backstop decides 0.2% of hand frames, for up to about 0.2 s at a time: as the arms slap the mat on a back landing, which needed up to 89°, and as the pinned arms come back down. Rolling the palm also removes the 35–42° single-frame wrist jumps at 60 Hz as the pinned arms reach the mat and after the bell. Other steps of up to 32° in the same stretch were there before and remain.
- **Shoulder rotation** gets a soft limit, described under the known limits below.

| Joint | Solver limit | Clinical reference |
| --- | --- | --- |
| Knee | Hinge. Straight to 135° of flexion. | 0–135° (AAOS). 137.7° (men) and 141.9° (women) flexion, 1.0–1.6° extension (CDC, ages 20–44). |
| Elbow | Hinge. Straight to 145° of flexion. | 140° (AAOS). 144.6° (men) and 150.0° (women) flexion (CDC, ages 20–44). |
| Hip rotation | 45° inward, 45° outward. | 0–45° medial and lateral rotation (AAOS). |
| Hip swing | 130° flexion, 30° extension, 50° abduction, 30° adduction. | 130.4° (men) and 133.8° (women) flexion, 17.4–18.1° extension (CDC). 45° abduction, 30° adduction (AAOS). The extension and abduction limits are looser than these averages. |
| Forearm turn | 80° pronation, 80° supination from thumb-up, all shown at the wrist. While a pinned wrestler's arms are laid out, a palm held flat to the canvas rolls onto its back from 60°. | 0–80° pronation and supination (AAOS). |
| Shoulder rotation | 155° inward, 95° outward of a neutral reference centred in front of the scapular plane. Soft. | No clinical figure applies directly. The window was set from natural and impossible test poses, such as the arm hanging, out to the side, forward, overhead and behind the back. |

To see the difference, open **Moves / practice** in **Full match**, pick **Powerbomb** in a match whose receiver is not agile, and watch from the side in **Orbit** at 0.25×. During the standing headscissors, the receiver's feet now stand back behind the hips and the knees bend forwards. Before, the knees bent backwards. A head-high kick now leans the kicker back. Before, the kicker stood upright with the thigh nearly vertical.

`tests/browser/joint-limits.test.cjs` runs the three-minute fixture for a heavy male with a lean female and the reverse, every 1/15 s. It also replays the suplex, both powerbomb forms and the chokeslam from each side at 120 samples per exchange. On `a3ac836` the knee hinge was out by up to 180°, the elbow hinge by up to 170°, the hip swing by up to 44.8°, and hip rotation by up to 124° inward and 134.8° outward. Now the hinges are within 0.1°, the swing stays in range, and hip rotation goes at most 1.6° inward and 1.4° outward past its limit. The test allows 1°, 1° and 3° respectively. For the shoulder, it counts bent arms more than 5° past the window: 1.1% of all of them, against 4.1% before the free-hand change, and 0.2% of those with the upper arm within 45° of hanging, against 4.2%. It fails above 1.5% and 0.5%, and if the free arm in the elbow pull or wrist spin goes more than 5° past the window. For the forearm it measures each hand's turn against the forearm about the line from the wrist to the middle knuckle: at most 80° of pronation, and 80° of supination, held there by the backstop, against 157° of pronation before. It fails above 80.5°, if the backstop stops more than 0.4% of hands (0.14% now, 2.1% with the backstop alone), or if the pinned wrestler's hands turn more than 40° once the arms are laid out overhead (29° now). A survey that is not part of the repository sampled two fixtures and both rig orders at 30 Hz. It found the same: hinges exact, the thigh always inside its swing range, and hip rotation never more than 2° past 45°. `npm run test:motion` stays within every per-frame step limit.

Known limits:

- **The shoulder limit is soft.** It turns the elbow back toward the range only as far as it can without the elbow jumping between frames. Stronger settings made the referee's elbow jump during the count and an attacker's elbow jump in the aerial finish. The 1.1% of bent-arm frames still past the window are mostly raised-arm holds: the headscissors receiver's hands on the backs of the lifter's thighs (up to 37° past), the suplex lifter's tucked arm and the receiver's draped arm, the wristlock defender's reach for the rope (up to 25°, aimed at the real rope) and the clothesline wind-up (10°). Turning those elbows alone did not bring them inside: the hand targets would have to move. Near half a turn from the range, the pull lets go on purpose rather than flip the elbow from one side to the other.
- **The shoulder window does not vary with arm position.** It measures rotation against one reference, so the allowed turn does not narrow or widen with where the arm points, as a real shoulder's does.
- **Ankles, the wrist's bend, the spine and the neck have no anatomical limits in this layer.** The boot stays within a 50° cone about the shin. In the three-minute fixture the ankle bends up to 50° towards the shin, about what a deep crouch under body weight can reach. The foot turns up to 50° inward against the knee and tilts sideways by up to 41°, both more than a real ankle allows, mostly in the air or lying down after a throw. Only the forearm's turn is limited, not the bend of the hand against it. A palm pressed flat to the canvas while the forearm points steeply down bends the hand back by up to 99°; a real wrist manages about 70°, or nearer 90° under body weight. The hand also tilts sideways by up to 48°. Limiting that bend would push the fingertips into the mat. The neck reached 52° flexion, 46° extension, 61° turn and 32° tilt. The spine reached 50° flexion, 30° extension and 45° turn.
- **Authored setups still need care.** A kick whose boot lies beyond the hip's reach falls short of its target, and some authored elbow targets still ask for a turned-out arm, which the soft shoulder limit only partly corrects.
- **Limited coverage.** Only the three-minute fixture, two survey fixtures, the two rigs and light and heavy builds were checked, in headless software WebGL.

Range-of-motion references: [CDC Normal Joint Range of Motion Study](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html) for the CDC averages, and a [copy of the AAOS range-of-motion values](https://www.scribd.com/document/585002577/AAOS-ROM-VALUES) for the AAOS figures. The AAOS table was read from that secondary copy, not from the AAOS directly.

### Hands and grips

An arm has one free choice once the shoulder and hand are placed: which way the elbow points. Several moves asked for an elbow that lay almost along the arm itself. The smallest movement then swung it to the other side, and the forearm and hand spun with it, by up to 99° between two frames. In twelve matches of 13 minutes a hand turned more than 40° in one frame 312 times, and a forearm 257 times. The same matches now have none, and the largest turn is 37°. The figures compare `1b420d0` with this branch at 60 frames a second.

| Where | What changed |
| --- | --- |
| Chokeslam | The palm closes on the throat, not the chest, and the arm straightens under the lift. |
| Powerbomb | The receiver's arms swing out wide of their own shoulders between the two holds, not across them. |
| Suplex | The lifter's far palm takes the ribs, and the receiver's draped palm turns in behind the neck. |
| Back landings | The elbows meet the mat out past the shoulders, so a small bounce no longer rolls the forearm over. |
| Cover and pin | The arm rides up and over the leg it hooks. A hand that drops to take the weight turns palm down on the way. The beaten wrestler's elbows stay low while the arms fall out to the sides. |
| Top-rope splash | The elbows point up and back while the arms swing behind the diver. |
| Hurt back | The hand drops past the hip on its way to the small of the back. |

`tests/browser/hand-turns.test.cjs` plays four 13-minute matches with the newest move book: every exchange up to twice from each corner, then the finish and the celebration. It fails if any hand or forearm turns 38° or more in one frame, or if a gripping palm does not face the body it holds. No hand is excused. Each change in the table was undone in turn in a private copy, and the test failed every time. Results, sounds, timing and saves are untouched.

On the lifter's shoulders in either powerbomb, the receiver now steadies themselves with both hands on the lifter's head. Their hands used to reach for the shoulders, which are under their own thighs.

Known limits: 35° in one frame is still a quick flick. Four more full matches reached 35° in the back-to-back driver and 33° in the pop-up powerbomb. The check covers turning, not whether fingers sink into what they hold.

### How to check a change

1. Run `npm test` and `npm run test:motion`. The latter samples the actual skeletal transforms for both meshes at 60 samples per second. It reports the peak value, the affected rig, a move or exchange and the time in seconds. Exchange times start at their chapter. Set `VERBOSE=1` for the largest fast steps in each sequence.
2. In a disposable career, watch a singles match and a registered tag match. Compare **Broadcast**, **Overhead** and a side view in **Orbit** at 0.25×. In the wrist turn, watch the joined hands through the middle of the rotation. In a duck, check for a missed punch before the counter. Look for the first boot contact and the first frame the rope recoils.
3. At the vertical suplex, watch both performers return to guard. Check that the receiver comes down on the far side and the bodies separate before returning to their starting sides. In the aerial finish, inspect both boots during the climb and watch for a continuous arc from the top pad. Compare the cover with a submission or draw. Only the deciding pin gets three mat slaps.
4. Replay the same chapter after seeking away. The pose and clock should match. Advance once, reopen the archived report and compare the official, match length and result. With the local server running, `node tests/browser/studio-play.cjs` checks the player in Chromium, including the WebGL fallback.

### Contact checks

A comparison against `1abeaa5` used a heavy male Powerhouse and a lean female Striker with fatigue 30 and 55, respectively. The match was a 13-minute pinfall with side zero on offense for each throw. The table gives the smallest distance between the two head pivots in 201 evenly spaced samples per throw, including recovery. These distances are centre to centre. Hair and facial surfaces can be closer.

| Throw | Previous build | Paired motion |
| --- | ---: | ---: |
| Chokeslam | 24.7 cm | 34.6 cm |
| Powerbomb | 10.3 cm | 38.2 cm |
| Vertical suplex | 8.0 cm | 37.8 cm |

At 9.36 seconds in highlights, the shorter wrestler’s jab went from 28.4 cm below the target head pivot to 3.7 cm below it. The wrist stays forward of the face to allow for the fist. After a side view exposed a folded elbow, the wrestlers now leave more room for straight punches. The tests require shoulder-to-wrist reach above 88% of arm length on those hits. During review the attacker also briefly sat back after a standing throw. Powerbombs and chokeslams now have their own standing recovery.

Run `npm test` to exercise both orders of the mixed-height pairing. The tests check for more than 30 cm between head pivots across each of the three throws. For the two standing throws they also compare ankle positions at the top and bottom of the lift, check wrist height at impact and verify that the attacker starts to stand. Additional checks cover a deliberately missed strike, a crowded tie-up and returning to a frame after a seek.

The motion audit applies the game’s joint matrices, width and height scales, rotation and position before comparing the two wrestlers. It tests the new grips and knee plant with each wrestler on offense. At each count it checks that the shoulders are level, measures the distance from the attacking wrist to the hooked knee, and measures the official’s wrist above the mat. It checks for at least 16 cm of shoulder lift during the escape.

The first review caught an ankle below the mat as the defender sat up and an elbow flipping during the same recovery. Keeping the feet forward while seated and moving the hand around the shoulder fixed both in the sampled poses. The official’s wrist initially stopped 21 cm above the canvas. A deeper crouch with more forward lean brought the wrist pivot down to 5.5 cm. The measurements cover skeletal pivots. Finger placement and cloth contact still need visual inspection.

### Evidence from the previous build

Review covered the earlier 3D and arena gameplay recordings, including the tie-up around five seconds, the first fall around 16.7 seconds, the climb and splash at 17–20 seconds and the cover and recovery at 21–24 seconds. Numerical checks also exercised kick and power finishes outside that recording.

| Check | Previous build | Change |
| --- | --- | --- |
| Deepest elbow bend | 164.3° at 17.93 s on the female lifting rig | A two-link solver caps flexion at 145°. |
| Lowest knee or ankle pivot | 28.5 cm through the canvas at 23.18 s on the male power finish | Project the bend onto the feasible part of the joint circle and plant the foot during recovery. |
| Lowest elbow or wrist pivot | 5.1 cm through the canvas on the aerial receiver | Constrain the wrist target and rotate the elbow clear of the mat. |
| Landing and recovery | The splash slowed near the mat and the cover held both legs flat. | A gravity-driven arc, short compression and a leg hook now precede recovery. |
| Paired wrist grip | An early version of the elbow pull left an 11.2 cm wrist gap on the shorter rig. | After scaling reach and stance spacing, the largest measured wrist gap was 4.6 cm in a mid-grip test that also varied build and height. |
| New moves in review | A raised arm snapped during a walkout and a suplex rotation unwound during blending. | Move the hand around the shoulder and blend equivalent angles along the short arc. |

The [joint motion diagrams in 38 CFR § 4.71, plates I and II](https://www.law.cornell.edu/cfr/text/38/4.71) illustrate the reference angles and anatomical zero. The game uses 145° elbow flexion and a conservative 135° knee cap. The forearm turns the hand at most 80° either way, and the bend of the hand follows the pose. The boot stays within about 50° of the lower leg orientation. These are animation constraints. They do not model individual joint laxity or every axis of the shoulders, hips or spine. The automated clearance check measures joint pivots. It cannot establish clearance of every mesh vertex.

### Footage used for motion study

- [Running strike and countered lift, House of Glory](https://commons.wikimedia.org/wiki/File:MJF_vs_Ken_Broadway_-_House_of_Glory_Wrestling.webm). Around 9:38–9:43 a ducked clothesline precedes a running strike. The receiver lands about a third of a second after the strike and the boots keep rising. At 12:25–12:26 the hips drop before a waist-lock lift. The separate [clothesline photograph](https://commons.wikimedia.org/wiki/File:Tyson_Dux_clothesline_to_Pepper_Parks_%28cropped%29.jpg) shows the arm extending past the opponent.
- The [chokeslam support](https://commons.wikimedia.org/wiki/File:Abyss_chokeslam.jpg), [powerbomb carry](https://commons.wikimedia.org/wiki/File:Michael_Elgin_Power_Bomb.jpg) and [powerbomb landing](https://commons.wikimedia.org/wiki/File:Kraven_powerbomb.jpg) photographs informed the grip targets and order of leg movement. These are reference images only.

- [Outdoor wrestling exchange, Pexels 40802146](https://www.pexels.com/video/40802146/) and [footwork, 40802063](https://www.pexels.com/video/40802063/), uploaded in November 2026. Watch the wide base and order of the supporting step and pull. These are traditional wrestling clips.
- [Professional wrestling in an outdoor ring, Pexels 19995525](https://www.pexels.com/video/19995525/) at 2–9 seconds and [in-ring recovery, 9481017](https://www.pexels.com/video/9481017/) at 3–13 seconds. Watch the change from back contact to a forearm brace, then a knee and standing base. The referee moves in from outside the impact path.
- [House of Glory match footage](https://commons.wikimedia.org/wiki/File:Will_Ospreay_vs_Amazing_Red,_October_2021.webm) around 5:48–5:54, especially the hand lead and release into a run. [A second match](https://commons.wikimedia.org/wiki/File:MJF_vs_Ken_Broadway_-_House_of_Glory_Wrestling.webm) around 8:18–8:27 shows a wrestler using the ropes to rise.
- [Top-rope training](https://commons.wikimedia.org/wiki/File:Professional_wrestling_top-tope_training.webm) at 7–11 seconds shows hands stabilizing the body before the second foot is placed.

- The [WWE 2K26 Steam listing](https://store.steampowered.com/app/3717070/WWE_2K26/) includes the launch trailer (Steam video 257301096, 00:48–00:52) and Showcase trailer (257283676, 00:37–00:39). Frame review covered the order of hand control, knee lift, release and recoil, then the shift across a cover, leg collection and the official’s position. YouTube playback was unavailable during this review.

- Four short clips supplied by the project owner: a spinebuster, a caught kick into a back-to-back sit-out driver, a pop-up cutter and a sunset flip. Frame review covered the run, kick, duck, lift, vault, turn, landing, hold and recovery. They show real performers, so no clip or frame from them is kept in the repository. See [Spinebuster, back-to-back driver and pop-up cutter](#spinebuster-back-to-back-driver-and-pop-up-cutter) and [Sunset flip](#sunset-flip).

Only the public reference clips and excerpts, and the supplied clips, were inspected. No broadcast video, likeness or audio is embedded in the game. The movement study informed hand-authored changes and repeatable checks. No model was trained on these recordings.

## Motion sources and adaptation

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

- [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu/) and [FAQ](http://mocap.cs.cmu.edu/faqs.php). The database permits incorporation into a commercial product. Its source data cannot be resold as a data set, including in converted form. Only selected, retargeted motion curves are bundled.
- [Subject 26, trial 10](http://mocap.cs.cmu.edu/subjects/26/26_10.mpg) and the [joint data](http://mocap.cs.cmu.edu/subjects/26/26_10.amc) show a solo bend and lift. The change in hip height and knee bend around 2.6–3.4 seconds informed the leg drive. This recording is a timing reference only.
- [Subject 141](http://mocap.cs.cmu.edu/search.php?subjectnumber=141) trials 25, 31 and 33 provide forward, backward and lateral foot movement. The ankle path and change in hip height are transferred to individual steps between world-space foot contacts.
- [Subject 14](http://mocap.cs.cmu.edu/search.php?subjectnumber=14) trial 01 provides two boxing strikes. The matching [recording](http://mocap.cs.cmu.edu/subjects/14/14_01.mpg) was checked for timing, hand recovery and the weight transfer over the lead foot.
- [Subject 135](http://mocap.cs.cmu.edu/search.php?subjectnumber=135) trial 04 and [subject 144](http://mocap.cs.cmu.edu/search.php?subjectnumber=144) trial 05 provide a front kick and higher leg extension. The in-game stance, reach and contact times are adjusted for the ring.
- Reference study also covered the phases of a [lift and release](https://commons.wikimedia.org/wiki/File:Cena_FU_Animated.gif), [kicking exchange](https://commons.wikimedia.org/wiki/File:Bryan_chest_kicks_at_WM30.gif) and [illustrated takedown](https://commons.wikimedia.org/wiki/File:DDT.gif). No reference footage, game assets or performer likenesses from those examples are included.

- [Subject 18](http://mocap.cs.cmu.edu/search.php?subjectnumber=18) and [19](http://mocap.cs.cmu.edu/search.php?subjectnumber=19), trial 05, recorded two people pulling and resisting at the elbow. [Subjects 20](http://mocap.cs.cmu.edu/search.php?subjectnumber=20) and [21](http://mocap.cs.cmu.edu/search.php?subjectnumber=21), trial 10, recorded a two-person turn. The game uses both performers’ synchronized hip heights, relative travel, orientation and grip trajectory. The spacing and reach are adapted to the rigs.

- The walk, the run and the shift of weight on guard come from free motion-capture assets by [Rokoko](https://www.rokoko.com/). Strides were averaged into one, mirrored so both sides match, and fitted to the game's skeleton. Only those three tables are included, in the game's own format. No capture file or character model is in the repository.

The suplex, powerbomb, chokeslam, short-arm knee, standing wristlock, other holds, falls, recovery, top-rope action, pins, escapes and officiating use keyframes, interpolation and inverse kinematics. There is no paired wrestling stunt capture for these throws.

### Rebuild the movement curves

The repository already includes the generated module. To rebuild, run the following in Bash with curl, Python 3, NumPy and SciPy. The CMU archive serves its files over HTTP. Use the recorded checksums before processing.

```bash
set -eu
motion=$(mktemp -d)
for clip in 141_25 141_31 141_33 14_01 135_04 144_05 18_05 19_05 20_10 21_10; do
    subject=${clip%_*}
    url="http://mocap.cs.cmu.edu/subjects/$subject"
    if [ ! -s "$motion/$subject.asf" ]; then
        curl -fsSL "$url/$subject.asf" -o "$motion/$subject.asf"
    fi
    curl -fsSL "$url/$clip.amc" -o "$motion/$clip.amc"
done
checks="$PWD/tools/ringside_motion.sha256"
(cd "$motion" && sha256sum -c "$checks")
python3 tools/pack_motion.py "$motion"
```

## Constraints

This is a browser prototype. The wrestlers use two body meshes, shaped to each wrestler, with a shared selection of heads, skins, haircuts and outfits. Portrait uploads stay on the cards. The automatic model is an approximation and does not reconstruct faces from photos.

Venues share the same ramp alignment, and a ring has [one of three sizes](#the-ring). Only [underground](#fights-underground) is there one without ropes or with eight sides. Different shows change the branding. The long program uses a finite set of exchanges, strike combinations and counters. Pacing and attacks repeat in longer matches. It shares the opening and three finish families with highlights. Ring ropes respond to proximity, turnbuckle loading and timed impacts. The ring does not solve arbitrary collisions or change match outcomes. Hands, hair and ropes can still intersect. Feet can slide, especially on climbs and through falls. Wrestlers favour a landing for a few seconds, with no lasting effect on how they move. Camera choices include views behind posts and ropes. The audience uses simpler meshes in the back rows. The show lighting casts shadows on the wrestlers alone, from one lamp, and darkens other contacts from the depth buffer. The broadcast starts paused with reduced motion. Slow devices can switch to a 640 × 360 ring layer during playback. Pausing restores 1280 × 720. Hardware acceleration is strongly recommended.

### What the 3D view still lacks

In order of how much each one hurts the picture, reviewed again on 23 December 2026 against 77 clips of the entrances, stage effects, arenas, moves and finishes:

1. **Faces.** Eighteen heads, blended in pairs, for a thousand wrestlers. Up close they are still stiff, and some do not match their portrait. The renderer [accepts individual sculpts](#optional-sculpted-wrestlers), but none are included.
2. **Use of the space.** One [fight at ringside](#fight-at-ringside), always the same exchange, in singles matches only. Nobody uses the steps, the desk or the ramp, there are no tables, chairs or ladders, and a match won by count-out still ends in the ring.
3. **The Workshop.** Downloaded layouts and roped rings of five, six or eight sides do not reach a match, and the Workshop's layout page does not offer the buildings, the ringside layouts or the stages.
4. **Empty seats.** The stands are full in 3D whatever the ticket sales were.
5. **Fans up close.** The front rows can be seen, and their faces and hands are very simple.
6. **Entrances.** Clothes vanish at the bell instead of being taken off, and nobody carries a prop.
7. **Contact.** Holds overlap by up to about 10 cm where flesh would give. A wrestler's own forearm can still pass up to 7 cm into their thigh in the pop-up powerbomb and 4 cm getting up from a dropkick, and further while covering a pin. A hand can brush up to 8 cm into the thigh on the run off the ropes.
8. **Tiredness.** A worn-out wrestler stands lower, breathes harder and hurts for longer. They stumble in an [exchange of blows](#exchanges-of-blows), and still sell every hold and throw with the same few poses, with no limp.
9. **The opening tie-up.** The first one of a match is still upright with the arms out. The lean is only in the lock-ups that follow.

Limbs passing through each other in the lifts, stepped edges, black creases, stiff hair and cameras behind the action were on this list and are fixed. So were the belt at the entrance, the end of the match, the dark crowd, the plain entrances and the snapping hands. See [throw technique and clipping](#throw-technique-and-clipping), [show lighting and sweat](#show-lighting-and-sweat), [belts and the celebration](#belts-and-the-celebration), [light on the stands](#light-on-the-stands), [walkout clothes, light walls and cameras](#walkout-clothes-light-walls-and-cameras) and [hands and grips](#hands-and-grips).

Tattoos, cloth that swings on shorts, different heights, and sweat that drips are smaller items after these.

## Code and checks

- `ringside-context.js` records versioned pre-show ratings and immutable identities on the report copy of the resolved card. `ringside-ai.js` plans the exchanges and derives commentary and statistics. `ringside-cut.js` selects whole exchanges and maps picture and audio to the full clock. With the server running, `node tests/browser/match-night.cjs` checks Booker and GM one-night tags, time mapping, replay links, settlement and archive fidelity.
- `ringside-lens.mjs` frames the active pair from the solved pose. `ringside-shadows.mjs` projects the joints onto the deck. `ringside-focus.mjs` applies the depth effect, contact shading, house lights and grade before the overlay. `ringside-show.mjs` holds the lighting plan, the light on the stands and the sweat curve, free of the renderer. `ringside-stagefx.mjs` works out the entrance and finish cues from the match clock, also free of the renderer. `ringside-keylight.mjs` draws the cast from the key light for the shadows on the wrestlers. `ringside-outfit.mjs` cuts the ring gear and `ringside-wear.mjs` gives it fabric and trim. `ringside-skin.mjs` picks a skin, `ringside-face.mjs` a head and haircut, and `ringside-locks.mjs` grows the hair. `ringside-sculpt.mjs` reads an optional model. `ringside-broadcast.mjs` holds the broadcast camera's path for each move. `ringside-hair.mjs` hangs long hair. `ringside-physique.mjs` shapes each body and `ringside-flesh.mjs` hangs the skin on it. `ringside-clearview.mjs` fades ropes, posts and cage walls in front of a wrestler. `ringside-jacket.mjs` cuts the walkout clothes, `ringside-portal.mjs` lights the doorway, `ringside-belt.mjs` models the championship belts and `ringside-finale.mjs` moves everyone after the bell. `show-opening.mjs` holds the running order of the show opening and paints its titles and match list, `show-pyro.mjs` works out every spark of the fireworks without the renderer, and `ringside-fireworks.mjs` draws them in the arena and places the cameras.
- `ringside-match.js` reads resolved singles and tag bouts, tracks, timing, cue points, inserts and captions. `ringside-player.js` owns controls, clock and sound. The renderer never settles a match or writes a save.
- `ringside-stage.js` composites the broadcast overlay and imports WebGL modules on demand. `ringside-arena.mjs` manages the ring, cast and cameras. `ringside-ring.mjs` builds the printed deck and skirt, the padded lip, the hardware and the floor mats. `ringside-apron.mjs` swings the skirt after landings. `ringside-canvas.mjs` computes deck movement and support heights. `ringside-collision.mjs` checks the active pair for overlap. `ringside-ragdoll.mjs` calculates the receiver’s response and times the facial reaction. `hall-plan.mjs` and `hall-desks.mjs` hold the ringside layout as plain numbers, shared with the booking page. `stage-plan.mjs` lists the stages, `ringside-stages.mjs` builds them from the shapes and finishes in `ringside-solids.mjs`, and `ringside-stageparts.mjs` adds the lights along the ramp and the stage. `ringside-venue.mjs`, `ringside-bowl.mjs`, `ringside-barricade.mjs` and `ringside-crowd.mjs` build the venue from it. `ringside-model.mjs` loads geometry, facial features and shaders. `ringside-pose.mjs` samples the motion curves and solves the limbs. It also walks each wrestler from one exchange into the next and adds the hunch after a landing. `ringside-gaits.mjs` holds the walk, the run and the guard. `ringside-footwork.mjs` plans steps, ramp height and sole clearance using the same outline as the geometry in `ringside-boots.mjs`. `ringside-hands.mjs` turns the wrists and bends the fingers. The keyframes for single moves are in `ringside-suplex.mjs`, `ringside-chokeslam.mjs`, `ringside-headlock.mjs`, `ringside-press.mjs`, `ringside-submission.mjs`, `ringside-slams.mjs`, `ringside-flips.mjs` and `ringside-outside.mjs`, `ringside-brawl.mjs` moves an exchange of blows, and `ringside-corner.mjs` runs the tag partners. `ringside-contact.mjs` adjusts both active poses before the meshes are drawn. `ringside-viewer.mjs` runs the opt-in standing pop-up viewer, `ringside_viewer.html`, on the same pose code without the arena.
- `npm test` checks results, compatibility, poses, joint limits, movement curves, partner continuity, facial identity, referee counts, elbow motion, the ring skirt and mats, and the entrance and finish lights. With the server running, `node tests/browser/studio-play.cjs` checks the Studio preview, cameras, move selection, pause and seek, replay, locked GM result and fallback. `node tests/browser/key-shadows.cjs` renders the cast shadows without opening a career, and `node tests/browser/standing-viewer.cjs` checks the standing pop-up viewer. Run `npm run test:browser` for the full browser suite. The tests use disposable careers.


## Model sources and rebuilding

### Optional sculpted wrestlers

A wrestler can have a complete model of their own. **None are included in this repository**, and no page sets one up. `ringside-sculpt.mjs` reads `window.RingmasterSculpts`, a map from a permanent wrestler ID, or a studio photo set, to a file:

```js
window.RingmasterSculpts = { RM007: "../assets/ringside/sculpts/rm007.glb" };
```

The file must be one uncompressed GLB with a single textured mesh, bound to the same 47 joints in the same order and within 2 mm of the positions in `assets/ringside/male.json` or `female.json`. The moves then drive it without retargeting. A sculpt replaces the body, hair, boots and waist gear, keeps its own proportions, and takes the ring's light, shadows and sweat. A missing, cut off, damaged or differently rigged file leaves that wrestler with the standard body, and the referee never uses one.

A sculpt's face does not move: it has no blink, wince or jaw. Before adding a file, record where it came from and confirm that its licence allows it to be published here.

### Included assets

The asset files in `assets/ringside` are ready to use. The arena and three action sheets were generated for this project. Keep the two-by-two sheet order when replacing them. The Tempest tie-up uses the existing Midnight Circuit banner. The local copy of [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0) includes its [MIT license](../ui/vendor/three/LICENSE). Its two minified modules come from the package's `build` directory.

The ring canvas uses a WebP conversion of [Rough Linen](https://polyhaven.com/a/rough_linen), photographed by colormass and processed by Rico Cilliers, from [Poly Haven under CC0](https://polyhaven.com/license). The [1K diffuse map](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rough_linen/rough_linen_diff_1k.jpg) supplies the weave over local show graphics. Reproduce the local file with `magick rough_linen_diff_1k.jpg -strip -quality 84 assets/ringside/rough-linen.webp`. No external download is needed at runtime.

The runtime meshes, joints and texture crops derive from [MakeHuman community data](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data) and the [MakeHuman CC0 system asset pack](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/). The source mesh, targets, skeleton, weights and pack are [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Source headers credit Data Collection AB, Joel Palmius, Jonas Hauquier, Manuel Bastioni and MakeHuman contributors.

The bodies, heads, brows, lashes, extra haircuts and most of the skins come from the same two sources. Five of the skins, and the relief map, come from the CC0 packs [Skins 01](https://static.makehumancommunity.org/assets/assetpacks/skins01.html) and [Skins 02](https://static.makehumancommunity.org/assets/assetpacks/skins02.html):

| File | Source skin | Author |
| --- | --- | --- |
| `skin-male-dark.webp`, `skin-relief.webp` | `mindfront_skin_male_african_middleage` | Mindfront |
| `skin-male-freckled.webp`, `skin-male-tan.webp` | `toigo_light_skin_male_freckles`, `toigo_light_skin_male_bronze` | MargaretToigo |
| `skin-female-freckled.webp` | `toigo_light_skin_female_freckles` | MargaretToigo |
| `skin-female-tan.webp` | `cutoff3d_indian_female_skin` | CutOff3D |

Only skin that ring gear leaves bare is in these files. Everything under clothing was replaced by plain colour before they were written. Curls, tight coils, ringlets, waves, locs, braids and the shag, tousled, slicked-back and pixie cuts are grown by the game and need no file.

To regenerate the numerical geometry and mapped textures, use Bash, Python 3 with NumPy, curl, unzip, Node, the project's installed Playwright and Chromium. Run from the repository root. Set `CHROMIUM_PATH` if Chromium is not at `/usr/bin/chromium`. The unpacked sources and intermediate UV coordinates stay outside the repository.

```bash
set -eu
work=$(mktemp -d)
original=https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data
for f in 3dobjs/base.obj rigs/default_weights.mhw rigs/default.mhskel \
    targets/macrodetails/{african,caucasian}-{male,female}-young.target \
    targets/macrodetails/universal-{male,female}-young-maxmuscle-{average,max}weight.target
do
    curl -fsSL "$original/$f" -o "$work/${f##*/}"
done
curl -fsSL https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip -o "$work/system.zip"
echo "b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107  $work/system.zip" | sha256sum -c -
unzip -q "$work/system.zip" 'hair/*' 'skins/young_caucasian_*/*' 'skins/young_african_*/*' 'eyes/*' 'eyebrows/*' -d "$work"
mkdir -p "$work/face"
for f in chin/chin-{bones,width,prominent}-incr nose/nose-{scale-depth,width2}-incr \
    cheek/{l,r}-cheek-{bones,volume}-incr eyes/{l,r}-eye-bag-incr \
    mouth/mouth-{scale-horiz,upperlip-volume,lowerlip-volume}-incr
do
    curl -fsSL "$original/targets/$f.target" -o "$work/face/${f##*/}.target"
done
python3 tools/build_ringside.py "$work"
node scripts/pack_ringside_textures.cjs "$work"
```

Then, with the same data folder, the unpacked system pack and the two skin packs:

```bash
python3 tools/build_faces.py DATA EYES          # *-heads.bin
python3 -I tools/build_bodies.py DATA           # *-shapes.bin
python3 tools/build_joints.py "$work"           # body-joints.bin
python3 tools/build_hair.py DATA PACK           # brows, lashes, the bob and the ponytail
python3 tools/bake_skin.py SKINS                # skin-*.webp
```

The top of each script says what its folders must hold. `*-shapes.bin` keeps six whole bodies as differences from the packed one, for one half, with a table that says which point each vertex uses. `*-heads.bin` does the same for the points of the head and the top of the neck. `body-joints.bin` holds four drawn joints and four weights for each vertex and serves both bodies.

Each mesh binary contains a little-endian 32-bit vertex count followed by interleaved vertices and then 16-bit triangle indices. Positions, normals and UVs are eight signed 16-bit values divided by 12,000. Each body vertex adds four one-byte joint indices and four one-byte weights that sum to 255. The head accessories use the head transform directly. The adjacent JSON contains 47 rest pivots. The first 17 keep their previous body indices. Indices 17–31 form the left hand and 32–46 the right, with three consecutive joints per digit from thumb to little finger. The mesh binary, JSON and shader must use the same joint layout. Rebuild both meshes together when changing this order.

Each `-face.bin` contains five groups of sparse shape changes in the order listed in `tools/build_ringside.py`. A little-endian 16-bit vertex count precedes each group. Records contain a 16-bit vertex index and six signed 16-bit offsets for position and normal, divided by 30,000 and 12,000 respectively.

### Retry 3D without restarting the report

An unavailable graphics context should return the player to match cards, leave
the show and its resolved result untouched, and allow a new *Try 3D* attempt.
Previously the renderer promise and paused stage's opt-in state retained the
first failed initialization, so even a transient GPU allocation failure
could permanently poison that viewer until the whole page was refreshed.
A failed or lost renderer is now discarded. A healthy renderer is still
reused when the player voluntarily returns to cards. If a cast is superseded
during loading, its unused actor resources are disposed rather than retained.

Regression: `CHROMIUM_PATH=/path/to/chromium node tests/browser/viewer-retry.cjs`
with the local static server running. It intentionally blocks only the first
WebGL2 allocation, then uses the viewer's own buttons to retry. It also
simulates losing an active WebGL context, confirms the card fallback and
explicit retry, and checks that the captured career remains unchanged.
This is not a guarantee that a device without supported WebGL can render 3D;
match cards remain the fallback. An unrecoverable module/download failure may
require a page refresh.
