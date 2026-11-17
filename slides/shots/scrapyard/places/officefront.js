// World base: the office from the front, Steff walking to the door, the pickup parked beside it.
// ?armour=1 shows the armoured office + armoured pickup (later in the story).
let ARM = Q.get("armour") === "1";
const OFFICE_FRONT = {
  bg: () => {
    skyLight(); hills();
    scrapPile(1500, 640, 900, 230, 900); scrapPile(300, 630, 700, 170, 600);
    fence(-20, W + 20, 640, 230);
    ground();
  },
  mid: () => {
    officeFront(90, 820, 0.76, { armour: ARM });
    if (LIGHT === 'night' || LIGHT === 'rain' || LIGHT === 'dusk') LIGHTS.push(() => { const lx = 90 + 880 * 0.76, ly = 820 - 425 * 0.76; glow(lx, ly, 70, 0.8, '255,235,190'); g.save(); g.globalCompositeOperation = 'screen'; const cg = g.createRadialGradient(lx, ly, 10, lx, ly + 260, 330); cg.addColorStop(0, `rgba(255,205,130,${LIGHT === 'night' ? .45 : .16})`); cg.addColorStop(1, 'rgba(255,205,130,0)'); g.fillStyle = cg; g.beginPath(); g.moveTo(lx - 30, ly); g.lineTo(lx + 30, ly); g.lineTo(lx + 300, 980); g.lineTo(lx - 300, 980); g.closePath(); g.fill(); g.restore(); });
    drum(1290, 840, 26, '#3b5566'); drum(1345, 846, 26, '#7a3328');
    pickup(1300, 915, 590, { flip: 1, armour: ARM });
  },
  fg: () => {
    steff(560, 935, 0.78, { pose: 'walk', face: 'calm', look: [6, 0] });
    looseScrap(28, 960, 1075);
    tyreHeap(130, 1050, 3);
  },
};
