// Einstellungen: hier neue Optionen eintragen – das Menü baut die Regler automatisch.
// In welchem Reiter eine Option steht, legt TABS in js/menu.js fest.
// Werte werden im Browser gespeichert (localStorage), falls verfügbar.

export const SETTINGS = [
  {
    id: 'volume',
    label: 'Motorsound',
    hint: 'Motor, Funkschlüssel, Ski und Kasse. Ganz links: aus. Auf iPhone/iPad erst nach dem ersten Tippen hörbar.',
    type: 'range',
    min: 0,
    max: 100,
    step: 5,
    default: 70,
    format: (v) => (v === 0 ? 'Aus' : `${v} %`),
  },
  {
    id: 'ambience',
    label: 'Umgebungsgeräusche',
    hint: 'Stadtrauschen, Vögel, Wind am Berg, Glocken, Schritte und andere Geräusche je nach Ort und Uhrzeit. Ganz links: aus.',
    type: 'range',
    min: 0,
    max: 100,
    step: 5,
    default: 60,
    format: (v) => (v === 0 ? 'Aus' : `${v} %`),
  },
  {
    id: 'silentSound',
    label: 'Ton auch im Stummmodus',
    hint: 'Für iPhone/iPad. An: Das Spiel ist zu hören, auch wenn das Gerät stumm geschaltet ist – Musik aus anderen Apps hält dafür an. Aus: Deine Musik läuft weiter, im Stummmodus bleibt das Spiel aber still.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'dayCycle',
    label: 'Tageszyklus',
    hint: 'An: 24 Stunden vergehen in 10 Minuten. Aus: die Uhrzeit bleibt stehen.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'timeOfDay',
    label: 'Tageszeit',
    hint: 'Springt sofort zur gewählten Tageszeit.',
    type: 'choice',
    options: [
      { value: 'morning', label: 'Morgen' },
      { value: 'noon', label: 'Mittag' },
      { value: 'evening', label: 'Abend' },
      { value: 'night', label: 'Nacht' },
    ],
    default: 'evening',
  },
  {
    id: 'weather',
    label: 'Wetter',
    hint: 'Wechselnd: Sonne, Wolken, Regen, Gewitter und Nebel lösen sich alle paar Minuten ab. Im Skigebiet fällt Schnee statt Regen. Klar: Wetter abgeschaltet, immer schön. Nasse Straßen sind etwas rutschiger.',
    type: 'choice',
    options: [
      { value: 'off', label: 'Klar' },
      { value: 'auto', label: 'Wechselnd' },
      { value: 'rain', label: 'Regen' },
      { value: 'storm', label: 'Unwetter' },
      { value: 'fog', label: 'Nebel' },
    ],
    default: 'auto',
  },
  {
    id: 'festive',
    label: 'Feste',
    hint: 'Nach Datum: vom 1. Dezember bis 6. Januar leuchten Lichterketten im Skidorf und in der Innenstadt, an Silvester und Neujahr steigt um Mitternacht (Spielzeit) ein Feuerwerk. Advent und Silvester lassen sich auch dauerhaft einschalten.',
    type: 'choice',
    options: [
      { value: 'auto', label: 'Nach Datum' },
      { value: 'xmas', label: 'Advent' },
      { value: 'newyear', label: 'Silvester' },
      { value: 'off', label: 'Aus' },
    ],
    default: 'auto',
  },
  {
    id: 'damageLevel',
    label: 'Schaden',
    hint: 'Wie viel Autos (und du darin) aushalten. Robust: steckt sehr viel weg. Mittel: etwa 6–7 schwere Unfälle; frontal mit über 85 km/h ist tödlich.',
    type: 'choice',
    options: [
      { value: 'robust', label: 'Robust' },
      { value: 'medium', label: 'Mittel' },
      { value: 'realistic', label: 'Realistisch' },
    ],
    default: 'medium',
  },
  {
    id: 'respawn',
    label: 'Wiedereinstieg nach dem Tod',
    hint: 'Wo du nach dem Tod weitermachst (kann auf dem Todesbildschirm auch direkt gewählt werden). Spawnpunkt: auf der großen Karte an einer erkundeten Stelle festlegen – ohne eigenen Punkt das Skidorf. Dort beginnt auch das Spiel.',
    type: 'choice',
    options: [
      { value: 'city', label: 'Stadt' },
      { value: 'near', label: 'Unfallort' },
      { value: 'spawn', label: 'Spawnpunkt' },
    ],
    default: 'near',
  },
  {
    id: 'gfxPreset',
    label: 'Grafikstufe',
    hint: 'Stellt Auflösung, Schatten, Detailgrad, Effekte, Gras & Pflanzen, Sichtweite, Verkehr und Fußgänger auf einmal ein. Danach kannst du jeden Regler einzeln anpassen („Eigene“). Hoch = so wie bisher. Ultra = alles auf Maximum, mit Gras und Blumen und 1000 m Sicht – nur für starke Geräte (PC, aktuelle Oberklasse-Handys und -Tablets).',
    type: 'choice',
    options: [
      { value: 'low', label: 'Niedrig', note: 'Meiste FPS' },
      { value: 'mid', label: 'Mittel', note: 'Flüssig' },
      { value: 'high', label: 'Hoch', note: 'Ausgewogen' },
      { value: 'ultra', label: 'Ultra', note: 'Schönstes Bild' },
    ],
    default: 'high',
    perf: { impact: 4, load: 'CPU + GPU', text: 'Gemessene Grafikzeit gegenüber „Hoch“: Niedrig ≈ 35–40 %, Mittel ≈ 65–75 %, Ultra ≈ 110–180 % (am meisten im Umland, wegen Gras und Pflanzen).' },
  },
  {
    id: 'fpsCounter',
    label: 'FPS-Anzeige',
    hint: 'Klein oben rechts unter dem Kontostand: Bilder pro Sekunde (grün ab 50, gelb ab 28, rot darunter). „Details“ zeigt zusätzlich die Bildzeit, das langsamste Bild und die Rechenzeit des Prozessors pro Bild (in ms). Kostet selbst praktisch nichts.',
    type: 'choice',
    options: [
      { value: 'off', label: 'Aus' },
      { value: 'fps', label: 'An' },
      { value: 'detail', label: 'Details' },
    ],
    default: 'off',
  },
  {
    id: 'frameCap',
    label: 'Bildrate begrenzen',
    hint: 'Höchstens so viele Bilder pro Sekunde. 30 wirkt etwas weniger flüssig, läuft aber gleichmäßiger, das Gerät bleibt kühler und der Akku hält länger. „Max“ = so viele, wie das Display schafft (60, auf manchen Tablets 120).',
    type: 'choice',
    options: [
      { value: '30', label: '30' },
      { value: '60', label: '60' },
      { value: 'max', label: 'Max' },
    ],
    default: 'max',
    perf: { impact: 3, load: 'CPU + GPU', text: '30 statt 60 Bilder halbiert die Arbeit von Prozessor und Grafikchip (≈ −50 %). Auf 120-Hz-Displays spart schon „60“ gegenüber „Max“ die Hälfte.' },
  },
  {
    id: 'renderScale',
    label: 'Auflösung',
    hint: 'Wie fein das Bild berechnet wird. Weniger = etwas weicheres Bild, aber deutlich weniger Arbeit für die Grafikkarte. Über 100 % nur, wo es etwas bringt: auf Handys mit sehr scharfem Display bis zur vollen Displayauflösung, am PC-Monitor bis 150 % (noch glattere Kanten).',
    type: 'range',
    min: 50,
    max: 150, // wird in main.js an das Gerät angepasst
    step: 5,
    default: 100,
    format: (v) => `${v} %`,
    perf: { impact: 4, load: 'GPU', text: 'Die Grafiklast wächst mit der Zahl der Bildpunkte: 75 % = 44 % weniger Pixel, 50 % = 75 % weniger. Gemessen ≈ 15–25 % bzw. ≈ 35 % weniger Grafikzeit – auf Handys mit hochauflösendem Display meist noch mehr. Umgekehrt: 125 % ≈ +15–35 %, 150 % (2,25× so viele Pixel) ≈ +40–70 % Grafikzeit.' },
  },
  {
    id: 'autoScale',
    label: 'Auflösung anpassen',
    hint: 'Wenn es an einer Stelle länger ruckelt, rechnet das Spiel dort von selbst etwas gröber (höchstens bis 78 %) und danach wieder in voller Auflösung. Bringt das keine flüssigeren Bilder, bleibt es bei der eingestellten Auflösung.',
    type: 'toggle',
    default: true,
    perf: { impact: 3, load: 'GPU', text: 'Kleinste Stufe: ≈ 40 % weniger Bildpunkte. Greift nur, solange weniger als etwa 50 Bilder pro Sekunde erreicht werden.' },
  },
  {
    id: 'antialias',
    label: 'Kantenglättung',
    hint: 'Glättet treppenartige Kanten. Wirkt erst nach „Spiel neu starten“ (Reiter Start).',
    type: 'toggle',
    default: true,
    perf: { impact: 2, load: 'GPU', text: 'Kostet je nach Gerät etwa 5–15 % Grafikleistung und etwas Grafikspeicher, bei hoher Auflösung mehr.' },
  },
  {
    id: 'shadows',
    label: 'Schatten',
    hint: 'Hoch: weiche Schatten bis 45 m um dich herum. Niedrig: härtere Kanten, kleinere Schattenkarte, 35 m. Aus: keine Schatten (das Bild wirkt flacher). Ultra: doppelt so feine Schattenkarte (schärfere Schatten von Laternen, Zäunen, Ästen) und Schatten bis 70 m.',
    type: 'choice',
    options: [
      { value: 'off', label: 'Aus' },
      { value: 'low', label: 'Niedrig' },
      { value: 'high', label: 'Hoch' },
      { value: 'ultra', label: 'Ultra' },
    ],
    default: 'high',
    perf: { impact: 4, load: 'GPU', text: 'Für Schatten wird die Umgebung ein zweites Mal aus Sicht der Sonne gezeichnet. „Aus“ spart in der Stadt ≈ 35–40 % der Grafikzeit (≈ 60 Draw-Calls und ⅓ der Dreiecke), im Umland ≈ 20 %. „Niedrig“ spart ≈ 10–25 %. „Ultra“ kostet in der Stadt ≈ 20 % mehr als „Hoch“ und braucht ≈ 64 MB Grafikspeicher (Hoch: 16 MB).' },
  },
  {
    id: 'detail',
    label: 'Detailgrad',
    hint: 'Ab welcher Entfernung Autos, Bäume und Gelände vereinfacht dargestellt werden. Hoch: Autos bis 45 m detailliert, Bäume bis 140 m, feines Gelände bis 170 m. Mittel: 80 %, Niedrig: 60 % dieser Entfernungen. Ultra: 150 % und bis zu 20 statt 12 detaillierte Autos je Modell.',
    type: 'choice',
    options: [
      { value: 'low', label: 'Niedrig' },
      { value: 'mid', label: 'Mittel' },
      { value: 'high', label: 'Hoch' },
      { value: 'ultra', label: 'Ultra' },
    ],
    default: 'high',
    perf: { impact: 2, load: 'GPU', text: '„Niedrig“: in der Stadt ≈ 18 %, im Umland ≈ 27 % weniger Dreiecke. Hilft vor allem schwächeren Grafikchips (≈ 5–15 % weniger Grafikzeit). „Ultra“: in der Stadt ≈ 45 % mehr Dreiecke und ≈ +20 % Grafikzeit, im Umland kaum mehr.' },
  },
  {
    id: 'effects',
    label: 'Effekte',
    hint: 'Niedrig: halb so viele Rauch-, Staub- und Funkenteilchen (etwas größer, damit es ähnlich aussieht), kein Lichtschein von Feuer und Explosionen und kein echter Lichtkegel der eigenen Scheinwerfer bei Nacht.',
    type: 'choice',
    options: [
      { value: 'low', label: 'Niedrig' },
      { value: 'high', label: 'Hoch' },
    ],
    default: 'high',
    perf: { impact: 1, load: 'GPU', text: 'Kostet nur, wenn gerade Rauch, Feuer oder Explosionen zu sehen sind (oder nachts mit Scheinwerfern): dann ≈ 5–10 % Grafikzeit, sonst praktisch nichts.' },
  },
  {
    id: 'groundCover',
    label: 'Gras & Pflanzen',
    hint: 'Grasbüschel, Wildblumen, Steine und Büsche auf Wiesen, im Wald, am Berg und in den Stadtparks – nur rund um die Kamera, am Rand weich ausgeblendet; Gras und Blumen wiegen sich im Wind. Nah: 55 m, Weit: 95 m.',
    type: 'choice',
    options: [
      { value: 'off', label: 'Aus' },
      { value: 'near', label: 'Nah' },
      { value: 'far', label: 'Weit' },
    ],
    default: 'off',
    perf: { impact: 3, load: 'GPU + CPU', text: 'Im Umland ≈ 65.000 (Nah) bzw. ≈ 140.000 (Weit) zusätzliche kleine Dreiecke – gemessen ≈ +35 % bzw. +50 % Grafikzeit; in der Stadt nur in den Parks, kostet dort kaum etwas. Dazu beim Fahren etwas Prozessorzeit für neue Flächen (in kleinen Portionen, höchstens ≈ 2,5 ms pro Bild).' },
  },
  {
    id: 'nachtlicht',
    label: 'Nachtlicht',
    hint: 'Laternen, Scheinwerfer, Ampeln und Schaufenster beleuchten nachts Straße, Häuser, Autos und Personen. Dazu Lichtschein, Lichtkegel bei Regen und Nebel und Spiegelstreifen auf nasser Straße. Aus: einfache helle Flecken wie früher.',
    type: 'choice',
    options: [
      { value: 'off', label: 'Aus' },
      { value: 'on', label: 'Schön' },
      { value: 'ultra', label: 'Ultra' },
    ],
    default: 'on',
    perf: { impact: 2, load: 'GPU', text: 'Kostet nur bei Dämmerung und Nacht etwas. Gemessen in der Stadt bei Nacht und Regen gegenüber „Aus“: „Schön“ ≈ +20 % Grafikzeit, „Ultra“ ≈ +35 % (feinere Schatten im Laternenlicht). Prozessor unter 0,1 ms je Bild.' },
  },
  {
    id: 'lichtBrems',
    label: 'Bremslicht-Glühen',
    hint: 'Rotes Glühen entlang der ganzen Rückleuchte beim Bremsen und roter Schein auf Straße und Wänden. Wirkt nur mit Nachtlicht „Ultra“.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'lichtWeit',
    label: 'Scheinwerfer heller und weiter',
    hint: 'Längerer, hellerer Lichtfleck auf der Straße und an den Häusern. Wirkt nur mit Nachtlicht „Ultra“.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'lichtGlanz',
    label: 'Blendglanz',
    hint: 'Lichtstern und waagerechter Glanzstreifen, wenn man nachts in Scheinwerfer schaut. Wirkt nur mit Nachtlicht „Ultra“.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'lichtStrahl',
    label: 'Lichtstrahlen bei klarem Wetter',
    hint: 'Dezente sichtbare Strahlen auch ohne Regen oder Nebel. Wirkt nur mit Nachtlicht „Ultra“.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'wasser',
    label: 'Wasser',
    hint: 'Meer, Hafen und Fluss. Einfach: ruhige Wellen und klare Farbe. Schön: Wellengang je nach Wetter, Brandung, Lichtmuster am Grund, Ringe und Kielwasser. Ultra: dazu das echte Spiegelbild der Umgebung und feinere Wellen.',
    type: 'choice',
    options: [
      { value: 'low', label: 'Einfach' },
      { value: 'on', label: 'Schön' },
      { value: 'ultra', label: 'Ultra' },
    ],
    default: 'on',
    perf: { impact: 2, load: 'GPU', text: 'Kostet nur, wenn Wasser im Bild ist (in der Stadt fast nichts). Gemessen am Strand und im Hafen: „Schön“ ≈ +15 bis 25 % Grafikzeit gegenüber „Einfach“, „Ultra“ ≈ +30 bis 50 %. Das Spiegelbild wird nur jedes zweite Bild erneuert.' },
  },
  {
    id: 'verdeckt',
    label: 'Verdecktes weglassen',
    hint: 'Was ganz hinter Häusern steckt, wird nicht gezeichnet. Am Bild ändert sich dadurch nichts. Zum Vergleichen ausschalten und auf den FPS-Zähler schauen.',
    type: 'choice',
    options: [
      { value: 'off', label: 'Aus' },
      { value: 'on', label: 'An' },
    ],
    default: 'on',
    perf: { impact: 2, load: 'GPU + CPU', text: 'Gemessen in Stadt und Hafen: „An“ zeichnet im Schnitt etwa 55 % weniger Dreiecke mit etwa 35–40 % weniger Aufrufen. Am Berg und im Umland kaum Unterschied.' },
  },
  {
    id: 'viewDistance',
    label: 'Sichtweite',
    hint: 'Wie weit man ins Umland sieht (dahinter Dunst).',
    type: 'range',
    min: 250,
    max: 2000,
    step: 50,
    default: 600,
    format: (v) => `${v} m`,
    perf: { impact: 3, load: 'GPU + CPU', text: '350 m statt 600 m: ≈ 15 % weniger Draw-Calls. 1000 m: ≈ 30–40 % mehr. 1500–2000 m: etwa doppelt so viele Draw-Calls wie bei 600 m (gemessen ≈ +10–25 % Grafikzeit; auf Handys kostet jeder Draw-Call zusätzlich Prozessorzeit). Beim Hochstellen wird einmalig mehr Gelände berechnet.' },
  },
  {
    id: 'trafficDensity',
    label: 'Verkehr',
    hint: 'Fahrende Autos. Ganz links: aus. Parkende Autos bleiben stehen.',
    type: 'range',
    min: 0,
    max: 100,
    step: 5,
    default: 50,
    format: (v) => (v === 0 ? 'Aus' : `${v} %`),
    perf: { impact: 2, load: 'CPU', text: 'Jedes fahrende Auto kostet Prozessorzeit (Fahrlogik, Ausweichen, Kollisionen) und wird gezeichnet. Auf einem Handy ≈ 0,05 ms pro Auto und Bild – 50 % ≈ 1 ms, also ≈ 5 % bei 60 FPS.' },
  },
  {
    id: 'npcDensity',
    label: 'Fußgänger',
    hint: 'Passanten auf den Gehwegen. Ganz links: aus.',
    type: 'range',
    min: 0,
    max: 100,
    step: 5,
    default: 50,
    format: (v) => (v === 0 ? 'Aus' : `${v} %`),
    perf: { impact: 2, load: 'CPU + GPU', text: 'Jeder Passant kostet etwas Prozessorzeit (Wege, Animation) und wird gezeichnet. Auf einem Handy ≈ 0,03–0,05 ms pro Person und Bild – 50 % ≈ 1 ms.' },
  },
  {
    id: 'driveControls',
    label: 'Fahrzeug-Steuerung',
    hint: 'Tasten: Gas-/Bremspedal und Lenkpfeile. Schieberegler: links hoch = Gas, runter = Bremse; rechts zur Seite schieben = lenken.',
    type: 'choice',
    options: [
      { value: 'buttons', label: 'Tasten' },
      { value: 'sliders', label: 'Schieberegler' },
    ],
    default: 'buttons',
  },
  {
    id: 'rideControls',
    label: 'Schneemobil & Pistenraupe',
    hint: 'Joystick + Tasten: links mit dem Joystick lenken, rechts Gas und Bremse/Rückwärts. Nur Joystick: zur Seite = lenken, nach vorne = Gas, nach hinten = Bremse/Rückwärts.',
    type: 'choice',
    options: [
      { value: 'buttons', label: 'Joystick + Tasten' },
      { value: 'joystick', label: 'Nur Joystick' },
    ],
    default: 'buttons',
  },
  {
    id: 'pedalLayout',
    label: 'Gas und Bremse',
    hint: 'Nur bei Tasten-Steuerung: Reihenfolge der Pedale unten links. „Gas rechts“ = Bremse links, Gas rechts daneben – wie im echten Auto.',
    type: 'choice',
    options: [
      { value: 'gasLeft', label: 'Gas links' },
      { value: 'gasRight', label: 'Gas rechts' },
    ],
    default: 'gasLeft',
  },
  {
    id: 'swipeButtons',
    label: 'Tasten wechseln durch Wischen',
    hint: 'Nur bei Tasten-Steuerung: Finger von Gas zur Bremse (oder von links nach rechts) ziehen, ohne loszulassen – die Taste unter dem Finger gilt.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'steerLimit',
    label: 'Lenkbegrenzung bei Tempo',
    hint: 'Wie stark der Lenkeinschlag bei hoher Geschwindigkeit begrenzt wird. Weniger = schärfer lenken bei Tempo, 100 % = sehr stabil.',
    type: 'range',
    min: 30,
    max: 100,
    step: 5,
    default: 80,
    format: (v) => `${v} %`,
  },
  {
    id: 'skiSens',
    label: 'Ski: Empfindlichkeit',
    hint: 'Wie stark die LINKS/RECHTS-Tasten beim Skifahren lenken und wie weit man den Finger nach außen ziehen muss. Mehr = schärfer schon beim Halten (rutscht bei Tempo eher), weniger = ruhiger.',
    type: 'range',
    min: 50,
    max: 150,
    step: 10,
    default: 100,
    format: (v) => `${v} %`,
  },
  {
    id: 'aimAssist',
    label: 'Zielhilfe (Waffen)',
    hint: 'Automatisch: Beim Zielen rastet das Fadenkreuz auf die nächste Person ein und folgt ihr. Wischen verschiebt es fein (z. B. auf den Kopf), weiter wischen löst es. Aus der Hüfte (Feuern ohne Zielen) trifft man die nächste Person vor sich. Manuell: freies Fadenkreuz ohne Hilfe – jeder Schuss geht genau dorthin, wo es hinzeigt. Tipp: Den Finger auf der Feuertaste verschieben = fein zielen, ohne loszulassen.',
    type: 'choice',
    options: [
      { value: 'auto', label: 'Automatisch' },
      { value: 'manual', label: 'Manuell' },
    ],
    default: 'auto',
  },
  {
    id: 'uiScale',
    label: 'Größe der Steuerung',
    hint: 'Joystick und Buttons größer oder kleiner machen.',
    type: 'range',
    min: 60,
    max: 160,
    step: 5,
    default: 100,
    format: (v) => `${v} %`,
  },
  {
    id: 'minimap',
    label: 'Minimap',
    hint: 'Karte oben links: dreht sich mit der Kamera und zoomt beim schnellen Fahren heraus.',
    type: 'choice',
    options: [
      { value: 'round', label: 'Rund' },
      { value: 'square', label: 'Quadratisch' },
      { value: 'off', label: 'Aus' },
    ],
    default: 'round',
  },
  {
    id: 'minimapSize',
    label: 'Größe der Minimap',
    hint: 'Größer = mehr Details und etwas mehr Umgebung.',
    type: 'range',
    min: 60,
    max: 160,
    step: 5,
    default: 100,
    format: (v) => `${v} %`,
  },
];

