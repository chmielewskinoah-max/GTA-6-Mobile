// PWA: Service Worker anmelden (Android/Chrome: installierbar, danach auch offline startbar)
// und eine eigene „App installieren“-Schaltfläche anbieten (Startbildschirm + Pausemenü).
// Auf iPhone/iPad gibt es dieses Angebot nicht – dort: Teilen → „Zum Home-Bildschirm“.
// Normales Script (kein Modul), damit es schon läuft, bevor das Spiel fertig geladen ist.
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' })
        .then(function () { return navigator.serviceWorker.ready; })
        .then(function (reg) {
          // Beim ersten Besuch lief alles am Service Worker vorbei: geladene Dateien nachträglich sichern
          var urls = performance.getEntriesByType('resource').map(function (r) { return r.name; });
          urls.push(location.href);
          if (reg.active) reg.active.postMessage({ type: 'warm', urls: urls });
        })
        .catch(function () { /* z. B. privater Modus – Spiel läuft trotzdem */ });
    });
  }

  var deferred = null;
  var buttons = document.querySelectorAll('.js-install');
  function show(on) {
    for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle('hidden', !on);
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    // eigene Schaltfläche statt Chromes Leiste, die sonst über der Steuerung auftaucht
    e.preventDefault();
    deferred = e;
    show(true);
  });
  window.addEventListener('appinstalled', function () {
    deferred = null;
    show(false);
  });

  for (var i = 0; i < buttons.length; i++) {
    // auf dem Ladebildschirm: Tippen soll nicht gleichzeitig das Spiel starten
    buttons[i].addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    buttons[i].addEventListener('click', function (e) {
      e.stopPropagation();
      if (!deferred) return;
      var prompt = deferred;
      deferred = null;
      show(false);
      prompt.prompt();
    });
  }
})();
