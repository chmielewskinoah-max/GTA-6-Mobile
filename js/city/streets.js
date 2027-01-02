// Lageplan der Stadt: Straßen, Fluss, Viertel und besondere Flächen. Koordinaten in Metern
// (+x = Osten, +z = Süden). Reine Daten – das Netz daraus rechnet graph.js.
//
// Mitte (230, −60): Sternplatz mit zwei Ringstraßen (Hochhäuser). Im Nordwesten der Stadtpark mit See,
// aus dem der Fluss nach Südosten ins Meer läuft. Südwesten: Altstadt auf einem Hügel. Süden: alte
// Fabriken. Osten: Strandviertel und Promenade, Südosten: Hafen. Norden: Wohnhänge, darüber die Villen.

export const SEA = -4;                       // Wasserspiegel von Meer, Fluss und Parksee
export const CENTER = { x: 230, z: -60 };

/** Straßenarten: halbe Fahrbahnbreite, Gehweg, Fahrspuren (Abstand zur Mitte), Parkstreifen */
export const TYPES = {
  allee: { hw: 9, walk: 5, lanes: [2.0, 5.2], park: 7.75, speed: 13, prio: 3 },
  str: { hw: 6, walk: 3.6, lanes: [2.7], park: 4.85, speed: 11, prio: 2 },
  gasse: { hw: 4, walk: 2.2, lanes: [2.0], park: 0, speed: 7.5, prio: 1 },
  fluss: { hw: 13, water: true, prio: 9 },
};

const ring = (r, n, fn = () => 0, phase = 0) => Array.from({ length: n }, (_, k) => {
  const a = phase + (k / n) * Math.PI * 2;
  const q = r + fn(a);
  return [CENTER.x + Math.cos(a) * q, CENTER.z + Math.sin(a) * q];
});

/** Flusslauf vom Parksee bis ins Meer */
export const RIVER = [[-34, -196], [-8, -160], [12, -118], [7, -50], [24, 32], [72, 100], [148, 145], [235, 161], [330, 168], [430, 192], [540, 224], [622, 238], [690, 243]];

