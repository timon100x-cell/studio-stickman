# Scrapyard Grok prompts for script v5 (Nov 9 2026). Finished renders in Drive Render keep their names (no duplicates).
# References: character sheet when the character is clearly visible / close-up; place base picture for every scene
# in the yard, on Mill Road, in the office, storage room or crane cab.
import json, os, shutil
STYLE = "Style: hand-drawn cartoon illustration like a dark animated explainer video, clean black ink outlines, soft painted shading, muted colours, deep shadows, a richly detailed real place. No writing or text anywhere. Wide 16:9 frame."
STEFF = "Steff: a simple stickman with a round white head, thick black outline, two small black dot eyes, thick black stick arms and legs, small round white hands; brown leather cowboy hat, black flannel shirt with dark grey checks, blue jeans, brown work boots. Steff appears only once."
HANDS = "Steff's hands are small round white stickman hands; black flannel sleeve with grey checks."
STICK = "Every person is a simple stickman with a round head, dot eyes and thick black stick limbs."
INF = "The infected are stickmen with grey-green heads, pale blank eyes and torn dirty clothes."
CHASERS = "The three chasers: a big man in a torn red plaid shirt with NO left arm (empty torn sleeve), a woman in torn blue nurse scrubs, a thin man in a torn white shirt and loose tie."
RUNNER = "The runner: a stickman in a blue tracksuit and white sneakers."
REYES = "Private Reyes: a young stickman soldier, olive-green combat uniform, helmet, boots, rifle on a sling, a belt tied tight around his left upper sleeve."
def DW(d):
    return ("Dwayne: a stickman in his fifties, grey horseshoe of hair, thick grey mustache, orange hi-vis vest over a grey work shirt, dark work trousers, boots; "
            + ("his left forearm wrapped in a white towel stained red." if d < 13 else "a long healed scar on his left forearm, no towel."))
CRANE = "The crane: a yellow scrap crane on steel tracks, a small glass cab low on its body, a long arm with a big flat round black magnet disc hanging level on chains."
SIL = " Seen from outside, the driver in the cab is only a dark silhouette."
ROAD = "Mill Road: a two-lane country road running straight along the outside of the scrapyard's chain-link fence, small wooden houses and power poles on the far side, a low concrete bridge over a river further down, pine trees."
CAB = "Inside the crane cab: two black joysticks, a dusty dashboard with a red metal lunch box, a small black radio and a small photo taped to the dash, big windows."
OFFICE_IN = "Inside the office: a cluttered desk with an old computer, a filing cabinet, a window with dusty blinds, grey concrete floor, a doorway to a small break room with a vending machine, a grey metal storage room door at the back."
STORAGE = "The storage room: small and dim, grey metal shelves with boxes, tools, chains and paint cans, one bare bulb, a big shape under a green tarp at the back."
HANDSET = "The handset: a chunky yellow and black two-way radio with a short antenna and one big push-to-talk button."
TRUCK0 = "The yard pickup: a big dark grey heavy-duty four-door pickup truck with a dent in the driver door, no armour yet, no logos."
TRUCK = "The armoured pickup (zombie mobile): a big dark grey heavy-duty four-door pickup truck, dusty and worn, with a dent in the driver door and big off-road tyres; a wide angled grey steel plough cut from a bulldozer blade on the front, hung on chains; welded steel plates with narrow slats over the windshield and every window; a row of round lamps on a roof rack; a ladder on the side of the bed and spare tyres stacked in the bed; short steel plates over the wheel arches. No logos or badges."
PEN = "The killing zone: a square pen just outside the gate, walls of rusty cars stacked two high, open on the road side, an old car with alarm lights at the back."
OFFICE_ARM = "The office is armoured: a steel plate with a narrow look slot over every window, a barred steel door, a ladder to a roof hatch, and a waist-high wall of mismatched welded steel plates with short metal spikes leaning against its walls."
def YARD(day, late=False):
    """the yard in its story state on that day (late = end of that day)"""
    t = "The scrapyard: flat gravel, rows of rusty scrap cars, a tall grey chain-link fence all round with one wide sliding gate onto the road, a small one-storey grey flat-roofed office in one corner, pine forest and green hills around; nothing but grass outside the fence."
    if day > 2 or (day == 2 and late): t += " Along the inside of the fence, rusty cars stacked two high like bricks; a crushed flat yellow school bus blocks the gate."
    elif day == 2: t += " The first rusty cars already stand stacked two high along part of the inside of the fence."
    if day >= 11: t += " " + OFFICE_ARM
    elif day >= 1: t += " The office is still plain grey, no armour."
    if day >= 5 and not (day == 5 and not late): t += " A cut blue oil drum and a big white water tank stand under the office gutter."
    if day >= 22: t += " Outside the gate: a pen of stacked cars."
    return t

