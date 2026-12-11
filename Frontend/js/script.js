// =====================================================
// THREAT DETECTION - script.js
// =====================================================

// ===== 1. Éléments de la page (on les récupère une seule fois) =====
const urlList = document.getElementById("url-list");             // lignes URL
const msgList = document.getElementById("msg-list");             // lignes message
const csvList = document.getElementById("csv-list");             // lignes CSV
const btnAddUrl = document.getElementById("add-url");            // bouton + (URL)
const btnAddMsg = document.getElementById("add-msg");            // bouton + (message)
const btnAddCsv = document.getElementById("add-csv");            // bouton + (CSV)
const btnStart = document.getElementById("btn-start");           // bouton Start Analysis
const btnShowResults = document.getElementById("btn-show-results"); // bouton Voir les résultats
const btnBack = document.getElementById("btn-back");             // bouton Retour
const errorBox = document.getElementById("error-box");           // zone des erreurs
const csvFileInput = document.getElementById("csv-file-input");  // input fichier (mode mock)
const viewInput = document.getElementById("view-input");         // page 1 : entrées
const viewResults = document.getElementById("view-results");     // page 2 : résultats
const resultsGrid = document.getElementById("results-grid");     // grille des cartes

// ===== 2. Variables d'état =====
// Si "javaApp" n'existe pas => on est dans le navigateur (mode mock)
function isMock() {
  return typeof javaApp === "undefined";
}

let csvFiles = [];       // fichiers CSV chargés [{name, valid, invalid, items}]
let entries = {};        // une entrée par élément analysé : id -> {item, state, progress, result, refs}
let totalCount = 0;      // nombre total d'éléments à analyser
let finishedCount = 0;   // éléments terminés (résultat reçu ou annulés)

// ===== 3. Textes affichés =====
// Texte affiché pour chaque niveau de risque
const LEVEL_LABELS = {
  LOW: "Low Risk",
  MEDIUM: "Medium Risk",
  HIGH: "High Risk",
  NOT_VERIFIED: "Not Verified"
};

// Dimensions du cercle (gauge)
const SVG_NS = "http://www.w3.org/2000/svg";
const R = 85;                      // rayon du cercle
const C = 2 * Math.PI * R;         // longueur totale du cercle

// ===== 4. Fonctions utilitaires =====

// Crée un élément HTML avec une classe
function el(tag, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}

// Affiche un message d'erreur rouge
function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

// Cache le message d'erreur
function hideError() {
  errorBox.textContent = "";
  errorBox.classList.add("hidden");
}

// Affiche une des deux pages : "input" ou "results"
function showView(name) {
  viewInput.classList.toggle("hidden", name !== "input");
  viewResults.classList.toggle("hidden", name !== "results");
  window.scrollTo(0, 0);
}

// Crée un bouton "Cancel"
function makeCancelButton(onClick) {
  const btn = document.createElement("button");
  btn.className = "btn-cancel";
  btn.textContent = "Cancel";
  btn.addEventListener("click", onClick);
  return btn;
}

// ===== 5. LIGNES URL et MESSAGE =====

// Ajoute une ligne dans la liste (kind = "url" ou "msg")
function addEntry(listEl, kind, focus) {
  const row = document.createElement("div");
  row.className = "entry-row";

  let field;
  if (kind === "url") {
    field = document.createElement("input");
    field.type = "text";
    field.placeholder = "https://exemple.com";
  } else {
    field = document.createElement("textarea");
    field.rows = 3;
    field.placeholder = "Collez le message ici...";
  }
  field.className = "entry-field";

  const cancel = makeCancelButton(function () {
    // S'il ne reste qu'une ligne : on la vide. Sinon : on la supprime.
    if (listEl.children.length === 1) {
      field.value = "";
    } else {
      row.remove();
    }
  });

  row.appendChild(field);
  row.appendChild(cancel);
  listEl.appendChild(row);

  if (focus) field.focus();
}

// Récupère toutes les valeurs non vides d'une liste
function collectValues(listEl) {
  return Array.from(listEl.querySelectorAll(".entry-field"))
    .map(function (f) { return f.value.trim(); })
    .filter(function (v) { return v !== ""; });
}

