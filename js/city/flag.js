// Baustelle: die neue Stadt ist nur mit „?stadt=neu“ in der Adresse zu sehen, bis sie fertig ist.
export const NEU = typeof location === 'undefined' || new URLSearchParams(location.search).get('stadt') === 'neu';