# finished renders in Drive Render (checked Nov 9 14:20): keep these names, no new prompt
DONE = {"magnet_swing": "sy-01-magnet_swing", "fence_runner": "sy-02-fence_runner", "chasers_arm": "sy-03-chasers_arm",
        "cab_lunch": "sy-05-cab_lunch", "office_inside": "sy-24-office_inside", "storage_key": "sy-32-storage_key",
        "dwayne_found": "sy-33-dwayne_found", "welder_find": "sy-46-welder_find", "plates_done": "sy-51-plates_done"}
SHEET = {"steff": "sy-00-steff_reference (Steff)", "dwayne": "sy-00-dwayne_reference (Dwayne)",
         "reyes": "sy-00-reyes_reference (Reyes)", "inf": "sy-00-infected_reference (the three chasers)", "truck": "sy-00-truck_reference (armoured pickup)"}
# place / prop bases: key -> shot name
BASE = {"yard": "magnet_swing", "road": "fence_runner", "cab": "cab_lunch", "office_in": "office_inside", "storage": "storage_key",
        "welder": "welder_find", "office_out": "plates_done", "wall": "wall_closed", "handset": "handset", "truck": "truck_done", "pen": "zone_alarm"}
FIRST = ["wall_closed", "handset", "truck_done", "zone_alarm"]   # new base pictures: batch 1
DAY = "sunny midday light, soft haze"; GREY = "grey overcast daylight"; DAWN = "cold dawn light"; NIGHT = "night, one warm lamp against blue darkness"
DIM = "dim, one bare bulb"; EVE = "evening light, long shadows"
P = []
def p(name, text, cam, light, att=(), sheets=()):
    P.append(dict(name=name, text=text, cam=cam, light=light, att=list(att), sheets=list(sheets)))

