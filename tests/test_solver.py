"""Test del PW-23, impostati come nelle lezioni di Ingegneria del software.

- Oracolo (lezione 33): il risultato atteso viene da un calcolo indipendente,
  scritto qui con un'enumerazione diversa da quella del solver.
- Classi di equivalenza e valori limite (lezione 36): carico sotto, uguale e
  sopra la capacita'; capacita' 700 kg e 1200 kg.
- Copertura (lezione 37): vedi docs/casi_di_test.md.
- Esecuzione: `python tests/test_solver.py` oppure `pytest tests/`.
Ogni test ha un codice (TC1, TC2, ...) che compare nella tabella dei casi di test.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from grafo import GrafoPesatoNonOrientato
from model import carica_istanza, costo_scenario
from run import valuta, dettaglio_giri, differenza, orari_consegna, valore_base
from solver import (scenario_a, scenario_b, lunghezza_giro, carico, km_tondi,
                    giro_ammissibile, miglior_giro, nuove_statistiche)

inst, dep, cli, dom, grafo = carica_istanza()
A, B = inst["veicoli"]["A"], inst["veicoli"]["B"]


# ---------- oracolo indipendente (non usa il backtracking del solver) ----------
def permutazioni(lista):
    """Tutte le permutazioni, costruite per inserimento (lista di liste)."""
    if len(lista) <= 1:
        return [list(lista)]
    risultato = []
    for p in permutazioni(lista[1:]):
        for i in range(len(p) + 1):
            risultato.append(p[:i] + [lista[0]] + p[i:])
    return risultato


def oracolo_tsp(clienti, capacita):
    """Minimo su TUTTE le permutazioni, poi filtro sulla capacita'."""
    migliori = None
    for p in permutazioni(clienti):
        if carico(p, dom) > capacita:
            continue
        d = lunghezza_giro(grafo, dep, p)
        if migliori is None or d < migliori:
            migliori = d
    return migliori


def oracolo_vrp(capacita):
    """Minimo su tutte le bipartizioni (maschere di bit), TSP su ciascuna."""
    n = len(cli)
    migliori = None
    for maschera in range(2 ** n):
        s = [cli[i] for i in range(n) if maschera >> i & 1]
        t = [cli[i] for i in range(n) if not maschera >> i & 1]
        if carico(s, dom) > capacita or carico(t, dom) > capacita:
            continue
        d = km_tondi(oracolo_tsp(s, capacita) + oracolo_tsp(t, capacita))
        if migliori is None or d < migliori:
            migliori = d
    return migliori


# ---------- TC1-TC4: grafo (dati e struttura) ----------
def test_tc1_grafo_completo():
    assert grafo.is_completo()
    assert len(grafo.nodi()) == 6
    assert grafo.numero_archi() == 15            # n(n-1)/2
    assert all(grafo.grado(u) == 5 for u in grafo.nodi())


def test_tc2_distanze_simmetriche_e_diagonale():
    for a in grafo.nodi():
        assert grafo.peso(a, a) == 0
        for b in grafo.nodi():
            assert grafo.peso(a, b) == grafo.peso(b, a)


def test_tc3_distanze_triangolari():
    nodi = grafo.nodi()
    for a in nodi:
        for b in nodi:
            for c in nodi:
                assert grafo.peso(a, b) <= km_tondi(grafo.peso(a, c) + grafo.peso(c, b))


def test_tc4_arco_assente():
    g = GrafoPesatoNonOrientato()
    g.aggiungi_nodo("x")
    g.aggiungi_nodo("y")
    try:
        g.peso("x", "y")
    except KeyError:
        return
    raise AssertionError("atteso KeyError")


# ---------- TC5-TC8: vincolo di capacita' (classi di equivalenza, valori limite) ----------
def test_tc5_carico_sotto_capacita():
    assert giro_ammissibile(["Modugno", "Bitonto"], dom, 700)      # 550 < 700


def test_tc6_carico_uguale_alla_capacita():                         # valore limite
    assert giro_ammissibile(["Modugno", "Bitonto", "Giovinazzo"], dom, 750)  # 750 = 750


def test_tc7_carico_sopra_capacita():
    assert not giro_ammissibile(["Modugno", "Bitonto", "Giovinazzo"], dom, 700)  # 750 > 700
    assert not giro_ammissibile(["Modugno", "Bitonto", "Giovinazzo"], dom, 749)  # limite -1


