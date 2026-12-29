// Hintergrundprozess: rechnet Wellen und Lichtmuster (wellen.js), während das Spiel weiterlädt
import { rechneWellen, rechneLicht } from './wellen.js';

onmessage = () => {
  const wellen = rechneWellen(); postMessage({ wellen }, [wellen.buffer]);
  const licht = rechneLicht(); postMessage({ licht }, [licht.buffer]);
};