// Une ligne vide au départ dans chaque carte
addEntry(urlList, "url", false);
addEntry(msgList, "msg", false);

btnAddUrl.addEventListener("click", function () { addEntry(urlList, "url", true); });
btnAddMsg.addEventListener("click", function () { addEntry(msgList, "msg", true); });

// ===== 6. LIGNES CSV =====

// Redessine la liste des fichiers CSV
function renderCsvList() {
  csvList.innerHTML = "";

  if (csvFiles.length === 0) {
    const hint = document.createElement("p");
    hint.className = "empty-hint";
    hint.textContent = "Aucun fichier chargé. Cliquez sur + pour en ajouter un.";
    csvList.appendChild(hint);
    return;
  }

  csvFiles.forEach(function (file, index) {
    const row = document.createElement("div");
    row.className = "csv-row";

    const name = document.createElement("span");
    name.className = "csv-name";
    name.textContent = file.name;

    const info = document.createElement("span");
    info.className = "csv-info";
    info.textContent = file.valid + " valides, " + file.invalid + " ignorées";

    const cancel = makeCancelButton(function () {
      csvFiles.splice(index, 1);
      // On prévient Java si la méthode existe (sinon on ignore)
      if (!isMock()) {
        try { javaApp.removeCsv(file.name); } catch (e) { }
      }
      hideError();
      renderCsvList();
    });

    row.appendChild(name);
    row.appendChild(info);
    row.appendChild(cancel);
    csvList.appendChild(row);
  });
}

// Ajoute un fichier CSV à la liste
function addCsvRow(name, valid, invalid, items) {
  csvFiles.push({ name: name, valid: valid, invalid: invalid, items: items || [] });
  renderCsvList();
  if (valid === 0) {
    showError("Le fichier \"" + name + "\" ne contient aucune ligne valide.");
  }
}

renderCsvList();

// Y a-t-il au moins un CSV avec des lignes valides ?
function hasCsv() {
  return csvFiles.some(function (f) { return f.valid > 0; });
}

// Clic sur le bouton + du CSV
btnAddCsv.addEventListener("click", function () {
  hideError();
  if (isMock()) {
    csvFileInput.click();   // navigateur : boîte de dialogue HTML
  } else {
    javaApp.chooseCsv();    // Java : FileChooser JavaFX
  }
});

// ===== 7. PAGE RÉSULTATS : une carte par élément =====

// Texte du haut de la carte : "URL", "Message", "CSV · URL", "CSV · Message"
function typeLabel(item) {
  const t = item.type === "URL" ? "URL" : "Message";
  return item.source === "CSV" ? "CSV · " + t : t;
}

// Construit une carte (vide, en attente)
function buildCard(item) {
  const entry = { item: item, state: "PENDING", progress: null, result: null, refs: {} };
  const r = entry.refs;

  r.card = el("div", "card result-card pending");

  // --- Ligne du haut : type + Cancel ---
  const top = el("div", "rc-top");
  const type = el("span", "rc-type");
  type.textContent = typeLabel(item);
  r.cancel = el("button", "btn-cancel");
  r.cancel.textContent = "Cancel";
  r.cancel.addEventListener("click", function () { markCancelled(item.id, true); });
  top.appendChild(type);
  top.appendChild(r.cancel);

  // --- Le texte analysé ---
  const input = el("div", "rc-input");
  input.textContent = item.input;
  input.title = item.input;

  // --- Le cercle ---
  r.gauge = el("div", "gauge pending");
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 200 200");

  const track = document.createElementNS(SVG_NS, "circle");
  track.setAttribute("class", "track");
  track.setAttribute("cx", "100");
  track.setAttribute("cy", "100");
  track.setAttribute("r", R);

  r.arc = document.createElementNS(SVG_NS, "circle");
  r.arc.setAttribute("class", "arc");
  r.arc.setAttribute("cx", "100");
  r.arc.setAttribute("cy", "100");
  r.arc.setAttribute("r", R);

  svg.appendChild(track);
  svg.appendChild(r.arc);

  const center = el("div", "gauge-center");
  r.score = el("span", "gauge-score");
  r.level = el("span", "gauge-level");
  center.appendChild(r.score);
  center.appendChild(r.level);

  r.gauge.appendChild(svg);
  r.gauge.appendChild(center);

  // --- Les raisons ---
  r.reasons = el("ul", "rc-reasons");

  // --- La progression ---
  const block = el("div", "rc-progress-block");
  r.bar = el("div", "rc-progress");
  r.fill = el("div", "rc-progress-fill");
  r.bar.appendChild(r.fill);
  r.ptext = el("div", "rc-progress-text");
  block.appendChild(r.bar);
  block.appendChild(r.ptext);

  // --- Assemblage ---
  r.card.appendChild(top);
  r.card.appendChild(input);
  r.card.appendChild(r.gauge);
  r.card.appendChild(r.reasons);
  r.card.appendChild(block);

  return entry;
}

