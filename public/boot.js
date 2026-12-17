(function () {
  try {
    var preset = localStorage.getItem("bozkiredu-kasa-theme-preset") || "bw-dark";
    var themes = {
      "bw-dark": { mode: "dark", bg: "#000000" },
      "bw-light": { mode: "light", bg: "#ffffff" },
      paper: { mode: "light", bg: "#f7f4ec" },
      terminal: { mode: "dark", bg: "#070c09" },
    };
    var chosen = themes[preset] ? preset : "bw-dark";
    var meta = themes[chosen];
    var root = document.documentElement;
    root.dataset.theme = meta.mode;
    root.dataset.preset = chosen;
    root.style.backgroundColor = meta.bg;

    var scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute("content", meta.mode);

    var tc = document.createElement("meta");
    tc.name = "theme-color";
    tc.id = "theme-color-override";
    tc.content = meta.bg;
    document.head.appendChild(tc);

    var savedLang = localStorage.getItem("bozkiredu-kasa-locale");
    if (savedLang === "en" || savedLang === "tr") {
      root.lang = savedLang;
    }

    var rawPrefs = localStorage.getItem("bozkiredu-kasa-prefs-v1");
    if (rawPrefs) {
      var prefs = JSON.parse(rawPrefs);
      if (prefs && prefs.animationsEnabled === false) {
        root.dataset.animations = "off";
      }
      if (prefs && prefs.effectsEnabled === false) {
        root.dataset.effects = "off";
      }
    }
  } catch (e) {}
})();