# ---------------- DAY 1
p("magnet_swing", "", "", "")
p("fence_runner", "", "", "")
p("chasers_arm", "", "", "")
p("yard_sign_sunny", f"Ten minutes earlier: a peaceful sunny day. The sliding gate stands wide open, the crane working in the middle of the yard, a rusty car under its magnet. Nobody else around. {YARD(0)} {CRANE}{SIL}", "wide establishing shot from the road, looking in through the open gate", "warm golden flashback light, faded warm colours", ["yard"])
p("cab_lunch", "", "", "")
p("street_trip", f"On Mill Road the runner trips and falls hard on the asphalt, the three infected right behind him. They all run from left to right along the road, parallel to the fence, seen side-on. {RUNNER} {CHASERS} {INF}", "low angle from the road surface, side view", DAY, ["road"], ["inf"])
p("street_bite", f"The three infected pile onto the fallen runner in the middle of Mill Road; only his white sneakers stick out. No blood spray, just the pile. {CHASERS} {INF} {ROAD}", "wide shot from inside the yard, through the chain-link fence", DAY, ["road"], ["inf"])
p("steff_reaction", f"Seen from outside the crane, looking in through the glass of the small cab: Steff sits in the driver's seat, both round white hands on two black joysticks, as if he is working the crane. He looks up in surprise, eyes wide, mouth open. The cab is the yellow crane's small glass cab, low on its body; only a little of the inside is visible behind him. Soft reflections of the sky on the glass. {STEFF}", "medium close-up from outside the cab, through the front glass, Steff in the middle of the frame", DAY, ["yard"], ["steff"])
p("street_run", f"Panic on Mill Road: a few people run along the road, parallel to the fence, some chased by infected; a car stopped with its doors open. {ROAD} {INF} {STICK}", "wide shot from inside the yard, through the fence", DAY, ["road"])
p("radio_alert", f"The small black radio on the crane dashboard, its little screen glowing red. The red lunch box beside it. {CAB}", "object close-up, the radio the brightest thing", DAY, ["cab"])
p("handset", f"Inside the crane cab: a yellow and black handset clipped on Steff's belt, his round white stickman hand reaching for it. Only his belt, jeans, hand and flannel sleeve are in the picture. {HANDS} {HANDSET} {CAB}", "close-up on the belt and hand, face out of frame", DAY, ["cab"])
p("pa_speaker", f"A grey loudspeaker horn on a tall pole above the scrapyard, sound rings drawn faintly in the air around it, the yard empty below. {YARD(1)}", "low angle looking up at the speaker against the sky", DAY, ["yard"])
p("heads_turn", f"On Mill Road, about ten infected stop and all turn their grey-green heads at the same moment toward the camera, toward the scrapyard. {ROAD} {INF}", "wide shot from inside the yard, through the chain-link fence", DAY, ["road"])
p("door_lock", f"Inside the crane cab, Steff leans over and pushes down the lock of the cab door, the yard through the glass. {STEFF} {CAB}", "medium shot inside the cab", DAY, ["cab"], ["steff"])
p("gate_open", f"One infected stickman walks in through the open sliding gate into the empty yard. {YARD(1)} {INF}", "wide shot from inside the yard toward the gate", DAY, ["yard"])
p("walker_turn", f"The infected stands still on the gravel and lifts its grey-green head toward the camera (toward the crane). Scrap cars behind it. {INF}", "medium shot, eye level", DAY, ["yard"])
p("boom_swing", f"The crane arm swings hard to the side, the flat round magnet flying out on its chains, dust kicking up. {CRANE}{SIL} {YARD(1)}", "wide shot from the yard", DAY, ["yard"])
p("magnet_drop", "The big flat round black magnet slams flat onto the gravel like a hammer, dust bursting up around its edges. Rusty cars behind.", "low angle close to the ground", DAY, ["yard"])
p("splashed_zombie", "The big flat round black magnet hangs a little above the gravel again on its chains. Under it, a round dent in the gravel with a flattened infected pressed into it, flat as a pancake, arms and legs spread, torn clothes; cartoon style, not gory, no blood spray. Rusty cars behind.", "low angle close to the ground", DAY, ["yard"])
p("yard_wide", f"Three more infected walk in through the open gate; above them the crane arm rises with its magnet. {YARD(1)} {CRANE}{SIL} {INF}", "extreme wide shot from far across the yard", DAY, ["yard"])
p("gate_close", f"The sliding gate is shut. The crane is parked right against the inside of the gate and a rusty car lies dropped in front of it. Empty road outside. {YARD(1)} {CRANE}{SIL}", "wide shot from inside the yard", DAY, ["yard"])
p("office_key", f"Close-up of a round white stickman hand turning a small brass key in the lock of the plain grey office door. {HANDS}", "close-up on the hand and key, face out of frame", DAY, ["yard"])
p("office_inside", "", "", "")
p("handset_floor", f"A yellow and black handset lying on the grey concrete office floor next to the desk, a white hard hat beside it, nobody around. {HANDSET} {OFFICE_IN}", "object close-up on the floor, the handset the brightest thing", GREY, ["office_in", "handset"])
p("blood_drops", "Three small dark red drops on the grey concrete floor in front of the closed grey metal storage room door.", "close-up on the floor", GREY, ["office_in"])
# ---------------- DAY 2
p("fence_dawn", f"Day 2, early morning: twelve infected push against the chain-link fence from the road side, the mesh bending inward. No car wall yet. {INF} {ROAD}", "medium shot from inside the yard", DAWN, ["road"])
p("wall_stack", f"The crane drops a rusty car onto a first row of cars standing against the inside of the fence, building a wall two cars high. {YARD(2)} {CRANE}", "wide shot from just behind the crane, over its arm", "sunny morning light", ["yard"])
p("wall_corner", "Two rusty car noses jammed tight together at a corner of the car wall, the chain-link fence right behind them, gravel underneath.", "close-up from the ground", DAY, ["yard"])
p("fence_more", f"From the road: behind the chain-link fence a car drops onto the stack with a burst of dust; on the road in front, more infected walk toward the noise. {ROAD} {INF}", "wide shot from the road side", DAY, ["road", "yard"])
p("storage_key", "", "", "")
p("dwayne_found", "", "", "")
p("dwayne_arm", "Close-up of Dwayne's left forearm wrapped in a white towel soaked dark red, his orange hi-vis vest at the edge. The arm is a thick black stick arm.", "close-up on the arm", DIM, ["storage"], ["dwayne"])
p("vending_glass", f"In the small break room: an old vending machine, its glass front smashed, sharp shards hanging, a smear of dark red on one shard, candy bars inside. {OFFICE_IN}", "medium shot of the vending machine", GREY, ["office_in"])
p("night_lock", f"At night in the office, Steff turns a key in the closed grey metal storage room door, a yellow and black handset in his other hand. {STEFF} {HANDSET}", "medium shot from the side", NIGHT, ["office_in", "handset"], ["steff"])
p("wall_closed", f"End of Day 2: the finished car wall runs along the whole fence, the crane parked inside. {YARD(2, True)} {CRANE}", "extreme wide shot from above, as if from a drone, cars small as toys", EVE, ["yard"])
# ---------------- DAY 4
p("storage_room", f"Day 4 in the storage room: Dwayne pulls a green tarp off something big at the back while Steff watches from the doorway. {DW(4)} {STEFF} {STORAGE}", "medium shot", DIM, ["storage"], ["steff", "dwayne"])
p("welder_find", "", "", "")
# ---------------- DAY 5
p("bottle_empty", "An empty crumpled plastic water bottle lying on the dusty crane dashboard next to the red lunch box.", "object close-up", DAY, ["cab"])
p("toilet_tank", f"In the office's small bathroom, Steff lifts the white lid off the toilet tank and looks in. {STEFF}", "medium shot", GREY, [], ["steff"])
p("power_out", f"The office lights go dark, the vending machine in the break room doorway black and dead. {OFFICE_IN}", "wide shot of the office", "dim grey daylight through the blinds, every lamp dark", ["office_in"])
p("sky_clouds", f"Day 5: dark rain clouds building over the scrapyard and the pine hills. {YARD(5)}", "extreme wide shot", "stormy grey light", ["wall"])
p("rain_cut", f"Next to the plain grey office, Steff cuts an old blue oil drum in half with an angle grinder, sparks flying. {STEFF}", "medium shot", GREY, ["yard"], ["steff"])
p("rain_sand", f"Close-up of round white stickman hands pouring sand and black charcoal into the cut blue oil drum under the office gutter pipe. {HANDS}", "close-up on hands and drum", GREY, ["yard"])
p("black_water", f"Next to the plain grey office, Dwayne holds a plastic cup under the tap of a big white water tank; the water coming out is pitch black. He sips it with a straight face. {DW(5)}", "medium shot", GREY, ["yard"], ["dwayne"])
p("rain_drink", f"Pouring rain. Steff holds his face under the gutter pipe at the corner of the plain grey office and drinks, hat tipped back. {STEFF}", "close-up of Steff's face", "pouring rain, grey light", ["yard"], ["steff"])
# ---------------- DAY 8-11
p("welder_start", f"Outside the plain grey office, Steff pulls the cord of the old red welder; a puff of grey smoke. The car wall behind. {STEFF}", "medium shot", DAY, ["welder", "wall"], ["steff"])
p("office_weld", f"Steff in a black welding mask welds a steel plate over a window of the grey office, bright white sparks. Only this window is plated so far. {STEFF}", "medium shot from the side", DAY, ["welder", "yard"], ["steff"])
p("office_slot", "A dark eye looking out through a narrow slot cut in a welded steel plate over a window.", "close-up from outside", DAY, ["office_out"])
p("locked_out", f"Outside the grey office: Steff stands at a barred steel door that is welded shut, welding mask pushed up, staring at it. Through the bars, a plastic water bottle stands on the floor inside. Some windows already have steel plates. {STEFF}", "medium shot from behind his shoulder", DAY, ["yard"], ["steff"])
p("hatch_look", f"From below: on the flat roof of the office, Dwayne's head and shoulders stick out of an open roof hatch; he looks straight down at the camera with a flat, unimpressed face. {DW(10)}", "low angle from the ground, looking up at the roof edge", DAY, [], ["dwayne"])
p("weld_sparks", f"From the road: inside the fence, behind the car wall, sparks fly at the half-armoured office; on the road, a line of infected stand still at the chain-link fence, listening. {INF}", "wide shot from the road", DAY, ["road", "wall"])
p("plates_done", "", "", "")
p("wall_gap", f"Night: one stacked car has slid off the top of the car wall, leaving a gap; five infected squeeze through it into the yard. {INF}", "wide shot", "night, cold moonlight", ["wall"])
p("plates_hold", f"Night: five infected beat on the welded steel plates and the spiked plate wall of the armoured office. {INF} {OFFICE_ARM}", "medium shot", "night, cold moonlight", ["office_out"])
p("gap_fix", f"At first light the crane drops a rusty car onto the gap in the car wall. {CRANE}{SIL}", "wide shot", DAWN, ["wall"])
# ---------------- DAY 13
p("dwayne_scar", "Day 13: Dwayne unwraps the white towel from his left forearm, showing a long straight healing scar, no bite marks. He is a stickman with a thick black stick arm, grey mustache, orange hi-vis vest.", "close-up on the arm", GREY, ["office_in"], ["dwayne"])
p("unlock_night", f"Morning in the small break room: the vending machine with the smashed glass front now has a piece of cardboard taped over it, covered in scribbled marks, no readable letters. {OFFICE_IN}", "medium shot of the vending machine", "soft morning light", ["office_in"])
p("chopper_high", f"An army helicopter crossing high over the scrapyard, small against the sky. Below: {YARD(13)}", "extreme wide shot looking up past the office roof", DAY, ["office_out"])
p("chopper_watch", f"Steff and Dwayne stand on the flat roof of the armoured office, looking up at the sky. {STEFF} {DW(13)}", "low angle from the yard", DAY, ["office_out"], ["steff", "dwayne"])
# ---------------- DAY 14
p("radio_convoy", f"Day 14: Steff in the driver's seat and Dwayne squeezed in beside him inside the crane cab, both leaning in to the small black radio on the dashboard. {DW(14)} {CAB}", "medium shot inside the cab", DAY, ["cab"], ["dwayne"])
p("calendar", f"Inside the crane cab: the small photo taped to the dash (a stickwoman with a brown ponytail and a boy in a red cap) sharp in the foreground; behind it, Steff's face, looking at it, soft. {STEFF}", "close-up, the photo in front, his face behind", DAY, ["cab"], ["steff"])
p("truck_cage", f"In the yard, Steff in a black welding mask welds steel plates with narrow slats over the windows of the grey pickup, sparks flying. The plough is not on yet. The pickup: a big dark grey heavy-duty four-door pickup truck with a dent in the driver door, no logos. {STEFF} The armoured office behind.", "medium shot", DAY, ["welder", "office_out"], ["steff", "truck"])
p("truck_blade", f"Dwayne holds a wide grey steel bulldozer blade steady while Steff bolts it to the front of the big dark grey pickup, which already has slatted steel plates over its windows. {DW(14)} {STEFF}", "medium shot", DAY, ["yard"], ["steff", "dwayne", "truck"])
# ---------------- DAY 18
p("can_last", "An empty bean can on the break room table, a spoon in it.", "object close-up", GREY, ["office_in"])
p("truck_done", f"Day 18: the finished zombie mobile parked in the yard. {TRUCK} Behind it, the armoured office. {OFFICE_ARM} The car wall along the fence.", "three-quarter view, eye level", DAY, ["office_out", "wall"], ["truck"])
p("crane_gate", f"The crane lifts the crushed flat yellow school bus out of the gate opening with its magnet while the armoured pickup waits, engine running. {CRANE}{SIL}", "wide shot from inside the yard", DAY, ["wall", "truck"], ["truck"])
p("road_plough", f"On Mill Road the armoured pickup ploughs through infected, bodies thrown aside like snow. {TRUCK} {INF}", "low wide shot from the road", DAY, ["road", "truck"], ["truck"])
p("plough_splat", f"The armoured pickup drives down a country road toward a small one-storey supermarket with a flat roof and a blank sign board. One infected is stuck flat across the grey steel plough on the front, arms and legs spread, like a bug on a windshield; cartoon style, not gory. {TRUCK}", "front three-quarter view, low, the plough big in frame", DAY, ["truck"], ["truck"])
p("store_inside", f"Inside a dim, half-looted supermarket, Steff fills a shopping cart with rice bags, canned fish and peanut butter jars from half-empty shelves. Behind him, Dwayne puts two banknotes on a counter. {STEFF} {DW(18)}", "medium shot", "dim grey light through dirty windows", [], ["steff", "dwayne"])
p("checkout_grab", f"At the supermarket checkouts, an infected man lunges over a counter and grabs Steff's flannel sleeve; he pulls away. The infected: a heavy man with a grey comb-over, white shirt and tie, an orange vest with a blank name tag. {STEFF} {INF}", "medium shot, Dutch tilt", "dim grey light", [], ["steff"])
p("truck_cab", f"Inside the armoured pickup: Dwayne in the passenger seat, arms crossed, staring straight ahead, unbothered; slatted steel plates over the windshield, the road ahead through the slats. {DW(18)}", "medium close-up from the driver's side", DAY, ["truck"], ["dwayne"])
p("mirror_line", f"The armoured pickup's side mirror; in it, a long line of infected following down the road. {INF}", "close-up on the side mirror", DAY, ["truck"], ["truck"])
# ---------------- DAY 21
p("truck_gate", "Day 21, noon: Steff and Dwayne sit inside the armoured pickup at the closed gate, seen through the slatted steel plates over the windshield, engine running. Both are dark shapes behind the mesh: a cowboy hat and an orange vest.", "through the windshield cage", DAY, ["truck"])
p("convoy_bridge", f"Three green army trucks with canvas covers come over the low concrete bridge on Mill Road. {ROAD}", "extreme wide shot", DAY, ["road"])
p("convoy_slow", f"The army trucks slow down as Mill Road fills with infected. {ROAD} {INF}", "wide shot from the scrapyard side", DAY, ["road"])
p("convoy_overrun", f"Infected swarm over the first army truck, a hundred hands on its canvas cover. {INF}", "medium shot", DAY, ["road"])
p("convoy_jump", f"One soldier jumps from the back of the first army truck and runs toward the trees by the river. {REYES} {STICK}", "wide shot", DAY, ["road"], ["reyes"])
p("horn_press", f"Inside the armoured pickup: a round white stickman hand slams down on the middle of the steering wheel. Through the slatted steel plates over the windshield, a crowd of infected on the road. {HANDS}", "close-up on the hand and wheel", DAY, ["truck"])
p("convoy_leave", f"On Mill Road, half the crowd of infected has turned toward the camera; far behind them, the last green army truck reverses back over the low concrete bridge. {ROAD} {INF}", "extreme wide shot from the scrapyard gate", DAY, ["road"])
p("engine_off", f"Inside the armoured pickup: a round white stickman hand turns the ignition key off; the small photo of a stickwoman with a brown ponytail and a boy in a red cap is tucked in the dash in the foreground. Slatted steel plates over the windshield. {HANDS}", "close-up on the dash", DAY, ["cab"])
# ---------------- DAY 22
p("fence_crowd", f"Day 22: two hundred infected fill Mill Road outside the scrapyard fence. {YARD(21)} {INF}", "straight down from high above, as if from a drone, people small as rice grains", GREY, ["wall"])
p("cab_think2", f"Steff in the crane cab looks up out of the window, jaw set. {STEFF}", "close-up of Steff's face", GREY, ["cab"], ["steff"])
p("traps_rebar", f"Close-up of round white stickman hands hammering rebar spikes through a thick wooden board. {HANDS}", "close-up on the hands and the hammer", GREY, ["yard"])
p("traps_wire", f"Dwayne stretches a thin wire low across the gravel to an old car outside the gate. {DW(22)}", "medium shot, low", GREY, ["wall"], ["dwayne"])
p("zone_stack", f"Outside the gate, the crane sets a rusty car onto a stack, building a pen of car walls on the road side. {CRANE}{SIL}", "wide shot", GREY, ["wall", "road"])
p("zone_top", f"The finished killing zone seen from above: {PEN} Behind it, the gate and the car wall of the scrapyard.", "from high above, as if from a drone", GREY, ["pen", "wall"])
p("zone_alarm", f"Looking out from the top of the scrapyard's car wall, over the closed gate: just outside the gate lies the killing zone, a square pen whose three walls are rusty cars stacked two high, open on the road side. At the back of the pen, against the wall nearest us, an old car with its orange alarm lights flashing. About fifteen infected stream in from Mill Road through the open side and walk toward the flashing car. Mill Road, small wooden houses, power poles and pine trees behind. {INF}", "high wide shot from the top of the car wall, looking outward; the scrapyard and its office are behind the camera, not in the picture", GREY, ["wall", "road"])
p("zone_drop", f"The crane's magnet drops a car into the full pen, dust exploding. {PEN} {CRANE}", "wide shot", GREY, ["pen"])
# ---------------- DAY 25
p("trap_reset", f"Day 25: Steff kneels on the ground just outside the gate, resetting a spike board; high above him, a car hangs from the crane magnet. {STEFF}", "medium shot", GREY, ["pen"], ["steff"])
p("spike_boot", "Close-up of a brown work boot standing on a wooden board full of rebar spikes; one spike has gone straight through the sole and sticks out of the top of the boot by the toes. Gravel around.", "close-up, low", GREY, ["pen"])
p("engine_cough", f"Black smoke coughs from the crane's exhaust; the car hanging from the magnet tilts. {CRANE}", "low angle", GREY, ["yard"])
p("car_falls", f"The car lands on the pen wall, a stack tips over, and infected stumble through the gap toward the yard. {PEN} {INF}", "wide shot", GREY, ["pen"])
p("run_crane", f"Steff runs across the gravel toward the crane in one boot and one grey sock, an infected right behind him. The armoured office and car wall in the background. {STEFF} {INF}", "low wide shot, Dutch tilt", GREY, ["office_out", "wall"], ["steff"])
p("filter_fix", "The crane's flat round magnet hanging still and empty on its chains, nothing under it.", "object close-up", EVE, ["yard"])
# ---------------- DAY 28
p("herd_road", f"Day 28: hundreds of infected coming down Mill Road toward the scrapyard. {ROAD} {INF}", "extreme wide shot", GREY, ["road"])
p("corner_over", f"Six infected climb over the corner of the car wall and run across the gravel at the armoured office. {OFFICE_ARM} {INF}", "wide shot", GREY, ["office_out", "wall"])
p("traps_fire", f"In the pen outside the gate, infected fall into a pit as its false metal floor gives way; others stumble onto rebar spike boards. {INF}", "medium shot", GREY, ["pen"])
p("truck_plow2", f"Inside the yard, the armoured pickup ploughs through the last infected. Behind the slatted steel plates over the windshield, Dwayne drives, mouth wide open, shouting. {TRUCK} {INF} {DW(28)}", "low wide shot", GREY, ["truck", "office_out"], ["dwayne", "truck"])
p("roof_rest", "Steff and Dwayne sit side by side on the flat roof of the armoured office at sunset, two dark silhouettes (a cowboy hat, a bald head with a mustache) against the orange sky.", "silhouette against the orange sunset", "orange sunset", ["office_out"])
# ---------------- DAY 30
p("handset_dawn", f"A yellow and black handset on the office desk, its little light blinking. {HANDSET}", "object close-up", DAWN, ["office_in", "handset"])
p("handset_talk", f"In the office, Steff and Dwayne lean over the handset on the desk, listening. {STEFF} {DW(30)}", "medium shot", DAWN, ["office_in"], ["steff", "dwayne"])
p("photo_dash", "The small square photo taped to the dusty crane dashboard: a stickwoman with a brown ponytail and a little boy in a red cap, both smiling.", "object close-up, the photo the brightest thing", DAWN, ["cab"])
p("zone_between", f"From the gate looking out: the killing zone pen, spike boards on the ground, a thin trip wire, and beyond Mill Road the dark tree line. {PEN}", "wide shot from the gate", DAWN, ["pen"])
p("reyes_walk", f"A soldier steps out of the trees by Mill Road, walking toward the camera. {REYES} {STICK}", "medium wide shot", DAWN, ["road"], ["reyes"])
p("dwayne_look", f"Dwayne looks down at the long healed scar on his own left forearm, quiet, mouth closed under his grey mustache. {DW(30)}", "close-up on his face and arm", DAWN, ["office_in"], ["dwayne"])
p("alarm_trip", "A soldier's boot catching a thin trip wire on the ground; behind, an old car's alarm lights flashing.", "close-up on the boot", DAWN, ["pen"])
p("herd_turn", f"Far down Mill Road, hundreds of infected turn their heads toward the camera. {INF}", "extreme wide shot", DAWN, ["road"])
p("crane_ready", f"From the crane driver's seat: a round white stickman hand on the black joystick; through the window, a car hangs from the magnet above the pen where a small soldier stands. {HANDS}", "POV from the cab, his hand at the bottom", DAWN, ["cab"])