def test_tc8_domanda_totale_e_capacita_dei_veicoli():
    totale = carico(cli, dom)
    assert totale == 1150
    assert totale > B["capacita_kg"]            # un furgone piccolo non basta
    assert totale <= A["capacita_kg"]           # il veicolo grande basta


# ---------- TC9-TC12: scenario A ----------
def test_tc9_a_soluzioni_complete_5_fattoriale():
    r = scenario_a(grafo, dep, cli, dom, A["capacita_kg"])
    assert r["tour_valutati"] == 120            # 5! giri, nessun ramo potato
    assert r["rami_potati"] == 0


def test_tc10_a_minimo_uguale_all_oracolo():
    r = scenario_a(grafo, dep, cli, dom, A["capacita_kg"])
    assert r["km"] == oracolo_tsp(cli, A["capacita_kg"]) == 81.6


def test_tc11_a_giro_valido():
    r = scenario_a(grafo, dep, cli, dom, A["capacita_kg"])
    assert len(r["giri"]) == 1
    assert sorted(r["giri"][0]) == sorted(cli)  # ogni cliente una sola volta
    assert lunghezza_giro(grafo, dep, r["giri"][0]) == r["km"]
    # l'ultima consegna finisce prima del rientro: 65,8 km di guida + 5 x 20 min
    ultima = orari_consegna(r["giri"][0], dep, grafo, inst["operativo"])[-1]
    assert abs(ultima["fine_h"] - (65.8 / 35 + 5 * 20 / 60)) < 1e-9


def test_tc12_a_nessuna_soluzione_se_capacita_troppo_bassa():
    assert scenario_a(grafo, dep, cli, dom, 1149) is None           # limite: 1150 > 1149
    assert scenario_a(grafo, dep, cli, dom, 100) is None            # sotto ogni domanda


# ---------- TC13-TC17: scenario B ----------
def test_tc13_b_minimo_uguale_all_oracolo():
    r = scenario_b(grafo, dep, cli, dom, B["capacita_kg"])
    assert r["km"] == oracolo_vrp(B["capacita_kg"]) == 100.5


def test_tc14_b_vincoli_dei_giri():
    r = scenario_b(grafo, dep, cli, dom, B["capacita_kg"])
    assert len(r["giri"]) == 2                  # servono entrambi i veicoli
    for g in r["giri"]:
        assert carico(g, dom) <= B["capacita_kg"]
    tutti = r["giri"][0] + r["giri"][1]
    assert sorted(tutti) == sorted(cli)         # tutti serviti, una volta sola


def test_tc15_b_la_potatura_riduce_la_ricerca():
    r = scenario_b(grafo, dep, cli, dom, B["capacita_kg"])
    assert r["rami_potati"] > 0
    # senza potatura: 2^4 assegnamenti (primo cliente fisso) = 16; ammissibili meno
    assert r["partizioni_ammissibili"] < 16


def test_tc16_b_con_capacita_grande_basta_un_veicolo():
    # con 1200 kg per veicolo il secondo giro puo' restare vuoto (km 0)
    r = scenario_b(grafo, dep, cli, dom, 1200)
    assert r["km"] <= 81.6


def test_tc17_b_nessuna_soluzione_se_capacita_troppo_bassa():
    assert scenario_b(grafo, dep, cli, dom, 100) is None
    assert scenario_b(grafo, dep, cli, dom, 574) is None            # 1150 > 2 x 574


# ---------- TC18-TC19: miglior_giro, casi limite ----------
def test_tc18_insieme_vuoto_di_clienti():
    km, giro = miglior_giro(grafo, dep, [], dom, 700, nuove_statistiche())
    assert km == 0 and giro == []


def test_tc19_un_solo_cliente():
    km, giro = miglior_giro(grafo, dep, ["Modugno"], dom, 700, nuove_statistiche())
    assert km == 21.6 and giro == ["Modugno"]   # Bari-Modugno-Bari = 10,8 + 10,8


# ---------- TC20-TC22: modello dei costi ----------
def test_tc20_costo_zero_km_zero_ore():
    c = costo_scenario(A, 0, 1, inst["prezzi"], 0)
    assert c["totale"] == A["noleggio_giorno"]  # resta il noleggio