// Change l'arc du cercle (animate = true : il se remplit en douceur)
function setArc(arc, dash, offset, animate) {
  if (!animate) arc.style.transition = "none";
  arc.setAttribute("stroke-dasharray", dash);
  arc.setAttribute("stroke-dashoffset", offset);
  if (!animate) {
    arc.getBoundingClientRect();   // force le navigateur à appliquer tout de suite
    arc.style.transition = "";
  }
}

// Change la couleur et les textes du cercle
function setGauge(r, cls, scoreText, levelText) {
  r.gauge.className = "gauge " + cls;
  r.score.textContent = scoreText;
  r.level.textContent = levelText;
}

// Change la barre de progression
function setBar(r, percent, indeterminate, label) {
  r.bar.classList.toggle("indeterminate", indeterminate);
  r.fill.style.width = indeterminate ? "" : percent + "%";
  r.ptext.textContent = "Progression : " + label;
}

// Ajoute une raison dans la liste
function addReason(r, text) {
  const li = document.createElement("li");
  li.textContent = text;      // textContent = protection XSS
  r.reasons.appendChild(li);
}

// Met la carte à jour selon son état
function applyState(entry) {
  const r = entry.refs;
  const s = entry.state;

  r.card.className = "card result-card " + s.toLowerCase();
  r.reasons.innerHTML = "";
  r.cancel.disabled = !(s === "PENDING" || s === "ANALYZING");

  if (s === "PENDING") {
    setGauge(r, "pending", "–", "En attente");
    setArc(r.arc, C, C, false);
    setBar(r, 0, false, "en attente");

  } else if (s === "ANALYZING") {
    setGauge(r, "analyzing", "…", "Analyse…");
    setArc(r.arc, (C * 0.25) + " " + C, 0, false);   // petit arc qui tourne
    if (entry.progress === null) {
      setBar(r, 0, true, "en cours…");
    } else {
      setBar(r, entry.progress, false, entry.progress + "%");
    }

  } else if (s === "DONE") {
    const res = entry.result;
    const level = res.level;

    if (level === "NOT_VERIFIED") {
      // Non vérifié : jamais un score rassurant
      setGauge(r, "not_verified", "?", LEVEL_LABELS.NOT_VERIFIED);
      setArc(r.arc, C, C, false);
    } else {
      const pct = Math.max(0, Math.min(100, res.score)) / 100;
      setGauge(r, level.toLowerCase(), res.score, LEVEL_LABELS[level] || level);
      setArc(r.arc, C, C, false);                    // départ : arc vide
      setTimeout(function () {
        if (entry.state === "DONE") setArc(r.arc, C, C * (1 - pct), true);   // il se remplit
      }, 50);
    }

    // "Uses HTTP; Uses IP address; " → une ligne par raison
    (res.details || "")
      .split(";")
      .map(function (x) { return x.trim(); })
      .filter(function (x) { return x !== ""; })
      .forEach(function (text) { addReason(r, text); });

    setBar(r, 100, false, "terminé");

  } else if (s === "CANCELLED") {
    setGauge(r, "not_verified", "—", "Annulé");
    setArc(r.arc, C, C, false);
    addReason(r, "Analyse annulée : élément non vérifié");
    setBar(r, entry.progress || 0, false, "annulé");
  }
}

