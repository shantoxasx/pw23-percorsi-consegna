(function () {
  "use strict";
  var D = window.PW23_DATA, inst = D.istanza, dep = D.deposito, clienti = D.clienti, nodi = inst.nodi;
  var SC = { A: D.scenario_A, B: D.scenario_B };
  var INK = "#1d2b33", GRIGIO = "#5a6b75", RIGA = "#c5d2d9";
  var COL = { A: "#0b4f9e", B: "#96184a" };
  var GIRI = { A: ["#0b4f9e"], B: ["#96184a", "#c95a12"] };
  var NOME = { A: "un camion", B: "due furgoni" };
  var NS = "http://www.w3.org/2000/svg";
  var base = {
    gasolio: inst.prezzi.gasolio_l, autista: inst.prezzi.autista_ora,
    nolA: inst.veicoli.A.noleggio_giorno, nolB: inst.veicoli.B.noleggio_giorno,
    vel: inst.operativo.velocita_media_kmh,
    fresco: 0                       // valore di un'ora in meno sull'ultima consegna (ipotesi)
  };
  var P = Object.assign({}, base);

  // ---------- utilita' ----------
  function $(id) { return document.getElementById(id); }
  function num(x, d) { return x.toLocaleString("it-IT", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function eur(x) { return num(x, 2) + " €"; }
  function km(x) { return num(x, 1) + " km"; }
  function oreMin(h) { var m = Math.round(h * 60); return Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " min"; }
  function el(nome, attr, testo) {
    var e = document.createElementNS(NS, nome);
    for (var k in attr) e.setAttribute(k, attr[k]);
    if (testo != null) e.textContent = testo;
    return e;
  }
  function tela(id, w, h, titolo) {
    var s = el("svg", { viewBox: "0 0 " + w + " " + h, role: "img", "aria-label": titolo });
    var host = typeof id === "string" ? $(id) : id;
    host.innerHTML = ""; host.appendChild(s);
    return s;
  }
  function scrivi(s, x, y, t, o) {
    o = o || {};
    var a = { x: x, y: y, "font-size": o.size || 14, "font-weight": o.peso || 450, fill: o.col || INK, "text-anchor": o.anchor || "start" };
    if (o.alone) { a.stroke = o.alone; a["stroke-width"] = 4; a["paint-order"] = "stroke"; a["stroke-linejoin"] = "round"; }
    s.appendChild(el("text", a, t));
  }

  // ---------- modello dei costi (stesse formule di src/model.py) ----------
  function kmUltimo(g) { return g.km - D.distanze[g.clienti[g.clienti.length - 1]][dep]; }   // km fino all'ultimo cliente
  function costi(sc, p) {
    var v = inst.veicoli[sc], giri = SC[sc].giri_dettaglio, k = SC[sc].km_totali, ore = 0, ultima = 0, serv = inst.operativo.tempo_servizio_min / 60;
    giri.forEach(function (g) {
      ultima = Math.max(ultima, kmUltimo(g) / p.vel + g.clienti.length * serv);
      ore += g.km / p.vel + g.clienti.length * serv;
    });
    var c = {
      noleggio: giri.length * (sc === "A" ? p.nolA : p.nolB),
      carburante: k * v.consumo_l_100km / 100 * p.gasolio,
      manutenzione: k * v.manutenzione_km,
      autisti: ore * p.autista,
      frigo: ore * v.gruppo_frigo_ora,
      attesa: ultima * p.fresco
    };
    c.totale = c.noleggio + c.carburante + c.manutenzione + c.autisti + c.frigo + c.attesa;
    c.ultima = ultima; c.km = k; c.ore = ore;
    return c;
  }
  function con(p, chiave, v) { var q = Object.assign({}, p); q[chiave] = v; return q; }
  function diff(p) { return costi("B", p).totale - costi("A", p).totale; }   // > 0: conviene A
  // il costo e' lineare in ogni prezzo: bastano due punti per trovare il pareggio
  function pareggio(p, chiave) {
    var d0 = diff(con(p, chiave, 0)), d1 = diff(con(p, chiave, 1));
    return Math.abs(d1 - d0) < 1e-12 ? null : -d0 / (d1 - d0);
  }

  // ---------- mappa ----------
  var W = 700, H = 500, PAD = { l: 62, r: 70, t: 64, b: 56 };
  // linea di costa, punti approssimati (lat, lon) da nord-ovest a sud-est
  var COSTA = [[41.215, 16.585], [41.199, 16.635], [41.1905, 16.672], [41.178, 16.712], [41.167, 16.75], [41.153, 16.775], [41.14, 16.81],
               [41.139, 16.845], [41.1365, 16.868], [41.125, 16.884], [41.115, 16.915], [41.1, 16.95], [41.088, 16.995], [41.072, 17.045]];
  var kx = Math.cos(41.1 * Math.PI / 180);
  var lat = nodi.map(function (n) { return n.lat; }), lon = nodi.map(function (n) { return n.lon; });
  var latMax = Math.max.apply(null, lat), lonMin = Math.min.apply(null, lon);
  var sc0 = Math.min((W - PAD.l - PAD.r) / ((Math.max.apply(null, lon) - lonMin) * kx), (H - PAD.t - PAD.b) / (latMax - Math.min.apply(null, lat)));
  function punto(la, lo) { return { x: PAD.l + (lo - lonMin) * kx * sc0, y: PAD.t + (latMax - la) * sc0 }; }
  var pos = {};
  nodi.forEach(function (n) { pos[n.id] = punto(n.lat, n.lon); });
  var NOMI = { Bari: [16, -14, "start"], Giovinazzo: [0, -20, "middle"], Bitonto: [-6, 32, "middle"], Modugno: [0, 34, "middle"], Triggiano: [-14, 28, "middle"], Noicattaro: [0, 32, "middle"] };

  function mappa(id, sc, anima) {
    var s = tela(id, W, H, sc ? "Percorso con " + NOME[sc] : "Grafo completo dei sei comuni");
    var costa = COSTA.map(function (c) { var p = punto(c[0], c[1]); return p.x.toFixed(1) + "," + p.y.toFixed(1); });
    s.appendChild(el("rect", { width: W, height: H, fill: "#f4f7f8" }));
    s.appendChild(el("path", { d: "M" + costa.join("L") + "L" + W + "," + H + "L" + W + ",0L0,0Z", fill: "#cfe1ea" }));
    scrivi(s, W - 150, 74, "Mare Adriatico", { size: 17, col: "#5f8699", peso: 400 });
    if (!sc) grafo(s); else percorsi(s, sc, anima);
    [dep].concat(clienti).forEach(function (n) {
      var p = pos[n], o = NOMI[n] || [0, 30, "middle"];
      if (n === dep) s.appendChild(el("rect", { x: p.x - 10, y: p.y - 10, width: 20, height: 20, fill: INK }));
      else s.appendChild(el("circle", { cx: p.x, cy: p.y, r: 9, fill: "#fff", stroke: INK, "stroke-width": 4 }));
      scrivi(s, p.x + o[0], p.y + o[1], n, { size: 18, peso: n === dep ? 800 : 650, anchor: o[2], alone: n === dep ? "#cfe1ea" : "#f4f7f8" });
    });
  }
  function grafo(s) {
    var tutti = [dep].concat(clienti);
    tutti.forEach(function (a, i) {
      tutti.slice(i + 1).forEach(function (b) {
        s.appendChild(el("line", { x1: pos[a].x, y1: pos[a].y, x2: pos[b].x, y2: pos[b].y, stroke: a === dep ? INK : "#9fb0b9", "stroke-width": a === dep ? 2.5 : 1.2 }));
      });
    });
    clienti.forEach(function (c) { etichetta(s, pos[dep], pos[c], D.distanze[dep][c], INK, 0, c === "Noicattaro" ? .7 : .52); });
  }
  function etichetta(s, a, b, d, col, scarto, t) {
    var len = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = a.x + (b.x - a.x) * t - (b.y - a.y) / len * scarto, y = a.y + (b.y - a.y) * t + (b.x - a.x) / len * scarto;
    var testo = num(d, 1), w = testo.length * 8.5 + 10;
    s.appendChild(el("rect", { x: x - w / 2, y: y - 11, width: w, height: 22, fill: col }));
    scrivi(s, x, y + 6, testo, { size: 15, peso: 750, col: "#fff", anchor: "middle" });
  }
  function percorsi(s, sc, anima) {
    var tardi = [], n = 0;
    SC[sc].giri_dettaglio.forEach(function (g, gi) {
      var col = GIRI[sc][gi], seq = [dep].concat(g.clienti, [dep]);
      for (var i = 0; i < seq.length - 1; i++) {
        var a = pos[seq[i]], b = pos[seq[i + 1]], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        var ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, r1 = 13, r2 = 15;
        var x1 = a.x + ux * r1, y1 = a.y + uy * r1, x2 = b.x - ux * r2, y2 = b.y - uy * r2;
        var l = el("line", { x1: x1, y1: y1, x2: x2 - ux * 9, y2: y2 - uy * 9, stroke: col, "stroke-width": 6, pathLength: 1 });
        if (anima) { l.setAttribute("class", "disegna"); l.style.animationDelay = (n * .16) + "s"; }
        s.appendChild(l);
        s.appendChild(el("path", { d: "M" + x2 + "," + y2 + "L" + (x2 - ux * 17 - uy * 9.5) + "," + (y2 - uy * 17 + ux * 9.5) + "L" + (x2 - ux * 17 + uy * 9.5) + "," + (y2 - uy * 17 - ux * 9.5) + "Z", fill: col }));
        tardi.push([a, b, D.distanze[seq[i]][seq[i + 1]], col, len, seq[i] === "Noicattaro" && seq[i + 1] === dep ? .68 : .48]);
        n++;
      }
    });
    tardi.forEach(function (t) { etichetta(s, t[0], t[1], t[2], t[3], t[4] < 160 && t[2] < 8 ? 26 : 0, t[5]); });
  }

  // ---------- tabelle ----------
  function tabelle() {
    $("tab-clienti").innerHTML = "<tr class='testa'><th>Comune</th><th>Cliente</th><th class='num'>kg</th></tr>" +
      nodi.filter(function (n) { return n.tipo === "cliente"; }).map(function (n) { return "<tr><td>" + n.id + "</td><td>" + n.cliente + "</td><td class='num'>" + n.domanda_kg + "</td></tr>"; }).join("") +
      "<tr class='tot'><td colspan='2'>Totale</td><td class='num'>" + D.domanda_totale_kg + "</td></tr>";
    var A = inst.veicoli.A, B = inst.veicoli.B;
    $("tab-veicoli").innerHTML = "<tr class='testa'><th></th><th class='num a'>Camion</th><th class='num b'>Furgone</th></tr>" +
      [["Quanti", "n_veicoli", 0], ["Capacità (kg)", "capacita_kg", 0], ["Noleggio (€/giorno)", "noleggio_giorno", 0], ["Consumo (l/100 km)", "consumo_l_100km", 0], ["Manutenzione (€/km)", "manutenzione_km", 2], ["Gruppo frigo (€/h)", "gruppo_frigo_ora", 2]]
      .map(function (r) { return "<tr><td>" + r[0] + "</td><td class='num'>" + num(A[r[1]], r[2]) + "</td><td class='num'>" + num(B[r[1]], r[2]) + "</td></tr>"; }).join("");
    var t = [dep].concat(clienti);
    $("tab-distanze").innerHTML = "<tr class='testa'><th></th>" + t.map(function (c) { return "<th>" + c + "</th>"; }).join("") + "</tr>" +
      t.map(function (a) { return "<tr><th>" + a + "</th>" + t.map(function (b) { return a === b ? "<td class='diag'>0</td>" : "<td>" + num(D.distanze[a][b], 1) + "</td>"; }).join("") + "</tr>"; }).join("");
    var cA = costi("A", base), cB = costi("B", base);
    $("tab-costi").innerHTML = "<tr class='testa'><th></th><th class='num a'>Un camion</th><th class='num b'>Due furgoni</th></tr>" +
      COMP.slice(0, 5).map(function (k) { return "<tr><td>" + k[1] + "</td><td class='num'>" + eur(cA[k[0]]) + "</td><td class='num'>" + eur(cB[k[0]]) + "</td></tr>"; }).join("") +
      "<tr class='tot'><td>Totale</td><td class='num'>" + eur(cA.totale) + "</td><td class='num'>" + eur(cB.totale) + "</td></tr>" +
      "<tr><td>Ore di lavoro</td><td class='num'>" + num(cA.ore, 2) + "</td><td class='num'>" + num(cB.ore, 2) + "</td></tr>";
    $("nota-prezzi").textContent = "Prezzi di partenza: gasolio " + num(base.gasolio, 2) + " €/l (media nazionale self service, MIMIT, 20 dicembre 2026); autista " + num(base.autista, 2) + " €/h (Ministero del Lavoro, D.D. 135/2025, livello E2). Velocità media " + base.vel + " km/h.";
  }
  function dettaglio(id, sc) {
    var s = SC[sc], piu = s.giri_dettaglio.length > 1;
    $(id).innerHTML = s.giri_dettaglio.map(function (g, i) {
      return "<div class='giro' style='border-color:" + GIRI[sc][i] + "'>" + (piu ? "<strong>Furgone " + (i + 1) + ".</strong> " : "") + [dep].concat(g.clienti, [dep]).join(", ") +
        "<small>" + km(g.km) + ", " + g.carico_kg + " kg. Rientro dopo " + oreMin(g.ore_totali) + ": " + oreMin(g.ore_guida) + " di guida e " + oreMin(g.ore_servizio) + " di consegne.</small></div>";
    }).join("") + "<p class='nota'>In tutto <strong>" + km(s.km_totali) + "</strong>. Ultima consegna dopo <strong>" + oreMin(s.ultima_consegna_h) + "</strong>.</p>";
  }

  // ---------- orari di consegna ----------
  function orari() {
    var w = 680, righe = [["A", 0], ["B", 0], ["B", 1]], h = 92 * 3 + 60, L = 104, R = 24, max = 4.05;
    var s = tela("scena-orari", w, h, "Orari di consegna nei due scenari");
    function sx(t) { return L + t / max * (w - L - R); }
    for (var t = 0; t <= 4; t++) {
      s.appendChild(el("line", { x1: sx(t), y1: 14, x2: sx(t), y2: h - 34, stroke: RIGA }));
      scrivi(s, sx(t), h - 14, t === 0 ? "partenza" : t + " h", { size: 14, col: GRIGIO, anchor: "middle" });
    }
    righe.forEach(function (r, i) {
      var g = SC[r[0]].giri_dettaglio[r[1]], y = 52 + i * 92, col = GIRI[r[0]][r[1]], serv = inst.operativo.tempo_servizio_min / 60;
      scrivi(s, 8, y + 5, r[0] === "A" ? "Camion" : "Furgone " + (r[1] + 1), { size: 17, peso: 750, col: col });
      s.appendChild(el("line", { x1: sx(0), y1: y, x2: sx(g.ore_totali), y2: y, stroke: col, "stroke-width": 3 }));
      s.appendChild(el("rect", { x: sx(g.ore_totali) - 3, y: y - 8, width: 6, height: 16, fill: col }));
      g.consegne.forEach(function (c) {
        s.appendChild(el("rect", { x: sx(c.fine_h - serv), y: y - 10, width: sx(serv) - sx(0), height: 20, fill: col }));
        var su = g.consegne.indexOf(c) % 2 === 0;
        scrivi(s, sx(c.fine_h - serv / 2), su ? y - 18 : y + 30, c.cliente, { size: 15, peso: 650, anchor: "middle" });
      });
    });
    var fine = { A: {}, B: {} };
    ["A", "B"].forEach(function (k) { SC[k].giri_dettaglio.forEach(function (g) { g.consegne.forEach(function (c) { fine[k][c.cliente] = c.fine_h; }); }); });
    var prima = clienti.filter(function (c) { return fine.B[c] < fine.A[c] - 1e-9; }), dopo = clienti.filter(function (c) { return fine.B[c] > fine.A[c] + 1e-9; });
    $("orari-nota").textContent = "I blocchi sono le consegne (20 minuti ciascuna), il segno finale è il rientro al deposito. Con due furgoni ricevono la merce prima " + prima.length + " clienti su " + clienti.length +
      dopo.map(function (c) { return "; " + c + " invece la riceve dopo (" + oreMin(fine.B[c]) + " contro " + oreMin(fine.A[c]) + ")"; }).join("") + ".";
  }

  // ---------- grafici dei costi ----------
  var COMP = [["noleggio", "Noleggio", "#24404d", "#fff"], ["autisti", "Autisti", "#3f7f8c", "#fff"], ["carburante", "Carburante", "#d9a400", INK],
              ["frigo", "Gruppo frigo", "#8fc6d8", INK], ["manutenzione", "Manutenzione", "#a9b5bb", INK], ["attesa", "Valore del tempo", "#e08a4e", INK]];
  function barre(id, cA, cB, w, scala) {
    var h = 216, L = w > 600 ? 122 : 0, R = 84, su = w > 600 ? 0 : 22;
    var s = tela(id, w, h + su * 2, "Costo giornaliero per voce");
    var max = scala || Math.max(cA.totale, cB.totale);
    function sx(v) { return L + v / max * (w - L - R); }
    [["A", cA], ["B", cB]].forEach(function (r, i) {
      var y = 14 + su + i * (68 + su), x = 0;
      scrivi(s, su ? 0 : 14, su ? y - 7 : y + 32, r[0] === "A" ? "Un camion" : "Due furgoni", { size: 16, peso: 750, col: COL[r[0]] });
      COMP.forEach(function (k) {
        var v = r[1][k[0]], larg = sx(v) - sx(0);
        s.appendChild(el("rect", { x: sx(x), y: y, width: Math.max(larg - 2, 0), height: 50, fill: k[2] }));
        if (larg > 34) scrivi(s, sx(x) + larg / 2 - 1, y + 31, num(v), { size: 16, peso: 700, col: k[3], anchor: "middle" });
        x += v;
      });
      scrivi(s, sx(x) + 6, y + 32, num(r[1].totale) + " €", { size: 19, peso: 800 });
    });
    var x = L, y = h + su * 2 - 38;
    COMP.filter(function (k) { return cA[k[0]] > 0; }).forEach(function (k) {
      var lw = k[1].length * 7.6 + 34;
      if (x + lw > w + 14) { x = L; y += 24; }
      s.appendChild(el("rect", { x: x, y: y - 11, width: 13, height: 13, fill: k[2] }));
      scrivi(s, x + 19, y + 1, k[1], { size: 14.5 }); x += lw;
    });
  }
  function bilancia(d) {
    var w = 560, h = 74, lim = 80, m = w / 2, s = tela("sim-bilancia", w, h, "Differenza di costo tra i due scenari");
    var q = Math.max(-1, Math.min(1, d / lim)) * (m - 6);
    s.appendChild(el("rect", { x: 0, y: 24, width: w, height: 22, fill: "#e9f0f3" }));
    s.appendChild(el("rect", { x: d >= 0 ? m - q : m, y: 24, width: Math.abs(q), height: 22, fill: d >= 0 ? COL.A : COL.B }));
    s.appendChild(el("line", { x1: m, y1: 18, x2: m, y2: 52, stroke: INK, "stroke-width": 3 }));
    scrivi(s, 0, 14, "conviene il camion", { size: 14.5, peso: 650, col: COL.A });
    scrivi(s, w, 14, "convengono i furgoni", { size: 14.5, peso: 650, col: COL.B, anchor: "end" });
    scrivi(s, m, 68, "pari", { size: 14, col: GRIGIO, anchor: "middle" });
  }
  function verdetto(p) {
    var a = costi("A", p).totale, b = costi("B", p).totale, d = b - a, v = d >= 0 ? "A" : "B";
    if (Math.abs(d) < .005) return "I due scenari costano uguale.";
    return (v === "A" ? "Conviene <span class='a'>un camion</span>" : "Convengono <span class='b'>due furgoni</span>") + ": " + eur(Math.abs(d)) + " in meno al giorno (" + num(Math.abs(d) / Math.max(a, b) * 100, 1) + "%).";
  }

  // ---------- simulatore ----------
  var CUR = [
    ["gasolio", "Prezzo del gasolio", "€/l", 1, 6, .01, 2], ["autista", "Costo orario dell'autista", "€/h", 10, 50, .01, 2],
    ["nolA", "Noleggio del camion", "€/giorno", 60, 240, 1, 0], ["nolB", "Noleggio di un furgone", "€/giorno", 30, 140, 1, 0],
    ["vel", "Velocità media", "km/h", 20, 60, 1, 0],
    ["fresco", "Quanto vale finire un'ora prima", "€/h", 0, 40, .5, 2]
  ];
  function aggiorna() {
    var a = costi("A", P), b = costi("B", P);
    $("sim-verdetto").innerHTML = verdetto(P);
    var dd = Math.abs(b.totale - a.totale);
    $("sim-anno").textContent = "In un anno, con 300 giorni di consegna, sono " + num(dd * 300) + " €" + (P.fresco > 0 ? ", contando anche il valore del tempo." : ".");
    document.querySelectorAll("#situazioni button").forEach(function (x, i) {
      x.setAttribute("aria-pressed", String(Object.keys(P).every(function (k) { return Math.abs(P[k] - SIT[i][1][k]) < 1e-9; })));
    });
    bilancia(b.totale - a.totale);
    barre("sim-barre", a, b, 560, Math.max(a.totale, b.totale, 400));
    CUR.forEach(function (c) {
      $("v-" + c[0]).textContent = num(P[c[0]], c[6]) + " " + c[2];
      var nota = "Agisce su ore di guida, autisti e gruppo frigo.";
      if (c[0] !== "vel") {
        var x = pareggio(P, c[0]);
        nota = x !== null && x >= c[3] && x <= c[4] ? "Pareggio a " + num(x, 2) + " " + c[2] : "Con gli altri valori fermi, da solo non cambia il vincitore";
      }
      $("n-" + c[0]).textContent = nota;
    });
  }
  function cursori() {
    $("sliders").innerHTML = CUR.map(function (c) {
      return "<div class='cursore'><label for='sl-" + c[0] + "'><span>" + c[1] + "</span><output id='v-" + c[0] + "' for='sl-" + c[0] + "'></output></label>" +
        "<input type='range' id='sl-" + c[0] + "' min='" + c[3] + "' max='" + c[4] + "' step='" + c[5] + "' value='" + P[c[0]] + "' aria-describedby='n-" + c[0] + "'><small id='n-" + c[0] + "'></small></div>";
    }).join("");
    CUR.forEach(function (c) { $("sl-" + c[0]).addEventListener("input", function () { P[c[0]] = parseFloat(this.value); aggiorna(); }); });
    aggiorna();
  }

  // situazioni pronte: valori di partenza con uno o due prezzi cambiati
  var SIT = [["Valori di oggi", {}], ["Furgoni in offerta", { nolB: 62 }], ["Camion in alta stagione", { nolA: 180 }], ["Gasolio a 6 €", { gasolio: 6 }],
             ["Traffico intenso", { vel: 20 }], ["La freschezza conta", { fresco: 20 }]].map(function (s) { return [s[0], Object.assign({}, base, s[1])]; });
  function situazioni() {
    SIT.forEach(function (s) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = s[0];
      b.addEventListener("click", function () { P = Object.assign({}, s[1]); cursori(); });
      $("situazioni").appendChild(b);
    });
  }

  // ---------- sensibilita' ----------
  function linee(o) {
    var box = document.createElement("div"); box.className = "tavola";
    var w = 460, h = 300, L = 54, R = 40, T = 46, B = 46, s = tela(box, w, h, o.titolo);
    function f(x) { var p = con(base, o.k, x); return { A: costi("A", p).totale, B: costi("B", p).totale }; }
    var e0 = f(o.min), e1 = f(o.max), v = [e0.A, e0.B, e1.A, e1.B], y0 = Math.floor(Math.min.apply(null, v) / 50) * 50, y1 = Math.ceil(Math.max.apply(null, v) / 50) * 50;
    function sx(x) { return L + (x - o.min) / (o.max - o.min) * (w - L - R); }
    function sy(y) { return h - B - (y - y0) / (y1 - y0) * (h - T - B); }
    scrivi(s, 14, 26, o.titolo, { size: 17, peso: 750 });
    var passo = y1 - y0 > 250 ? 100 : 50;
    for (var y = Math.ceil(y0 / passo) * passo; y <= y1; y += passo) {
      s.appendChild(el("line", { x1: L, y1: sy(y), x2: w - R, y2: sy(y), stroke: "#dfe7eb" }));
      scrivi(s, L - 8, sy(y) + 5, y + (y + passo > y1 ? " €" : ""), { size: 13, col: GRIGIO, anchor: "end" });
    }
    o.tac.forEach(function (x) { scrivi(s, sx(x), h - B + 20, num(x), { size: 13, col: GRIGIO, anchor: "middle" }); });
    scrivi(s, (L + w - R) / 2, h - 8, o.unita, { size: 13.5, col: GRIGIO, anchor: "middle" });
    s.appendChild(el("line", { x1: sx(base[o.k]), y1: T, x2: sx(base[o.k]), y2: h - B, stroke: INK, "stroke-dasharray": "3 4" }));
    scrivi(s, sx(base[o.k]) + 6, h - B - 8, "oggi " + num(base[o.k], o.dec), { size: 13, peso: 600 });
    ["A", "B"].forEach(function (k) {
      s.appendChild(el("line", { x1: sx(o.min), y1: sy(e0[k]), x2: sx(o.max), y2: sy(e1[k]), stroke: COL[k], "stroke-width": 4 }));
    });
    var su = e1.A > e1.B ? "A" : "B", giu = su === "A" ? "B" : "A", gap = Math.max(0, 17 - (sy(e1[giu]) - sy(e1[su]))) / 2;
    scrivi(s, w - R + 7, sy(e1[su]) + 5 - gap, su, { size: 17, peso: 800, col: COL[su] });
    scrivi(s, w - R + 7, sy(e1[giu]) + 5 + gap, giu, { size: 17, peso: 800, col: COL[giu] });
    var x = pareggio(base, o.k);
    if (x >= o.min && x <= o.max) {
      var py = sy(f(x).A);
      s.appendChild(el("circle", { cx: sx(x), cy: py, r: 7, fill: "#fff", stroke: INK, "stroke-width": 3 }));
      scrivi(s, sx(x) + (o.lato || 0), py + (o.giu || -16), "pareggio " + num(x, 2), { size: 14.5, peso: 750, anchor: o.anc || "middle", alone: "#fff" });
    }
    return box;
  }
  function mappaNoleggi() {
    var w = 560, h = 460, L = 62, R = 16, T = 16, B = 58, x0 = 80, x1 = 240, y0 = 20, y1 = 140;
    var s = tela("heat", w, h, "Mappa di convenienza dei noleggi");
    function sx(v) { return L + (v - x0) / (x1 - x0) * (w - L - R); }
    function sy(v) { return h - B - (v - y0) / (y1 - y0) * (h - T - B); }
    // costo del camion alla pari per un dato noleggio del furgone: retta
    function pari(b, d) { var p = con(base, "nolB", b); return pareggio(p, "nolA") - (d || 0); }
    var df = el("defs", {}), cp = el("clipPath", { id: "taglio" });
    cp.appendChild(el("rect", { x: L, y: T, width: w - L - R, height: h - T - B })); df.appendChild(cp); s.appendChild(df);
    var g = el("g", { "clip-path": "url(#taglio)" }); s.appendChild(g);
    g.appendChild(el("rect", { x: L, y: T, width: w, height: h, fill: "#f3dbe4" }));
    function zona(d, col) { g.appendChild(el("path", { d: "M" + sx(pari(y0, d)) + "," + sy(y0) + "L" + sx(pari(y1, d)) + "," + sy(y1) + "L-4000," + sy(y1) + "L-4000," + sy(y0) + "Z", fill: col })); }
    zona(-100, "#e5b8c9"); g.firstChild.setAttribute("fill", "#d28ba6");
    zona(-50, "#f3dbe4"); zona(0, "#dbe7f4"); zona(50, "#b3cde9"); zona(100, "#85addb");
    g.appendChild(el("line", { x1: sx(pari(y0)), y1: sy(y0), x2: sx(pari(y1)), y2: sy(y1), stroke: INK, "stroke-width": 4 }));
    [80, 120, 160, 200, 240].forEach(function (v) { scrivi(s, sx(v), h - B + 22, v, { size: 14, col: GRIGIO, anchor: v === 240 ? "end" : "middle" }); });
    [20, 50, 80, 110, 140].forEach(function (v) { scrivi(s, L - 8, sy(v) + 5, v, { size: 14, col: GRIGIO, anchor: "end" }); });
    scrivi(s, (L + w - R) / 2, h - 10, "Noleggio del camion (€/giorno)", { size: 14.5, anchor: "middle" });
    s.appendChild(el("text", { transform: "translate(16," + (T + h - B) / 2 + ") rotate(-90)", "text-anchor": "middle", "font-size": 14.5, fill: INK }, "Noleggio di un furgone (€/giorno)"));
    scrivi(s, sx(92), sy(122), "conviene il camion", { size: 18, peso: 750, col: "#083a75" });
    scrivi(s, sx(234), sy(34), "convengono i furgoni", { size: 18, peso: 750, col: "#6d0f35", anchor: "end" });
    s.appendChild(el("circle", { cx: sx(base.nolA), cy: sy(base.nolB), r: 8, fill: "#fff", stroke: INK, "stroke-width": 4 }));
    scrivi(s, sx(base.nolA) - 14, sy(base.nolB) - 10, "oggi", { size: 15, peso: 750, anchor: "end" });
  }
  function sensibilita() {
    [{ k: "gasolio", titolo: "Prezzo del gasolio", unita: "€/litro", min: 1, max: 7, tac: [1, 3, 5, 7], dec: 2, giu: 30, lato: 10 },
     { k: "autista", titolo: "Costo orario dell'autista", unita: "€/ora", min: 10, max: 60, tac: [10, 20, 30, 40, 50, 60], dec: 2 },
     { k: "nolA", titolo: "Noleggio del camion", unita: "€/giorno", min: 80, max: 220, tac: [80, 120, 160, 200], dec: 0, giu: 28, lato: 6, anc: "start" },
     { k: "nolB", titolo: "Noleggio di un furgone", unita: "€/giorno", min: 40, max: 120, tac: [40, 60, 80, 100, 120], dec: 0, giu: -16, lato: -4, anc: "end" }]
      .forEach(function (o) { $("sens").appendChild(linee(o)); });
    var be = D.breakeven, g = be.gasolio_l.valore_pareggio, nA = be.noleggio_A.valore_pareggio, nB = be.noleggio_B.valore_pareggio;
    $("sens-nota").textContent = "Il gasolio arriva al pareggio a " + num(g, 2) + " €/l, lontano dai prezzi attuali. Con l'autista il pareggio non c'è: i due furgoni richiedono più ore di lavoro, quindi un costo orario più alto li penalizza sempre.";
    $("lettura").innerHTML = "<p>Ogni punto è una coppia di prezzi di noleggio. La linea nera è il pareggio; ogni fascia di colore vale 50 € al giorno di differenza.</p>" +
      "<p>Oggi conviene il camion, ma il margine è piccolo. Il risultato si ribalta se il camion costa più di <strong>" + num(nA) + " €</strong> invece di " + num(base.nolA) + " €, oppure se un furgone costa meno di <strong>" + num(nB) + " €</strong> invece di " + num(base.nolB) + " €.</p>" +
      "<p>È il noleggio a decidere, non il carburante.</p>";
  }

  // ---------- apertura: mappa a tutto schermo ----------
  function apertura() {
    var host = $("mappa-apertura"), w = host.clientWidth, h = host.clientHeight, largo = w > 760;
    var box = largo ? { x: w * .47, y: h * .14, w: w * .45, h: h * .68 } : { x: w * .13, y: h * .17, w: w * .7, h: h * .27 };
    var latMin = Math.min.apply(null, lat), lonMax = Math.max.apply(null, lon);
    var k = Math.min(box.w / ((lonMax - lonMin) * kx), box.h / (latMax - latMin));
    var ox = box.x + box.w - (lonMax - lonMin) * kx * k;
    function q(la, lo) { return { x: ox + (lo - lonMin) * kx * k, y: box.y + (latMax - la) * k }; }
    var s = tela(host, w, h, "Bari e i cinque comuni"), c = COSTA.map(function (p) { p = q(p[0], p[1]); return p.x.toFixed(1) + "," + p.y.toFixed(1); });
    // la costa continua fino ai bordi
    var p0 = q(41.42, 15.95), p1 = q(40.9, 17.45);
    s.appendChild(el("path", { d: "M" + p0.x + "," + p0.y + "L" + c.join("L") + "L" + p1.x + "," + p1.y + "L" + (w + 4000) + "," + p1.y + "L" + (w + 4000) + ",-4000L" + p0.x + ",-4000Z", fill: "#083d7c" }));
    var tutti = [dep].concat(clienti), pp = {}, gr = largo ? 1 : .62;
    nodi.forEach(function (n) { pp[n.id] = q(n.lat, n.lon); });
    tutti.forEach(function (a, i) { tutti.slice(i + 1).forEach(function (b) {
      s.appendChild(el("line", { x1: pp[a].x, y1: pp[a].y, x2: pp[b].x, y2: pp[b].y, stroke: "#fff", "stroke-opacity": a === dep ? .95 : .4, "stroke-width": (a === dep ? 5 : 2) * gr }));
    }); });
    tutti.forEach(function (n) {
      var p = pp[n], o = NOMI[n];
      if (n === dep) s.appendChild(el("rect", { x: p.x - 13 * gr, y: p.y - 13 * gr, width: 26 * gr, height: 26 * gr, fill: "#fff" }));
      else s.appendChild(el("circle", { cx: p.x, cy: p.y, r: 12 * gr, fill: "#0b4f9e", stroke: "#fff", "stroke-width": 5 * gr }));
      scrivi(s, p.x + o[0] * (largo ? 1.4 : .8), p.y + o[1] * (largo ? 1.4 : .85), n, { size: largo ? 23 : 14, peso: 700, col: "#fff", anchor: o[2], alone: n === dep || n === "Giovinazzo" ? "#083d7c" : "#0b4f9e" });
    });
  }

  // ---------- gara ----------
  var SERV = inst.operativo.tempo_servizio_min / 60, FINE = SC.A.durata_massima_h;
  // corsie: il camion e i furgoni non si coprono quando fanno la stessa strada
  var MEZZI = [{ sc: "A", g: 0, col: GIRI.A[0], corsia: 6, lungo: 34 }, { sc: "B", g: 0, col: GIRI.B[0], corsia: -6, lungo: 24 }, { sc: "B", g: 1, col: GIRI.B[1], corsia: 6, lungo: 24 }];
  MEZZI.forEach(function (m) {
    var g = SC[m.sc].giri_dettaglio[m.g], seq = [dep].concat(g.clienti, [dep]), t = 0;
    m.km = g.km; m.tratti = []; m.consegne = g.consegne;
    for (var i = 0; i < seq.length - 1; i++) {
      var a = pos[seq[i]], b = pos[seq[i + 1]], d = D.distanze[seq[i]][seq[i + 1]], len = Math.hypot(b.x - a.x, b.y - a.y);
      var nx = -(b.y - a.y) / len * m.corsia, ny = (b.x - a.x) / len * m.corsia;
      m.tratti.push({ x1: a.x + nx, y1: a.y + ny, x2: b.x + nx, y2: b.y + ny, t0: t, t1: t + d / base.vel, km: d });
      t += d / base.vel + (i < seq.length - 2 ? SERV : 0);
    }
  });
  function dove(m, t) {
    for (var i = 0; i < m.tratti.length; i++) {
      var r = m.tratti[i], ang = Math.atan2(r.y2 - r.y1, r.x2 - r.x1) * 180 / Math.PI;
      if (t <= r.t1) { var f = Math.max(0, (t - r.t0) / (r.t1 - r.t0)); return { x: r.x1 + (r.x2 - r.x1) * f, y: r.y1 + (r.y2 - r.y1) * f, ang: ang }; }
      var n = m.tratti[i + 1];
      if (n && t < n.t0) { var q = (t - r.t1) / (n.t0 - r.t1); return { x: r.x2 + (n.x1 - r.x2) * q, y: r.y2 + (n.y1 - r.y2) * q, ang: ang }; }
    }
    return { x: r.x2, y: r.y2, ang: ang };
  }
  var gara = { t: 0, attiva: false, gira: false, vista: false };
  function sfondo(s) {
    var c = COSTA.map(function (p) { p = punto(p[0], p[1]); return p.x.toFixed(1) + "," + p.y.toFixed(1); });
    s.appendChild(el("rect", { width: W, height: H, fill: "#f4f7f8" }));
    s.appendChild(el("path", { d: "M" + c.join("L") + "L" + W + "," + H + "L" + W + ",0L0,0Z", fill: "#cfe1ea" }));
  }
  function nome(s, n, dy) {
    var o = NOMI[n], p = pos[n];
    scrivi(s, p.x + o[0], p.y + o[1] + (dy || 0) * (o[1] < 0 ? -1 : 1), n, { size: 18, peso: n === dep ? 800 : 650, anchor: o[2], alone: n === dep || n === "Giovinazzo" ? "#cfe1ea" : "#f4f7f8" });
  }
  function mappaKg() {
    var s = tela("scena-mappa", W, H, "Quantità richiesta da ogni cliente"); sfondo(s);
    s.appendChild(el("rect", { x: pos[dep].x - 11, y: pos[dep].y - 11, width: 22, height: 22, fill: INK })); nome(s, dep);
    nodi.forEach(function (n) {
      if (n.id === dep) return;
      var r = Math.sqrt(n.domanda_kg) * 1.75, p = pos[n.id];
      s.appendChild(el("circle", { cx: p.x, cy: p.y, r: r, fill: "#3f7f8c" }));
      scrivi(s, p.x, p.y + 6, n.domanda_kg, { size: 17, peso: 800, col: "#fff", anchor: "middle" });
      nome(s, n.id, r - 10);
    });
  }
  function disegnaGara() {
    var s = tela("scena-mappa", W, H, "Gara tra il camion e i due furgoni"); sfondo(s);
    MEZZI.forEach(function (m) {
      m.tratti.forEach(function (r) { s.appendChild(el("line", { x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2, stroke: m.col, "stroke-opacity": .2, "stroke-width": 7 })); });
      m.scie = m.tratti.map(function (r) { var l = el("line", { x1: r.x1, y1: r.y1, x2: r.x1, y2: r.y1, stroke: m.col, "stroke-width": 7 }); s.appendChild(l); return l; });
    });
    s.appendChild(el("rect", { x: pos[dep].x - 13, y: pos[dep].y - 13, width: 26, height: 26, fill: INK }));
    gara.fatti = {};
    clienti.forEach(function (c) {
      var p = pos[c], g = {}, r = 15;
      s.appendChild(el("circle", { cx: p.x, cy: p.y, r: r, fill: "#fff" }));
      g.A = el("path", { d: "M" + p.x + "," + (p.y - r) + "A" + r + "," + r + " 0 0 0 " + p.x + "," + (p.y + r) + "Z", fill: "none" });
      g.B = el("path", { d: "M" + p.x + "," + (p.y - r) + "A" + r + "," + r + " 0 0 1 " + p.x + "," + (p.y + r) + "Z", fill: "none" });
      s.appendChild(g.A); s.appendChild(g.B);
      s.appendChild(el("circle", { cx: p.x, cy: p.y, r: r, fill: "none", stroke: INK, "stroke-width": 4 }));
      gara.fatti[c] = g;
    });
    [dep].concat(clienti).forEach(function (n) { nome(s, n, 6); });
    MEZZI.forEach(function (m) {
      m.segno = el("g", {}); var l = m.lungo;
      m.segno.appendChild(el("rect", { x: -l / 2 - 2, y: -10, width: l + 4, height: 20, fill: "#fff" }));
      m.segno.appendChild(el("rect", { x: -l / 2, y: -8, width: l - 9, height: 16, fill: m.col }));
      m.segno.appendChild(el("rect", { x: l / 2 - 8, y: -8, width: 8, height: 16, fill: INK }));
      s.appendChild(m.segno);
    });
    gara.attiva = true; mostraT(gara.t);
  }
  function mostraT(t) {
    gara.t = t;
    var conta = { A: 0, B: 0 }, strada = { A: 0, B: 0 };
    clienti.forEach(function (c) { gara.fatti[c].A.setAttribute("fill", "none"); gara.fatti[c].B.setAttribute("fill", "none"); });
    MEZZI.forEach(function (m) {
      var d = dove(m, t); m.segno.setAttribute("transform", "translate(" + d.x.toFixed(1) + "," + d.y.toFixed(1) + ") rotate(" + d.ang.toFixed(1) + ")");
      m.tratti.forEach(function (r, i) {
        var f = Math.max(0, Math.min(1, (t - r.t0) / (r.t1 - r.t0)));
        m.scie[i].setAttribute("x2", r.x1 + (r.x2 - r.x1) * f); m.scie[i].setAttribute("y2", r.y1 + (r.y2 - r.y1) * f); strada[m.sc] += r.km * f;
      });
      m.consegne.forEach(function (c) { if (t >= c.fine_h - 1e-9) { conta[m.sc]++; gara.fatti[c.cliente][m.sc].setAttribute("fill", m.col); } });
    });
    $("orologio").textContent = oreMin(t); $("tempo").value = Math.round(t / FINE * 1000);
    ["A", "B"].forEach(function (k) {
      $("punti-" + k.toLowerCase()).textContent = (k === "A" ? "Camion: " : "Furgoni: ") + (conta[k] === clienti.length ? "consegne finite dopo " + oreMin(SC[k].ultima_consegna_h) : conta[k] + " consegne su " + clienti.length) + ", " + num(strada[k], 1) + " km";
    });
    $("parti").textContent = gara.gira ? "Pausa" : t >= FINE - 1e-6 ? "Rivedi" : t > 0 ? "Continua" : "Parti";
  }
  function ferma() { gara.gira = false; cancelAnimationFrame(gara.raf); if (gara.attiva) mostraT(gara.t); }
  function corri() {
    if (gara.t >= FINE - 1e-6) gara.t = 0;
    gara.gira = true; var prima = null;
    (function passo(ms) {
      if (!gara.gira) return;
      if (ms) { if (prima !== null) gara.t = Math.min(FINE, gara.t + Math.min(ms - prima, 100) / 4200); prima = ms; }   // un'ora dura 4,2 secondi
      if (gara.t >= FINE) gara.gira = false;
      mostraT(gara.t);
      if (gara.gira) gara.raf = requestAnimationFrame(passo);
    })();
  }
  $("parti").addEventListener("click", function () { if (gara.gira) ferma(); else corri(); });
  $("tempo").addEventListener("input", function () { var t = this.value / 1000 * FINE; gara.gira = false; cancelAnimationFrame(gara.raf); mostraT(t); });

  // ---------- racconto ----------
  var CALMO = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches, vistaOra = null;
  function vista(v) {
    if (v === vistaOra) return;
    vistaOra = v; ferma(); gara.attiva = false;
    var q = v === "conto" ? "conto" : v === "orari" ? "orari" : "mappa";
    document.querySelectorAll(".quadro").forEach(function (e) { e.classList.toggle("si", e.dataset.q === q); });
    $("comandi").hidden = v !== "gara"; $("totale").hidden = v === "gara";
    if (v === "kg") { mappaKg(); $("totale").textContent = "In tutto " + num(D.domanda_totale_kg) + " kg da consegnare in mattinata"; }
    if (v === "A" || v === "B") { mappa("scena-mappa", v, !CALMO); $("totale").innerHTML = "<span class='" + v.toLowerCase() + "'>" + km(SC[v].km_totali) + "</span> di strada, rientro compreso"; }
    if (v === "gara") {
      if (CALMO) gara.t = FINE; else if (!gara.vista) gara.t = 0;
      disegnaGara();
      if (!CALMO && !gara.vista) { gara.vista = true; corri(); }
    }
  }
  function racconto() {
    var a = costi("A", base), b = costi("B", base), d = b.totale - a.totale, ore = b.ultima - a.ultima, soglia = pareggio(base, "fresco");
    barre("scena-conto", a, b, 560); orari();
    $("testo-conto").innerHTML = "Un noleggio e un autista soli costano meno di due: <strong>" + eur(a.totale) + "</strong> contro <strong>" + eur(b.totale) + "</strong> al giorno. La differenza è di " + eur(d) + ", circa " + num(d * 300) + " € in un anno con 300 giorni di consegna.";
    $("testo-tempo").innerHTML = "L'ultimo cliente riceve la merce <strong>" + oreMin(-ore) + " prima</strong>. Per una verdura che dura pochi giorni può contare più del prezzo: se finire un'ora prima vale più di <strong>" + eur(soglia) + "</strong>, il risultato si ribalta.";
    vista("kg");
    var passi = [].slice.call(document.querySelectorAll(".passo"));
    function scegli() {
      var linea = innerHeight * (innerWidth > 960 ? .55 : .8), v = passi[0];
      passi.forEach(function (p) { if (p.getBoundingClientRect().top < linea) v = p; });
      if (document.querySelector(".storia").getBoundingClientRect().bottom < 0) { if (gara.gira) ferma(); return; }
      vista(v.dataset.v);
    }
    var attesa = false;
    addEventListener("scroll", function () { if (!attesa) { attesa = true; requestAnimationFrame(function () { attesa = false; scegli(); }); } }, { passive: true });
    scegli();
  }

  // ---------- gioco ----------
  function permuta(l) { return l.length < 2 ? [l] : l.reduce(function (o, x, i) { return o.concat(permuta(l.slice(0, i).concat(l.slice(i + 1))).map(function (r) { return [x].concat(r); })); }, []); }
  function lungo(giro, chiuso) {
    var s = [dep].concat(giro, chiuso ? [dep] : []), t = 0;
    for (var i = 0; i < s.length - 1; i++) t += D.distanze[s[i]][s[i + 1]];
    return Math.round(t * 10) / 10;
  }
  var TUTTI = permuta(clienti).map(function (g) { return lungo(g, true); }).sort(function (a, b) { return a - b; }), scelti = [];
  function gioco(fuoco) {
    var s = tela("gioco-mappa", W, H, "Mappa da toccare per costruire il giro"), fine = scelti.length === clienti.length;
    s.setAttribute("role", "group"); sfondo(s);
    var seq = [dep].concat(scelti, fine ? [dep] : []), k = lungo(scelti, fine), meglio = SC.A.km_totali, ok = fine && k === meglio;
    for (var i = 0; i < seq.length - 1; i++) {
      var a = pos[seq[i]], b = pos[seq[i + 1]];
      s.appendChild(el("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: ok ? COL.A : INK, "stroke-width": 7 }));
    }
    for (i = 0; i < seq.length - 1; i++) { a = pos[seq[i]]; b = pos[seq[i + 1]]; etichetta(s, a, b, D.distanze[seq[i]][seq[i + 1]], ok ? COL.A : INK, Math.hypot(a.x - b.x, a.y - b.y) < 160 ? 26 : 0, .5); }
    s.appendChild(el("rect", { x: pos[dep].x - 13, y: pos[dep].y - 13, width: 26, height: 26, fill: INK })); nome(s, dep);
    clienti.forEach(function (c) {
      var p = pos[c], n = scelti.indexOf(c), g = el("g", { "class": "nodo", role: "button", tabindex: n < 0 ? 0 : -1, "aria-label": c + (n < 0 ? "" : ", tappa " + (n + 1)) });
      g.appendChild(el("circle", { cx: p.x, cy: p.y, r: 34, fill: "transparent" }));
      g.appendChild(el("circle", { cx: p.x, cy: p.y, r: 17, fill: n < 0 ? "#fff" : ok ? COL.A : INK, stroke: ok ? COL.A : INK, "stroke-width": 4 }));
      if (n >= 0) scrivi(g, p.x, p.y + 7, n + 1, { size: 19, peso: 800, col: "#fff", anchor: "middle" });
      nome(g, c, 8);
      if (n < 0) {
        var vai = function () { scelti.push(c); gioco(true); };
        g.addEventListener("click", vai);
        g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); vai(); } });
      }
      s.appendChild(g);
    });
    $("gioco-km").textContent = km(k); $("gioco-km").style.color = ok ? COL.A : "";
    var peggio = TUTTI.filter(function (x) { return x > k; }).length;
    $("gioco-testo").textContent = ok ? "È il giro più corto. Nessuno dei 120 fa meglio: hai pareggiato con l'algoritmo." :
      fine ? "Il migliore è di " + km(meglio) + ": il tuo ne fa " + num(k - meglio, 1) + " in più. Il tuo giro ne batte " + peggio + " su 120. Riprovi?" :
      scelti.length ? "Ancora " + (clienti.length - scelti.length) + (clienti.length - scelti.length === 1 ? " comune." : " comuni.") + " Il ritorno a Bari si aggiunge da solo." : "Tocca il primo comune sulla mappa.";
    $("gioco-indietro").disabled = $("gioco-nuovo").disabled = !scelti.length;
    // tutti i 120 giri, raggruppati ogni 4 km
    var w = 460, h = 178, t = tela("gioco-tutti", w, h, "Lunghezza di tutti i 120 giri"), x0 = 78, x1 = Math.ceil(TUTTI[119] / 4) * 4 + 4, pile = {};
    function sx(v) { return 12 + (v - x0) / (x1 - x0) * (w - 24); }
    var segnato = false;
    TUTTI.forEach(function (v) {
      var q = Math.floor((v - x0) / 4), n = pile[q] = (pile[q] || 0) + 1, mio = fine && v === k && !segnato;
      if (mio) segnato = true;
      t.appendChild(el("circle", { cx: sx(x0 + q * 4 + 2), cy: h - 34 - n * 8.4 + 4, r: mio ? 6 : 3.4, fill: mio ? "#c95a12" : v === meglio ? COL.A : "#9fb0b9" }));
    });
    t.appendChild(el("line", { x1: 0, y1: h - 32, x2: w, y2: h - 32, stroke: INK, "stroke-width": 2 }));
    scrivi(t, sx(meglio), h - 12, "migliore " + num(meglio, 1), { size: 14, peso: 700, col: COL.A, anchor: "start" });
    scrivi(t, w, h - 12, "peggiore " + num(TUTTI[119], 1), { size: 14, col: GRIGIO, anchor: "end" });
    if (fuoco) { var libero = document.querySelector("#gioco-mappa [tabindex='0']") || $("gioco-nuovo"); libero.focus({ preventScroll: true }); }
  }
  $("gioco-indietro").addEventListener("click", function () { scelti.pop(); gioco(); });
  $("gioco-nuovo").addEventListener("click", function () { scelti = []; gioco(); });
  $("gioco-ottimo").addEventListener("click", function () { scelti = SC.A.giri_dettaglio[0].clienti.slice(); gioco(); });

  // ---------- test ----------
  var GRUPPI = [
    ["Grafo e dati", [["TC1", "Grafo completo", "6 nodi, 15 archi, grado 5"], ["TC2", "Distanze simmetriche", "andata = ritorno, diagonale 0"], ["TC3", "Disuguaglianza triangolare", "nessuna scorciatoia passando da un terzo comune"], ["TC4", "Arco assente", "errore KeyError"]]],
    ["Vincolo di capacità", [["TC5", "550 kg su 700", "ammesso"], ["TC6", "750 kg su 750 (limite)", "ammesso"], ["TC7", "750 kg su 700 e su 749", "rifiutato"], ["TC8", "Domanda totale di 1150 kg", "più di 700, non più di 1200"], ["TC23", "Limite dentro il backtracking: 750 kg su 750 e 749", "ammesso / nessun giro"]]],
    ["Un camion", [["TC9", "Numero di giri valutati", "120, nessun ramo potato"], ["TC10", "Minimo uguale all'oracolo", "81,6 km"], ["TC11", "Giro valido", "ogni cliente una volta, ultima consegna prima del rientro"], ["TC12", "Capacità di 1149 e 100 kg", "nessuna soluzione"]]],
    ["Due furgoni", [["TC13", "Minimo uguale all'oracolo", "100,5 km"], ["TC14", "Vincoli dei due giri", "al massimo 700 kg, tutti serviti una volta"], ["TC15", "Potatura", "meno di 16 assegnamenti"], ["TC16", "Furgoni da 1200 kg", "al massimo 81,6 km"], ["TC17", "Capacità di 100 e 574 kg", "nessuna soluzione"], ["TC24", "Nessuna soluzione speculare, capacità di 700 e 750 kg", "6 e 9 assegnamenti"]]],
    ["Casi limite", [["TC18", "Nessun cliente", "0 km"], ["TC19", "Solo Modugno", "21,6 km"], ["TC25", "Giro vuoto", "0 km"], ["TC27", "Due giri di pari lunghezza", "resta il primo trovato"]]],
    ["Costi e pareggio", [["TC20", "0 km e 0 ore", "resta solo il noleggio"], ["TC21", "Costo del camion", "317,73 €"], ["TC22", "Gasolio a 1, 2 e 3 €/l", "il costo cresce in modo lineare"], ["TC26", "Pareggio sul noleggio del camion", "158,21 €"]]]
  ];
  var MUTANTI = [["Limite di capacità: > diventa >=", "TC23"], ["Il primo cliente può andare anche al furgone 2", "TC24"], ["Limite del furgone 1: <= diventa <", "TC24"],
                 ["Scelta del minimo: < diventa <=", "TC11, TC27"], ["Manca il ritorno al deposito", "TC10, TC11, TC13, TC19, TC27"], ["Capacità aumentata di 100 kg", "TC12, TC23"]];
  var COPERTURA = [["grafo.py", 100], ["model.py", 100], ["run.py", 99], ["solver.py", 98], ["Totale", 99]];
  function sicuro(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function tond(x) { return Math.round(x * 10) / 10; }
  function peso(l) { return l.reduce(function (t, c) { return t + nodi.find(function (n) { return n.id === c; }).domanda_kg; }, 0); }
  function minimo(l) { return Math.min.apply(null, permuta(l).map(function (g) { return g.length ? lungo(g, true) : 0; })); }
  // tutte le divisioni dei clienti in due furgoni; il primo cliente sta sempre nel furgone 1
  function divisioni(cap) {
    var out = [];
    for (var m = 0; m < Math.pow(2, clienti.length - 1); m++) {
      var a = [clienti[0]], b = [];
      clienti.slice(1).forEach(function (c, i) { (m >> i & 1 ? a : b).push(c); });
      if (peso(a) <= cap && peso(b) <= cap) out.push([a, b]);
    }
    return out;
  }
  // [controllo, risultato atteso, calcolo rifatto adesso]
  var VIVO = [
    ["Archi del grafo completo", 15, function () { var n = 0; nodi.forEach(function (a, i) { nodi.slice(i + 1).forEach(function (b) { if (D.distanze[a.id][b.id] > 0) n++; }); }); return n; }],
    ["Terne che violano la disuguaglianza triangolare", 0, function () { var n = 0; nodi.forEach(function (a) { nodi.forEach(function (b) { nodi.forEach(function (c) { if (D.distanze[a.id][b.id] > tond(D.distanze[a.id][c.id] + D.distanze[c.id][b.id])) n++; }); }); }); return n; }],
    ["Giri possibili con un camion", SC.A.tour_valutati, function () { return permuta(clienti).length; }],
    ["Giro più corto con un camion", SC.A.km_totali, function () { return minimo(clienti); }, km],
    ["Divisioni ammesse con 700 kg", SC.B.partizioni_ammissibili, function () { return divisioni(inst.veicoli.B.capacita_kg).length; }],
    ["Giri più corti con due furgoni", SC.B.km_totali, function () { return Math.min.apply(null, divisioni(inst.veicoli.B.capacita_kg).map(function (d) { return tond(minimo(d[0]) + minimo(d[1])); })); }, km],
    ["Costo del camion", SC.A.costi.totale, function () { return costi("A", base).totale; }, eur],
    ["Costo dei due furgoni", SC.B.costi.totale, function () { return costi("B", base).totale; }, eur],
    ["Pareggio sul noleggio del camion", D.breakeven.noleggio_A.valore_pareggio, function () { return pareggio(base, "nolA"); }, eur]
  ];
  function rigaVivo(r, v) {
    var f = r[3] || num, ok = v !== undefined && Math.abs(v - r[1]) < 1e-6;
    return "<tr><td>" + r[0] + "</td><td class='num'>" + f(r[1]) + "</td><td class='num'>" + (v === undefined ? "" : f(v)) + "</td><td class='num " + (ok ? "ok" : "no") + "'>" + (v === undefined ? "" : ok ? "superato" : "fallito") + "</td></tr>";
  }
  function provaVivo(fatti) {
    $("test-vivo").innerHTML = "<tr class='testa'><th>Controllo</th><th class='num'>Atteso</th><th class='num'>Ricalcolato</th><th class='num'>Esito</th></tr>" + VIVO.map(function (r, i) { return rigaVivo(r, fatti[i]); }).join("");
  }
  function test() {
    $("test-gruppi").innerHTML = GRUPPI.map(function (g, i) {
      return "<details" + (i ? "" : " open") + "><summary>" + g[0] + " <span>" + g[1].length + " test</span></summary><table>" + g[1].map(function (t) { return "<tr><td>" + t[0] + "</td><td>" + sicuro(t[1]) + "</td><td>" + sicuro(t[2]) + "</td></tr>"; }).join("") + "</table></details>";
    }).join("");
    $("test-mutanti").innerHTML = "<tr class='testa'><th>Errore introdotto</th><th>Test che lo scoprono</th></tr>" + MUTANTI.map(function (m) { return "<tr><td>" + sicuro(m[0]) + "</td><td>" + m[1] + "</td></tr>"; }).join("");
    $("test-copertura").innerHTML = "<tr class='testa'><th>File</th><th class='num'>Copertura</th></tr>" + COPERTURA.map(function (c) { return "<tr" + (c[0] === "Totale" ? " class='tot'" : "") + "><td>" + c[0] + "</td><td class='num'>" + c[1] + "%</td></tr>"; }).join("");
    provaVivo([]);
    $("test-avvia").addEventListener("click", function () {
      var b = this, fatti = [], pausa = CALMO ? 0 : 160; b.disabled = true; $("test-esito").textContent = ""; provaVivo(fatti);
      (function avanti() {
        fatti.push(VIVO[fatti.length][2]()); provaVivo(fatti);
        if (fatti.length < VIVO.length) return setTimeout(avanti, pausa);
        var ok = fatti.filter(function (v, i) { return Math.abs(v - VIVO[i][1]) < 1e-6; }).length;
        $("test-esito").textContent = ok === VIVO.length ? "Tutti i " + ok + " controlli superati." : "Attenzione: " + (VIVO.length - ok) + " controlli falliti.";
        b.textContent = "Esegui di nuovo"; b.disabled = false;
      })();
    });
  }

  // ---------- avvio ----------
  [["n-a-amm", "A", "ammissibili"], ["n-a-nodi", "A", "nodi_visitati"], ["n-a-pot", "A", "rami_potati"], ["n-b-amm", "B", "ammissibili"],
   ["n-b-pot", "B", "rami_potati"], ["n-b-tour", "B", "tour_valutati"], ["n-b-nodi", "B", "nodi_visitati"]].forEach(function (r) { $(r[0]).textContent = SC[r[1]][r[2]]; });
  apertura(); var largh = innerWidth;
  addEventListener("resize", function () { if (innerWidth !== largh) { largh = innerWidth; apertura(); } });
  tabelle();
  mappa("mappa-istanza", null); mappa("mappa-a", "A"); mappa("mappa-b", "B");
  dettaglio("dett-a", "A"); dettaglio("dett-b", "B");
  gioco(); situazioni(); cursori(); sensibilita(); mappaNoleggi(); test(); racconto();

  // voce dell'indice della sezione visibile
  if ("IntersectionObserver" in window) {
    var oss = new IntersectionObserver(function (v) {
      v.forEach(function (e) {
        if (e.isIntersecting) document.querySelectorAll(".indice a").forEach(function (a) { a.classList.toggle("qui", a.hash === "#" + e.target.id); });
      });
    }, { rootMargin: "-30% 0px -65% 0px" });
    document.querySelectorAll("main section").forEach(function (s) { oss.observe(s); });
  }
})();
