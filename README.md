# Scree

A realistic downhill mountain bike game that runs in the browser. Five trails (Fir Forest, Red Canyon, Snow Peak, Jump Park, Iron Mine), against up to 7 computer riders or online with friends in rooms of up to 8.

- **Ride:** W pedal, S brake, A D steer, Shift boost, C changes the camera (behind, helmet, further back, close). Hold R to start over when riding alone.
- **Your best run:** a see-through rider repeats your fastest run on each map, and the clock shows how far ahead or behind you are. Kept in your browser only. Turn it off in Settings.
- **After a fall:** press Space to get up sooner.
- **Jump and tricks:** hold Space and let go to jump. In the air, S is a backflip, W a frontflip, Space + A or D a 360 spin. Hold Space for a Superman.
- **Fight:** Q hits left, E hits right. Pick up a bat for four big swings.
- **Watch:** after you finish, the left and right arrows switch between the riders still on the hill.
- **Your own trap:** "Place a trap" on the start screen, in a room or on the results screen. Drag it onto the small map or the trail. Nobody else sees where it is.
- **Knockout:** the last rider at each checkpoint is out. The last two race to the line. Once you are out or finished, 1, 2 and 3 drop a trap in front of whoever you are watching.
- **Replays:** "Best crash" and "Best hit" on the results screen.
- **H** rings your bell.
- **Boost cans:** small ones on the trail add some boost, the big blue ones fill it.
- **Who is where:** a live scoreboard with the gaps, and a small map. Hold Tab for the big map, V keeps it open. On a phone, tap the small map.
- **Fastest times:** a table for each map on the start screen. Type a name and finish a run.
- The trails hide a few traps of their own. They do the same thing every run.

Play: https://zaid-hi.github.io/scree/

## Riding with friends

Choose "Ride with friends" and open your room, or pick one from the list. The code stays the same every time, and the room stays open after each race: everyone meets in the lobby, presses "I am ready", and it starts by itself. If the host leaves, the room moves to someone else.

Browsers connect to each other directly. The free public PeerJS service introduces them, two public MQTT brokers (HiveMQ and EMQX) carry the list of open rooms, and five public Nostr relays keep the fastest times. Room names, rider names and times are public, so use a nickname. Set the room list to "Hidden" to keep a room off it.

No build step. Open `index.html`.

## Credits

- Ground, trees, plants, rocks, bat and skies: Poly Haven (CC0)
- Far mountains in Fir Forest, Jump Park and Snow Peak: drawn from real heights around Leogang (Austria) and Mont Blanc (France), from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) by Mapzen. Austria terrain data (c) offene Daten Oesterreichs, Digitales Gelaendemodell (DGM) Oesterreich. Europe terrain data produced using Copernicus data and information funded by the European Union, EU-DEM layers. Global SRTM terrain data courtesy of the U.S. Geological Survey
- Far cliffs in Red Canyon and Iron Mine: drawn from real heights around White Rim, Utah, from Terrain Tiles on AWS by Mapzen. United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
- Rider: Microsoft Rocketbox (MIT), changed
- Bike: "Afterburner Downhill Mountainbike" by Matt Nugent (CC BY 4.0), changed. https://sketchfab.com/3d-models/e3cd36c670cd4d19ab630a8468906667
- Helmet: "Dirtbike helmet" by moto man 135 (CC BY 4.0), changed. https://sketchfab.com/3d-models/b9257d77a8ba437b8e4aa2cc1e7eb51e
- three.js, N8AO, PeerJS and meshoptimizer (MIT / CC0)

## Sound

The older sound made in code is kept in `js/sound_old.js`. Put a map name in its `OLDS` list to give that map the old sound back.

Real recordings, cut, filtered and packed in `data/snd*.js`. PDM is the Public Domain Mark the uploader put on the recording. USC is the USC Optical Sound Effects Library. One recording is CC BY 3.0: "rodando en bicicleta" by andmoral, https://archive.org/details/aporee_56639_64793, licence https://creativecommons.org/licenses/by/3.0/, cut and filtered.