// Un élément est terminé (résultat reçu ou annulé)
function itemFinished() {
  finishedCount++;
  if (finishedCount >= totalCount) {
    btnStart.disabled = false;   // tout est fini : on peut relancer
  }
}

// Annule un élément (notifyJava = true si c'est l'utilisateur qui a cliqué)
function markCancelled(id, notifyJava) {
  const e = entries[id];
  if (!e || (e.state !== "PENDING" && e.state !== "ANALYZING")) return;

  e.state = "CANCELLED";
  applyState(e);

  if (notifyJava) {
    if (isMock()) {
      cancelMock(id);
    } else {
      try { javaApp.cancelItem(id); } catch (err) { }
    }
  }
  itemFinished();
}

// Bouton Retour : on revient à la page des entrées
btnBack.addEventListener("click", function () { showView("input"); });

// Bouton "Voir les résultats" : on retourne à la page des résultats
btnShowResults.addEventListener("click", function () { showView("results"); });

// ===== 8. Fonctions appelées par JAVA (le Bridge) =====
// Java appelle ces fonctions via window.nomDeLaFonction(...)

// Liste des éléments à analyser : [{id, type, input, source?}, ...]
// Appelée au début de l'analyse : on construit les cartes et on ouvre la page résultats
window.onItemsQueued = function (json) {
  const items = JSON.parse(json);

  entries = {};
  totalCount = items.length;
  finishedCount = 0;
  resultsGrid.innerHTML = "";

  items.forEach(function (item) {
    const entry = buildCard(item);
    entries[item.id] = entry;
    applyState(entry);
    resultsGrid.appendChild(entry.refs.card);
  });

  btnStart.disabled = true;                  // on bloque le bouton pendant l'analyse
  btnShowResults.classList.remove("hidden");
  showView("results");
};

// Un élément change de statut : "PENDING", "ANALYZING" ou "CANCELLED"
window.onItemStatus = function (id, status) {
  const e = entries[id];
  if (!e || e.state === "DONE" || e.state === "CANCELLED") return;

  if (status === "CANCELLED") {
    markCancelled(id, false);       // annulé côté Java
  } else if (status === "ANALYZING" || status === "PENDING") {
    e.state = status;
    applyState(e);
  }
};

// (Optionnel) Progression d'un élément : pourcentage de 0 à 100
window.onItemProgress = function (id, percent) {
  const e = entries[id];
  if (!e || e.state === "DONE" || e.state === "CANCELLED") return;

  e.progress = Math.max(0, Math.min(100, Math.round(percent)));
  if (e.state === "PENDING") e.state = "ANALYZING";
  applyState(e);
};

// Résultat final d'un élément : {id, score, level, details}
window.onResult = function (json) {
  const res = JSON.parse(json);
  const e = entries[res.id];

  // Si l'utilisateur a annulé cet élément, on ignore le résultat
  if (!e || e.state === "DONE" || e.state === "CANCELLED") return;

  e.result = res;
  e.state = "DONE";
  applyState(e);
  itemFinished();
};

// Information sur le fichier CSV choisi (appelée par Java)
window.onFileSelected = function (name, validCount, invalidCount) {
  addCsvRow(name, validCount, invalidCount, []);
};

// Message d'erreur envoyé par Java
window.onError = function (message) {
  showError(message);
  btnStart.disabled = false;
  showView("input");
};

// ===== 9. Clic sur "Start Analysis" =====
btnStart.addEventListener("click", function () {
  hideError();

  const urls = collectValues(urlList);
  const messages = collectValues(msgList);

  // Rien à analyser : on affiche une erreur
  if (urls.length === 0 && messages.length === 0 && !hasCsv()) {
    showError("Entrée vide : saisissez une URL, un message ou chargez un fichier CSV.");
    return;
  }

  if (isMock()) {
    mockAnalysis(urls, messages);   // navigateur : analyse simulée
  } else {
    // Java : on envoie les listes en JSON
    javaApp.startAnalysis(JSON.stringify(urls), JSON.stringify(messages));
  }
});