const STORAGE_KEY = 'opencity.settings.v1';

export class Settings {
  constructor() {
    this.values = Object.fromEntries(SETTINGS.map((s) => [s.id, s.default]));
    this.listeners = {};
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      for (const s of SETTINGS) {
        if (typeof saved[s.id] === typeof s.default) this.values[s.id] = saved[s.id];
      }
      // neu in 0.80: passend zur gewählten Voreinstellung beginnen (erkennbar am Detailgrad)
      if (saved.nachtlicht === undefined) this.values.nachtlicht = { low: 'off', ultra: 'ultra' }[saved.detail] || 'on';
      if (saved.wasser === undefined) this.values.wasser = { low: 'low', ultra: 'ultra' }[saved.detail] || 'on';
      // „Zufällig“ gibt es nicht mehr: an seine Stelle ist der Spawnpunkt getreten
      if (this.values.respawn === 'random') this.values.respawn = 'spawn';
    } catch {
      // privater Modus o. Ä. – Standardwerte verwenden
    }
  }

  get(id) {
    return this.values[id];
  }

  set(id, value) {
    this.values[id] = value;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values));
    } catch {
      // Speichern nicht möglich – Wert gilt trotzdem für diese Sitzung
    }
    (this.listeners[id] || []).forEach((fn) => fn(value));
    (this.listeners['*'] || []).forEach((fn) => fn(id, value));
  }

  /** Nur vorübergehend umschalten (Messfahrt): wirkt sofort, wird weder gespeichert noch im Menü vermerkt. */
  probe(id, value) {
    this.values[id] = value;
    (this.listeners[id] || []).forEach((fn) => fn(value));
  }

  /** fn(id, value) bei jeder Änderung irgendeiner Einstellung. */
  onAny(fn) {
    (this.listeners['*'] ||= []).push(fn);
  }

  /** Ruft fn sofort mit dem aktuellen Wert und bei jeder Änderung auf. */
  watch(id, fn) {
    (this.listeners[id] ||= []).push(fn);
    fn(this.values[id]);
  }
}