export const STREETS = [
  // ---------------------------------------------------------------- Zentrum
  { id: 'sternplatz', name: 'Sternplatz', type: 'str', closed: true, pts: ring(33, 12) },
  { id: 'ring1', name: 'Innerer Ring', type: 'str', closed: true, pts: ring(107, 16, (a) => 9 * Math.cos(2 * a + 0.7) + 4 * Math.cos(3 * a)) },
  { id: 'ring2', name: 'Uferring', type: 'allee', closed: true, pts: ring(188, 22, (a) => { const s = Math.max(0, Math.cos(a + 0.6)); return 16 * s * s * Math.cos(3 * a + 0.4); }) },
  { id: 'hauptallee', name: 'Hauptallee', type: 'allee', pts: [[-200, 0], [-130, -3], [-60, 7], [18, 4], [70, -14], [130, -38], [198, -56]] },
  { id: 'meerallee', name: 'Meerallee', type: 'allee', pts: [[263, -62], [340, -50], [432, -62], [522, -46], [606, -56]] },
  { id: 'diagonale', name: 'Observatoriumsallee', type: 'allee', pts: [[253, -83], [300, -138], [352, -204], [392, -262], [414, -318]] },
  { id: 'speicherstr', name: 'Münzstraße', type: 'str', pts: [[236, -28], [242, 40], [234, 130], [235, 186], [246, 262], [238, 332], [252, 398]] },
  { id: 'borsen', name: 'Börsenstraße', type: 'str', pts: [[207, -83], [172, -136], [150, -185], [138, -240], [146, -330], [150, -442]] },
  { id: 'theater', name: 'Theaterstraße', type: 'str', pts: [[256, -39], [308, 8], [346, 56], [372, 98]] },
  { id: 'kontor', name: 'Kontorstraße', type: 'str', pts: [[210, -34], [168, 20], [122, 66], [94, 100], [70, 133]] },
  { id: 'turmgasse', name: 'Turmgasse', type: 'gasse', pts: [[336, -84], [404, -146]] },
  { id: 'nordtor', name: 'Nordtor', type: 'str', pts: [[238, -168], [244, -250], [246, -326], [262, -434]] },

  // ---------------------------------------------------------------- Westen und Park
  { id: 'west', name: 'Weststraße', type: 'str', pts: [[-190, -352], [-206, -262], [-200, -180], [-200, -100], [-200, 0], [-200, 100], [-207, 188], [-192, 284], [-160, 372], [-118, 432]] },
  { id: 'parksued', name: 'Parkstraße', type: 'str', pts: [[-200, -100], [-132, -108], [-62, -92], [10, -86], [52, -84]] },
  { id: 'parknord', name: 'Am Nordpark', type: 'str', pts: [[-190, -352], [-104, -382], [-10, -366], [66, -322], [146, -330], [246, -326], [330, -346], [414, -318], [506, -344], [566, -380]] },
  { id: 'parkost', name: 'Seestraße', type: 'str', pts: [[78, -172], [54, -238], [66, -322]] },
  { id: 'westpark', name: 'Gartenstraße', type: 'str', pts: [[-116, -106], [-128, -52], [-120, 0], [-126, 56], [-118, 112], [-112, 172], [-84, 258], [-80, 316], [-96, 378], [-118, 432]] },
  { id: 'mittelweg', name: 'Mittelweg', type: 'gasse', pts: [[-200, 52], [-160, 46], [-126, 56], [-70, 58], [-8, 44]] },
  { id: 'schulweg', name: 'Schulweg', type: 'gasse', pts: [[-200, -48], [-160, -56], [-128, -52], [-72, -44], [-18, -48]] },

  // ---------------------------------------------------------------- Flussufer
  { id: 'westufer', name: 'Westufer', type: 'str', pts: [[-15, -88], [-17, -46], [0, 40], [32, 92], [58, 122], [98, 150], [142, 170], [235, 186], [326, 193], [424, 217], [534, 249], [612, 264]] },
  { id: 'ostufer', name: 'Kaistraße', type: 'str', pts: [[322, 104], [384, 146], [444, 169], [546, 199], [624, 212]] },

  // ---------------------------------------------------------------- Altstadt
  { id: 'altstadtnord', name: 'Stadtgraben', type: 'str', pts: [[-200, 100], [-160, 104], [-118, 112], [-62, 128], [-4, 118], [46, 108]] },
  { id: 'marktnord', name: 'Obere Marktgasse', type: 'gasse', pts: [[-207, 188], [-152, 212], [-84, 258], [-28, 250], [32, 222], [92, 200], [142, 170]] },
  { id: 'marktsued', name: 'Untere Marktgasse', type: 'gasse', pts: [[-192, 284], [-136, 304], [-80, 316], [-18, 306], [42, 292], [106, 270], [168, 252], [246, 262], [334, 272], [428, 290], [524, 300]] },
  { id: 'kirchgasse', name: 'Kirchgasse', type: 'gasse', pts: [[-4, 118], [-20, 180], [-28, 250], [-18, 306], [2, 372], [6, 438]] },
  { id: 'toepfergasse', name: 'Töpfergasse', type: 'gasse', pts: [[70, 133], [62, 172], [32, 222], [42, 292], [74, 354], [92, 428]] },
  { id: 'webergasse', name: 'Webergasse', type: 'gasse', pts: [[92, 200], [106, 270], [142, 334], [166, 408]] },
  { id: 'schmiedgasse', name: 'Schmiedgasse', type: 'gasse', pts: [[-160, 372], [-96, 378], [2, 372], [74, 354], [142, 334], [238, 332], [340, 342], [434, 362], [526, 366]] },

  // ---------------------------------------------------------------- Süden: Fabriken und Hafen
  { id: 'suedring', name: 'Südring', type: 'allee', pts: [[-118, 432], [-56, 446], [6, 438], [92, 428], [166, 408], [252, 398], [340, 414], [434, 432], [520, 428]] },
  { id: 'gleisstr', name: 'Gleisstraße', type: 'str', pts: [[326, 193], [334, 272], [340, 342], [340, 414]] },
  { id: 'kranstr', name: 'Kranstraße', type: 'str', pts: [[464, 98], [444, 169], [426, 217], [428, 290], [434, 362], [434, 432]] },
  { id: 'hafenstr', name: 'Hafenstraße', type: 'str', pts: [[534, 249], [524, 300], [526, 366], [520, 428]] },

  // ---------------------------------------------------------------- Strandviertel
  { id: 'promenade', name: 'Strandpromenade', type: 'allee', pts: [[566, -380], [596, -300], [614, -206], [612, -120], [606, -56], [612, 26], [624, 112], [624, 212], [612, 264]] },
  { id: 'palmen', name: 'Palmenstraße', type: 'str', pts: [[506, -344], [530, -256], [542, -164], [536, -46], [540, 44], [548, 118], [546, 199], [534, 249]] },
  { id: 'lagune', name: 'Lagunenstraße', type: 'str', pts: [[452, -242], [466, -150], [460, -58], [468, 28], [464, 98]] },
  { id: 'muschel', name: 'Muschelweg', type: 'str', pts: [[392, -262], [452, -242], [530, -256], [604, -262]] },
  { id: 'delfin', name: 'Delfinweg', type: 'str', pts: [[404, -146], [466, -150], [542, -164], [613, -150]] },
  { id: 'sonnen', name: 'Sonnenstraße', type: 'str', pts: [[409, 6], [468, 28], [540, 44], [613, 34]] },
  { id: 'korallen', name: 'Korallenweg', type: 'str', pts: [[372, 98], [420, 88], [464, 98], [548, 118], [624, 112]] },

  // ---------------------------------------------------------------- Norden: Wohnhänge
  { id: 'hoehenweg', name: 'Höhenweg', type: 'str', pts: [[-104, -382], [-74, -430], [-10, -442], [56, -424], [150, -442], [262, -434], [352, -458], [452, -436], [566, -380]] },
  { id: 'terrassen', name: 'Terrassenweg', type: 'gasse', pts: [[66, -322], [78, -372], [56, -424]] },
  { id: 'weinberg', name: 'Weinbergweg', type: 'str', pts: [[298, -234], [320, -290], [330, -346], [352, -458]] },
  { id: 'aussicht', name: 'Lerchenweg', type: 'gasse', pts: [[414, -318], [420, -378], [452, -436]] },
];