// ===== 10. MODE MOCK (test dans le navigateur uniquement) =====

let mockTimers = {};   // minuteurs de chaque élément (pour pouvoir les annuler)

// Lecture du fichier CSV choisi (mode navigateur)
csvFileInput.addEventListener("change", function () {
  const file = csvFileInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function () {
    const lines = reader.result.split(/\r?\n/);
    const items = [];
    let invalid = 0;   // nombre de lignes ignorées

    for (let i = 1; i < lines.length; i++) {   // i = 1 : on saute l'en-tête
      const line = lines[i].trim();
      if (line === "") continue;

      // Format attendu : TYPE,contenu
      const commaIndex = line.indexOf(",");
      if (commaIndex === -1) { invalid++; continue; }

      const type = line.substring(0, commaIndex).trim().toUpperCase();
      const content = line.substring(commaIndex + 1).trim().replace(/^"|"$/g, "");

      // Ligne invalide : type inconnu ou contenu vide
      if ((type !== "URL" && type !== "MESSAGE") || content === "") {
        invalid++;
        continue;
      }
      items.push({ type: type, input: content });
    }
    addCsvRow(file.name, items.length, invalid, items);
    csvFileInput.value = "";   // permet de rechoisir le même fichier
  };
  reader.onerror = function () {
    showError("Impossible de lire le fichier.");
  };
  reader.readAsText(file);
});

// Fabrique un faux résultat (mode mock)
function fakeResult(item) {
  // Simule un échec de vérification
  if (item.input.toLowerCase().includes("timeout")) {
    return { id: item.id, score: 0, level: "NOT_VERIFIED", details: "Timeout réseau" };
  }
  // Score aléatoire, puis niveau selon le score
  const score = Math.floor(Math.random() * 100);
  let level = "LOW";
  let details = "Aucun signal suspect";
  if (score >= 60) {
    level = "HIGH";
    details = "Langage d'urgence; Demande d'identifiants";
  } else if (score >= 30) {
    level = "MEDIUM";
    details = "Lien raccourci";
  }
  return { id: item.id, score: score, level: level, details: details };
}

// Simule l'analyse d'un élément : statut, progression, puis résultat
function runMockItem(it) {
  const duration = 1500 + Math.random() * 3500;
  const timers = {};
  mockTimers[it.id] = timers;

  timers.start = setTimeout(function () {
    window.onItemStatus(it.id, "ANALYZING");
    const began = Date.now();

    timers.tick = setInterval(function () {
      const p = Math.min(95, Math.round((Date.now() - began) / duration * 100));
      window.onItemProgress(it.id, p);
    }, 200);

    timers.end = setTimeout(function () {
      clearInterval(timers.tick);
      window.onItemProgress(it.id, 100);
      window.onResult(JSON.stringify(fakeResult(it)));
    }, duration);
  }, 200 + Math.random() * 600);
}

// Annule les minuteurs d'un élément (mode mock)
function cancelMock(id) {
  const t = mockTimers[id];
  if (!t) return;
  clearTimeout(t.start);
  clearInterval(t.tick);
  clearTimeout(t.end);
}

// Simule toute l'analyse dans le navigateur
function mockAnalysis(urls, messages) {
  // On rassemble tous les éléments : URLs, messages, puis lignes des CSV
  const items = [];
  urls.forEach(function (u) { items.push({ type: "URL", input: u }); });
  messages.forEach(function (m) { items.push({ type: "MESSAGE", input: m }); });
  csvFiles.forEach(function (f) {
    f.items.forEach(function (it) {
      items.push({ type: it.type, input: it.input, source: "CSV" });
    });
  });

  // On donne un numéro (id) à chaque élément
  items.forEach(function (it, index) { it.id = index + 1; });

  mockTimers = {};
  window.onItemsQueued(JSON.stringify(items));
  items.forEach(function (it) { runMockItem(it); });
}

// Au départ : le bouton "Voir les résultats" est caché, la page 1 est affichée
showView("input");