| Used for | Recording | Author | Page | Licence |
|---|---|---|---|---|
| **Every map** | | | | |
| landings, small knocks land0-2 | "Riding My Rusty Bike To the Store and Back", recorder on the bike | kyle-hinton | https://archive.org/details/aporee_30897_35527 | PDM |
| landing land3 | "Bicycle ride on cobblestone" | roman.gerz | https://archive.org/details/aporee_23006_26719 | PDM |
| low part of the landings, punch, fall | "Body falls on dirt", "Two body falls on wood", "Punch & body fall; short" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_FIGHT | CC0 |
| top part of punch | "Walking on Gravel" | USC | https://archive.org/details/Red_Library_Footsteps_4 | CC0 |
| freehub hub | "10 speed bicycle; very close" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_VEHICLES | CC0 |
| bicycle bell horn | "Bicycle Bell" | USC | https://archive.org/details/Red_Library_Bells_Horns_Whistles | CC0 |
| bike bumps bat | "Axe Thuds" | USC | https://archive.org/details/Red_Library_Tools | CC0 |
| swing | "Sword Whooshes" | USC | https://archive.org/details/Red_Library_Weapons_Swords | CC0 |
| boost | "Tent or Tarp Whoosh" | USC | https://archive.org/details/Red_Library_Foley_Props_3 | CC0 |
| whip | "Whip whoosh" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_WEAPONS | CC0 |
| bike clatter clat | "Metal objects hitting and fall" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_METAL | CC0 |
| rumble | "Rocks falling" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_NATURAL_DISASTER | CC0 |
| knock | "Heavy stone falling onto stone" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_ROCKS | CC0 |
| rustle | "Horses Through Snow or Brush" | USC | https://archive.org/details/Red_Library_Animals_Horses_2 | CC0 |
| tyres | "Riding My Rusty Bike To the Store and Back", recorder on the bike | kyle-hinton | https://archive.org/details/aporee_30897_35527 | PDM |
| loose stones in the tyres | "rodando en bicicleta", dirt streets of El Horno, Colombia | andmoral | https://archive.org/details/aporee_56639_64793 | **CC BY 3.0** |
| low part of the tyres | "Rocks falling" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_NATURAL_DISASTER | CC0 |
| wind in your ears | "Jim Cook's wind; bluster; prairie wind" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_WIND | CC0 |
| **Forest** | | | | |
| skids, single stones | "rodando en bicicleta", dirt streets of El Horno, Colombia | andmoral | https://archive.org/details/aporee_56639_64793 | **CC BY 3.0** |
| place (stereo) | Owl Creek Trail Spur, Queeny Park, Missouri | Pierrot Desperes | https://archive.org/details/aporee_58876_67547 | PDM |
| touch downs | "Body falls on dirt" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_FIGHT | CC0 |
| first tune, notes | Guitar, 2018-05-06 | Brylie Christopher Oxley | https://archive.org/details/BrylieChristopherOxleyGuitar20180506 | CC0 |
| second tune, notes, can | "Floating Temple", "Time Gap", from Relaxing Ukulele | Monplaisir | https://archive.org/details/Monplaisir-RelaxingUkulele | CC0 |
| **Canyon** | | | | |
| skids | Raking gravel | rsillemann | https://archive.org/details/aporee_58391_66992 | PDM |
| place | "Gusty desert wind", "Phoenix wind" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_WIND | CC0 |
| place | Wind in Tall Grass Prairie, Oklahoma | Felix Blume | https://archive.org/details/aporee_38613_44126 | PDM |
| place | Black Canyon City, Arizona, wind in the thistles | pinbsjp | https://archive.org/details/aporee_36896_42279 | PDM |
| place | Red Rock Canyon Trail, Colorado Springs | j_raizner | https://archive.org/details/aporee_40079_45778 | PDM |
| far calls | "Canyon Wren Sings", "Red Tailed Hawk" | USC | https://archive.org/details/Red_Library_Animals_Birds | CC0 |
| touch downs | "Body falls on dirt" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_FIGHT | CC0 |
| both tunes, notes, can | "Juillet", "Hélice", from Bonjour From Paris, Nantes And Montreal | Monplaisir | https://archive.org/details/MonplaisirBonjourFromParisNantesAndMontreal | CC0 |
| **Snow** | | | | |
| tyres | "Snow Crunching on Frozen Lake", Petersburg Borough, Alaska | isaiahbowenkarlyn | https://archive.org/details/aporee_70982_82777 | PDM |
| skids | Walking in deep snow | USC | https://archive.org/details/Red_Library_Footsteps_2 | CC0 |
| place | "Cold Arctic wind" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_WIND | CC0 |
| place | "Sound of Wind on top of the Canigou Mountain", France | David Lagarde | https://archive.org/details/aporee_65562_75723 | PDM |
| raven in the place | "Raven scolding" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_BIRDS | CC0 |
| touch downs | "Body falls in hard snow" | USC / Sunset Editorial | https://archive.org/details/SSE_Library_SNOW | CC0 |
| both tunes, notes, can | J.S. Bach, Goldberg Variations, Aria, from The Open Goldberg Variations | Kimiko Ishizaka, piano | https://archive.org/details/OpenGoldbergVariations | CC0 |