def test_tc21_costo_scenario_a_atteso():
    # 81,6 km, 4,00 h: noleggio + gasolio + manutenzione + autista + gruppo frigo
    ore = 81.6 / 35 + 5 * 20 / 60
    atteso = 140 + 81.6 * 20 / 100 * 2.13 + 81.6 * 0.12 + ore * 29.31 + ore * 4.0
    c = costo_scenario(A, 81.6, 1, inst["prezzi"], ore)
    assert abs(c["totale"] - atteso) < 1e-9
    assert round(c["totale"], 2) == 317.73


def test_tc22_costo_lineare_nel_prezzo_del_gasolio():
    p1 = dict(inst["prezzi"], gasolio_l=1.0)
    p2 = dict(inst["prezzi"], gasolio_l=2.0)
    p3 = dict(inst["prezzi"], gasolio_l=3.0)
    c1, c2, c3 = (costo_scenario(A, 81.6, 1, p, 4.0)["totale"] for p in (p1, p2, p3))
    assert abs((c2 - c1) - (c3 - c2)) < 1e-9    # pendenza costante


# ---------- TC23-TC26: casi aggiunti dopo l'analisi della copertura e dei mutanti ----------
def test_tc23_carico_uguale_alla_capacita_e_accettato_dal_solver():
    # valore limite nel backtracking: 750 kg su 750 kg deve restare ammissibile
    trio = ["Modugno", "Bitonto", "Giovinazzo"]
    km, giro = miglior_giro(grafo, dep, trio, dom, 750, nuove_statistiche())
    assert km is not None and sorted(giro) == sorted(trio)
    km, giro = miglior_giro(grafo, dep, trio, dom, 749, nuove_statistiche())
    assert km is None


def test_tc24_b_nessuna_soluzione_specchio():
    # i due furgoni sono identici: 6 assegnamenti ammissibili, non 12
    r = scenario_b(grafo, dep, cli, dom, B["capacita_kg"])
    assert r["partizioni_ammissibili"] == 6
    # limite: con 750 kg il gruppo Modugno-Bitonto-Giovinazzo entra esatto nel furgone 1
    r = scenario_b(grafo, dep, cli, dom, 750)
    assert r["partizioni_ammissibili"] == 9


def test_tc25_giro_vuoto_ha_lunghezza_zero():
    assert lunghezza_giro(grafo, dep, []) == 0


def test_tc27_a_parita_di_km_resta_il_primo_giro_trovato():
    g = GrafoPesatoNonOrientato()
    g.aggiungi_nodo("d")                 # nodo gia' presente: non deve duplicarsi
    g.aggiungi_nodo("d")
    for u, v in (("d", "a"), ("d", "b"), ("a", "b")):
        g.aggiungi_arco(u, v, 5)
    d = {"a": 1, "b": 1}
    km, giro = miglior_giro(g, "d", ["a", "b"], d, 10, nuove_statistiche())
    assert km == 15 and giro == ["a", "b"]    # ["b","a"] ha la stessa lunghezza


def test_tc26_pareggio_del_noleggio_azzera_la_differenza():
    ra = scenario_a(grafo, dep, cli, dom, A["capacita_kg"])
    rb = scenario_b(grafo, dep, cli, dom, B["capacita_kg"])
    ra["giri_dettaglio"] = dettaglio_giri(ra["giri"], dep, dom, grafo, inst["operativo"])
    rb["giri_dettaglio"] = dettaglio_giri(rb["giri"], dep, dom, grafo, inst["operativo"])
    base = valore_base(inst, "noleggio_A")
    y0 = differenza(inst, ra, rb, "noleggio_A", base)
    y1 = differenza(inst, ra, rb, "noleggio_A", base + 1)
    x_star = base - y0 / (y1 - y0)
    assert abs(differenza(inst, ra, rb, "noleggio_A", x_star)) < 1e-9
    assert round(x_star, 2) == 158.21
    assert round(valuta(ra, A, inst["prezzi"])["totale"], 2) == 317.73


if __name__ == "__main__":
    n = 0
    for nome, f in list(globals().items()):
        if nome.startswith("test_"):
            f()
            n += 1
            print("OK", nome)
    print(f"{n} test superati")