/** Anschlüsse an Straßen außerhalb (kurze Stummel; die Straße selbst baut roads.js) */
export const STUBS = [
  { id: 'zuHighwayNord', at: [-200, -100], to: [-216, -100], type: 'str' },
  { id: 'zuWestallee', at: [-200, 0], to: [-216, 0], type: 'str' },
  { id: 'zuHighwaySued', at: [-200, 100], to: [-219, 100], type: 'str' },
  { id: 'zuVillenWest', at: [56, -424], to: [51, -444], type: 'str' },
  { id: 'zuVillenOst', at: [352, -458], to: [357, -478], type: 'str' },
];

/** Seerundweg im Stadtpark (auch Laufweg der Fußgänger, walk.js); die Enden verbindet die Holzbrücke */
export const PARK_LOOP = [[44, -122], [32, -150], [19, -180], [13, -212], [14, -245], [4, -282], [-28, -308], [-78, -324], [-128, -318], [-160, -288], [-173, -248], [-162, -212], [-128, -186], [-92, -171], [-60, -165], [-42, -147], [-29, -122]];
/** Zugänge zum Seerundweg */
export const PARK_LINKS = [
  [[-196, -196], [-184, -206], [-164, -214]], [[-150, -108], [-142, -142], [-126, -186]], [[-62, -99], [-80, -132], [-90, -171]], [[-8, -362], [-20, -335], [-28, -308]],
  [[-104, -378], [-96, -350], [-104, -322]], [[-187, -334], [-168, -314], [-152, -297]], [[62, -250], [38, -252], [14, -245]], [[70, -176], [42, -184], [19, -181]],
  [[52, -312], [28, -298], [5, -281]], [[-28, -122], [-24, -106], [-18, -96]], [[44, -122], [44, -106], [40, -94]], [[-142, -142], [-112, -136], [-80, -132]],
];
/** Weg durch den Flusspark */
export const RIVER_PATH = [[252, 144], [280, 141.5], [306, 135], [330, 133], [350, 145], [376, 157.5], [402, 167], [424, 174]];

/** Panoramastraße über den Villenhügel (wird wie die Landstraßen in roads.js gebaut) */
export const PANORAMA = [[51, -444], [44, -470], [56, -517], [50, -542], [16, -562], [-29, -579], [-72, -599], [-99, -623], [-97, -638], [-84, -646], [-42, -634], [5, -636], [52, -626], [100, -623], [148, -622], [196, -623], [269, -603], [315, -590], [362, -584], [393, -576], [438, -567], [472, -572], [487, -571], [496, -559], [491, -544], [446, -527], [400, -513], [365, -493], [357, -478]];

