# Scree

A realistic downhill mountain bike game that runs in the browser. Three trails (Fir Forest, Red Canyon, Snow Peak), against up to 7 computer riders or online with friends in rooms of up to 8.

- **Ride:** W pedal, S brake, A D steer, Shift boost, C helmet camera.
- **Jump and tricks:** hold Space and let go to jump. In the air, S is a backflip, W a frontflip, Space + A or D a 360 spin. Hold Space for a Superman.
- **Fight:** Q hits left, E hits right. Pick up a bat for four big swings.
- **Watch:** after you finish, the left and right arrows switch between the riders still on the hill.
- **Your own trap:** "Place a trap" on the start screen, in a room or on the results screen. Drag it onto the small map or the trail. Nobody else sees where it is.
- **Knockout:** the last rider at each checkpoint is out. The last two race to the line. Once you are out or finished, 1, 2 and 3 drop a trap in front of whoever you are watching.
- **Replays:** "Best crash" and "Best hit" on the results screen. They can be saved as a video.
- **H** laughs at people.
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
- Rider: Microsoft Rocketbox (MIT), changed
- Bike: "Afterburner Downhill Mountainbike" by Matt Nugent (CC BY 4.0), changed. https://sketchfab.com/3d-models/e3cd36c670cd4d19ab630a8468906667
- Helmet: "Dirtbike helmet" by moto man 135 (CC BY 4.0), changed. https://sketchfab.com/3d-models/b9257d77a8ba437b8e4aa2cc1e7eb51e
- three.js, N8AO and PeerJS (MIT / CC0)