names = [x["name"] for x in P]; assert len(names) == len(set(names)), [n for n in names if names.count(n) > 1]
OUT = "/mnt/project-files/scrapyard/grok-v5"; shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT + "/txt")
# ---------------- CUTOUTS (timon Nov 9 2026): every finished build once more as a cut-out object on a plain background
CUT = "Show it as a cut-out object on its own: a plain, flat, neutral light grey background, no ground, no scenery, no people, only a soft shadow under it. The whole object in frame, centred."
def cutout(after, name, text, att=(), sheets=()):
    i = [x["name"] for x in P].index(after) + 1
    P.insert(i, dict(name=name, text=f"{text} {CUT}", cam="three-quarter view from slightly above, the whole object in frame", light="soft even studio light",
                     att=list(att), sheets=list(sheets), sub=True))
cutout("rain_sand", "cutout_rain", "The finished rain collector from the scrapyard: a short piece of grey roof gutter with a downpipe that runs into an old blue oil drum cut in half, filled with layers of sand and black charcoal, standing on a low steel stand; a short black hose from the bottom of the drum into a big white 1000-litre plastic water tank in a grey metal cage, with a small tap at the bottom.")
cutout("office_slot", "cutout_office", "The finished armoured office from the scrapyard: a small single-storey grey flat-roofed building, ground floor only, there is NO second floor. A welded steel plate with one narrow look slot over every window, a barred steel door, a retractable ladder up to a hatch on the flat roof, and all around its base a waist-high wall of mismatched steel plates welded together and leaned against the walls, short sharp metal spikes welded onto the plates.", ["office_out"])
cutout("truck_blade", "cutout_truck", "The finished zombie mobile: " + TRUCK.split(": ", 1)[1], ["truck"], ["truck"])
cutout("traps_wire", "cutout_traps", "The three finished traps from the scrapyard, side by side: a thick wooden board with rusty rebar spikes sticking up; a square pit shown cut open from the side, covered by a thin false floor of rusty sheet metal on a hinge; and a thin wire running low to an old car's red alarm box with a little light on it.")
cutout("zone_top", "cutout_zone", "The finished killing zone from the scrapyard, like a model: a square pen whose three walls are rusty old cars stacked two high, open on one side, an old car with orange alarm lights at the back inside the pen.", ["pen"])
num, k = {}, 0
for x in P:
    if x.get("sub"): num[x["name"]] = f"{k:03d}b"
    else: k += 1; num[x["name"]] = f"{k:03d}"