/** Nordrand des Hafens: folgt der Außenkante des Gehwegs an Westufer und Strandpromenade (West → Ost) */
export const NORDRAND = [[537.6, 268.6], [538.9, 263.6], [540.6, 260.9], [542.6, 260.1], [545.7, 260.6], [560, 263.5], [575.3, 266.3], [590.9, 269.1], [600.2, 270.8], [619.1, 272.1], [621, 270.5], [624, 268.3], [625, 265.3], [625.9, 261.7], [626.6, 258.6], [627.3, 256.3], [627.9, 251.9]];
/** Zufahrt von der Strandpromenade: hier fehlt der Gehweg, die Fläche reicht bis an den Bordstein */
export const ZUFAHRT = { x0: 600.6, x1: 618.6, bord: [[600.95, 267.8], [605.1, 268.55], [610.95, 269.6], [612.85, 270.3], [614.9, 270.3], [617.1, 269.55], [617.5, 269.9]] };
/** Wasserkante des neuen Kais zwischen Flussmündung und Fischerpier */
export const NORDKAI = [[650, 253.6], [650, 266], [634, 272], [622, 287], [604, 300]];

/**
 * Zusätzliche befestigte Flächen am Rand: der Hafen. Von Norden: Fischerpier, Fischereibecken, Mittelpier,
 * Containerbecken, Containerpier. land = Südkante, ab der das Ufer aus Schotter und Dünen beginnt (keine Kaimauer).
 */
export const SLABS = [
  { id: 'kai', use: 'hafen', wall: -10, land: 520, nord: NORDRAND.length + ZUFAHRT.bord.length - 1, pts: [...NORDRAND.slice(0, 9), ...ZUFAHRT.bord, ...NORDRAND.slice(9), ...NORDKAI, [688, 304], [688, 330], [604, 328], [604, 378], [668, 378], [668, 420], [604, 420], [604, 472], [712, 472], [712, 506], [604, 506], [604, 520], [516, 520], [516, 446], [527, 440], [533, 366], [531, 300], [534.6, 283]] },
];

/** Besondere Flächen: der Block, in dem der Punkt liegt, bekommt diese Nutzung */
export const AREAS = [
  { at: [-90, -270], use: 'park' },
  { at: [230, -60], use: 'sternplatz' },
  { at: [-52, 283], use: 'markt' },
  { at: [6, 265], use: 'kirche' },
  { at: [168, 215], use: 'stadion' },
  { at: [102, 20], use: 'rathaus' },
  { at: [118, -130], use: 'oper' },
  { at: [340, 148], use: 'flusspark' },
  { at: [-126, 392], use: 'gruen' },
  { at: [190, -290], use: 'klinik' },
];

/** Hügel in der Stadt: Mitte, Reichweite, Höhe */
export const HILLS = [
  { x: 240, z: -80, r: 170, h: 11 },     // Zentrum
  { x: -48, z: 292, r: 105, h: 17 },     // Burghügel der Altstadt
  { x: 430, z: -290, r: 130, h: 9 },     // Nordosten
  { x: 292, z: 372, r: 120, h: 7 },      // Fabrikviertel
  { x: -120, z: -20, r: 80, h: 4 },
];

/** Parksee: Mitte, Halbachsen, Drehung */
export const LAKE = { x: -82, z: -236, rx: 62, rz: 42, rot: 0.35 };

/** Küstenlinie: x-Wert der Wasserkante für jedes z */
export const COAST = [[-1500, 820], [-1100, 760], [-820, 742], [-600, 716], [-470, 668], [-380, 648], [-280, 678], [-150, 694], [0, 684], [130, 692], [215, 672], [238, 690], [262, 690], [300, 650], [440, 614], [530, 607], [640, 605], [820, 690], [1100, 730], [1500, 820]];
export const HARBOR = { x0: 590, z0: 304, z1: 510, y: -10 };

/** Villenhügel im Norden: Kamm [x, z, Höhe] und Reichweite der Hänge */
export const VILLA_RIDGE = { R: 330, pts: [[-40, -800, 62], [90, -822, 92], [215, -806, 108], [340, -770, 96], [452, -704, 66]] };

/**
 * Freigehaltene Grundstücke für begehbare Gebäude: at = Punkt im Block nahe der gewünschten Straße,
 * w × d = Breite und Tiefe. Die Lage an der Baulinie rechnet plots.js.
 */
export const PLOTS = [
  { id: 'werkstatt', at: [230, 92], w: 13.6, d: 15.5 },
  { id: 'kaliber', at: [482, -14], w: 13.4, d: 11.6 },
  { id: 'zielwerk', at: [-112, 84], w: 13.4, d: 11.6 },
];
/** Eigene Wohnung: Eingang am Sockel dieses Blocks, möglichst nah an diesem Punkt */
export const HOME_AT = { x: 164, z: -44, tower: [160, -13], r: 14 };