V2 = {"steff_reaction"}  # redone prompts get a new file name (the bot reuses results by name)
def fname(n): return DONE.get(n) or f"sy5-{num[n]}-{n}" + ("_v2" if n in V2 else "")
order = {n: i for i, n in enumerate(FIRST)}
def made_before(base, n):
    """a base can be attached if it is finished, or it is a batch-1 base and n comes after it in batch order"""
    if base in DONE: return True
    if n in FIRST: return base in order and order[base] < order[n]
    return base in FIRST
ONE = "The office is a single-storey building: ground floor only, there is NO second floor."
def shows_office(x):
    """timon Nov 9: every picture that shows the office building from outside says it has no second floor"""
    t = x["text"].lower()
    inside = any(a in ("office_in", "storage", "cab") for a in x["att"]) and "office_out" not in x["att"]
    wide = "wall" in x["att"] and any(w in x["cam"] for w in ("wide", "above"))  # the office may show in the back
    if x["name"] in ("zone_alarm",) or x.get("sub"): return False  # looks out of the yard: no office in the picture
    return not inside and ("office" in t or "office_out" in x["att"] or "yard" in x["att"] and "one-storey" in t or wide)
def build(x):
    att = []
    for a in x["att"]:
        b = BASE[a]
        if b != x["name"] and made_before(b, x["name"]): att.append(fname(b))
    att += [SHEET[s] for s in x["sheets"]]
    att = list(dict.fromkeys(att))
    head = ("Attach " + ", ".join(att) + ".\n\n") if att else ""
    t = x['text']
    if shows_office(x): t += " " + ONE
    st = STYLE.replace(", a richly detailed real place", "") if x.get("sub") else STYLE
    return head + f"{t} Light: {x['light']}. Camera: {x['cam']}. {st}"
todo = [x for x in P if x["name"] not in DONE]
out = {x["name"]: build(x) for x in todo}
for n, t in out.items(): open(f"{OUT}/txt/{fname(n)}.txt", "w").write(t)
wc = sorted((len(t.split()), n) for n, t in out.items()); print("words", wc[0], wc[-1])
# thumbnails (from the reference batch, attachments renamed)
TH = open("/tmp/claude-0/sy/redo_msg.md").read().split("**sy-T1-thumb_magnet**")[1]
TH = ("**sy-T1-thumb_magnet**" + TH).replace("sy-65-truck_done", fname("truck_done")).replace("sy-37-wall_closed", fname("wall_closed")).replace("The armoured white pickup with a welded steel mesh cage over the windows and a yellow bulldozer-blade plough", "The armoured dark grey heavy-duty pickup with slatted steel plates over the windows, a roof lamp rack and a wide angled grey steel plough").replace("behind the cage", "behind the slatted window").replace("and sy5-065-truck_done (armoured pickup)", ", sy-00-truck_reference (armoured pickup) and sy5-065-truck_done")
def md(items): return "\n\n".join(f"**{fname(n)}**\n```\n{out[n]}\n```" for n in items)
TH = TH.replace("a small one-storey grey office in the middle,", "a small single-storey grey office in the middle (ground floor only, NO second floor),")
b1 = md(FIRST) + "\n\n" + TH.strip()
b2 = md([x["name"] for x in todo if x["name"] not in FIRST])
open(f"{OUT}/1-new-reference-pictures.md", "w").write("# Scrapyard v5: new reference pictures (send first)\n\n" + b1 + "\n")
open(f"{OUT}/2-all-other-pictures.md", "w").write(f"# Scrapyard v5: all other pictures ({len(todo) - len(FIRST)})\n\n" + b2 + "\n")
json.dump({"pictures": [dict(x, file=fname(x["name"]), n=num[x["name"]]) for x in P]}, open(f"{OUT}/plan.json", "w"), indent=1)
print(len(P), "pictures,", len(DONE), "done,", len(todo), "to make (batch 1:", len(FIRST), "+ 3 thumbnails)")
