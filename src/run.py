"""Esegue l'enumerazione completa, calcola i costi e scrive i risultati.

Uso:  python src/run.py
Output: data/results.json, data/sensitivita.csv, docs/data.js (per la pagina HTML)
"""
import csv
import json

from model import ROOT, carica_istanza, costo_scenario
from solver import scenario_a, scenario_b, lunghezza_giro, carico, km_tondi


def orari_consegna(giro, deposito, grafo, op):
    """Ora di fine consegna per ogni cliente (ore dalla partenza dal deposito)."""
    out, km, precedente = [], 0, deposito
    for i, c in enumerate(giro):
        km += grafo.peso(precedente, c)
        precedente = c
        out.append({"cliente": c, "fine_h": km / op["velocita_media_kmh"]
                    + (i + 1) * op["tempo_servizio_min"] / 60})
    return out


def dettaglio_giri(giri, deposito, domanda, grafo, op):
    out = []
    for g in giri:
        km = lunghezza_giro(grafo, deposito, g)
        guida = km / op["velocita_media_kmh"]
        servizio = len(g) * op["tempo_servizio_min"] / 60
        consegne = orari_consegna(g, deposito, grafo, op)
        out.append({
            "clienti": g,
            "km": km,
            "carico_kg": carico(g, domanda),
            "ore_guida": guida,
            "ore_servizio": servizio,
            "ore_totali": guida + servizio,          # con il rientro al deposito
            "consegne": consegne,
            "ultima_consegna_h": consegne[-1]["fine_h"],
        })
    return out


def valuta(sc, veicolo, prezzi):
    km = km_tondi(sum(g["km"] for g in sc["giri_dettaglio"]))
    ore = sum(g["ore_totali"] for g in sc["giri_dettaglio"])
    return costo_scenario(veicolo, km, len(sc["giri_dettaglio"]), prezzi, ore)


ETICHETTE = {
    "gasolio_l": "Prezzo gasolio (EUR/l)",
    "autista_ora": "Costo orario autista (EUR/h)",
    "noleggio_A": "Noleggio giornaliero veicolo grande (EUR)",
    "noleggio_B": "Noleggio giornaliero di ciascun furgone piccolo (EUR)",
}


def valore_base(inst, chiave):
    return {
        "gasolio_l": inst["prezzi"]["gasolio_l"],
        "autista_ora": inst["prezzi"]["autista_ora"],
        "noleggio_A": inst["veicoli"]["A"]["noleggio_giorno"],
        "noleggio_B": inst["veicoli"]["B"]["noleggio_giorno"],
    }[chiave]


def con_parametro(inst, chiave, v):
    """Veicoli e prezzi con un solo parametro cambiato (nuovi dizionari)."""
    A = dict(inst["veicoli"]["A"])
    B = dict(inst["veicoli"]["B"])
    prezzi = dict(inst["prezzi"])
    if chiave == "gasolio_l":
        prezzi["gasolio_l"] = v
    elif chiave == "autista_ora":
        prezzi["autista_ora"] = v
    elif chiave == "noleggio_A":
        A["noleggio_giorno"] = v
    elif chiave == "noleggio_B":
        B["noleggio_giorno"] = v
    return A, B, prezzi


def costi_con_parametro(inst, sc_a, sc_b, chiave, v):
    """(costo A, costo B) quando il parametro `chiave` vale v."""
    A, B, prezzi = con_parametro(inst, chiave, v)
    return valuta(sc_a, A, prezzi)["totale"], valuta(sc_b, B, prezzi)["totale"]


def differenza(inst, sc_a, sc_b, chiave, v):
    """Costo(B) - Costo(A) quando il parametro `chiave` vale v."""
    ca, cb = costi_con_parametro(inst, sc_a, sc_b, chiave, v)
    return cb - ca


def main():
    inst, dep, clienti, domanda, grafo = carica_istanza()
    op = inst["operativo"]
    A, B = inst["veicoli"]["A"], inst["veicoli"]["B"]

    ra = scenario_a(grafo, dep, clienti, domanda, A["capacita_kg"])
    rb = scenario_b(grafo, dep, clienti, domanda, B["capacita_kg"])
    ra["giri_dettaglio"] = dettaglio_giri(ra["giri"], dep, domanda, grafo, op)
    rb["giri_dettaglio"] = dettaglio_giri(rb["giri"], dep, domanda, grafo, op)

    # vincolo "servono entrambi i veicoli": la domanda totale supera la capacita' di uno solo
    assert sum(domanda.values()) > B["capacita_kg"], "scenario B non richiede due veicoli"
    assert sum(domanda.values()) <= A["capacita_kg"], "scenario A non basta un veicolo"

    for sc, v in ((ra, A), (rb, B)):
        sc["costi"] = valuta(sc, v, inst["prezzi"])
        sc["km_totali"] = km_tondi(sum(g["km"] for g in sc["giri_dettaglio"]))
        sc["ore_totali"] = sum(g["ore_totali"] for g in sc["giri_dettaglio"])
        # i giri partono insieme: contano il giro piu' lungo (rientro compreso) e
        # l'ultima consegna, che e' il dato rilevante per la merce deperibile
        sc["durata_massima_h"] = max(g["ore_totali"] for g in sc["giri_dettaglio"])
        sc["ultima_consegna_h"] = max(g["ultima_consegna_h"] for g in sc["giri_dettaglio"])

    # break-even per ciascun parametro (il costo e' lineare in ogni parametro)
    breakeven = {}
    for chiave, etichetta in ETICHETTE.items():
        base = valore_base(inst, chiave)
        y0 = differenza(inst, ra, rb, chiave, base)
        y1 = differenza(inst, ra, rb, chiave, base + 1)
        pendenza = y1 - y0
        x_star = base - y0 / pendenza if pendenza else None
        breakeven[chiave] = {
            "etichetta": etichetta, "base": base, "valore_pareggio": x_star,
            "pendenza_diff_per_unita": pendenza,
            "diff_a_base": y0,
        }

    # tabella di sensibilita' (uno-alla-volta) in CSV
    righe = []
    for chiave in ETICHETTE:
        base = valore_base(inst, chiave)
        for k in range(0, 21):
            v = base * (0.5 + 1.0 * k / 20)  # da -50% a +50%
            ca, cb = costi_con_parametro(inst, ra, rb, chiave, v)
            righe.append([chiave, round(v, 4), round(ca, 2), round(cb, 2),
                          round(cb - ca, 2), "A" if ca <= cb else "B"])
    with open(ROOT / "data" / "sensitivita.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["parametro", "valore", "costo_A", "costo_B", "B_meno_A", "piu_conveniente"])
        w.writerows(righe)

    nodi = grafo.nodi()
    distanze = {a: {b: grafo.peso(a, b) for b in nodi} for a in nodi}
    out = {
        "istanza": inst, "deposito": dep, "clienti": clienti,
        "distanze": distanze, "domanda_totale_kg": sum(domanda.values()),
        "scenario_A": ra, "scenario_B": rb, "breakeven": breakeven,
    }
    with open(ROOT / "data" / "results.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    with open(ROOT / "docs" / "data.js", "w", encoding="utf-8") as f:
        f.write("window.PW23_DATA = " + json.dumps(out, ensure_ascii=False) + ";\n")

    # riepilogo a terminale
    print(f"Domanda totale: {out['domanda_totale_kg']} kg  | cap. A: {A['capacita_kg']} kg  | cap. B: {B['capacita_kg']} kg x2")
    for nome, sc in (("A (1 veicolo)", ra), ("B (2 veicoli)", rb)):
        print(f"\nScenario {nome}: nodi visitati={sc['nodi_visitati']}, rami potati={sc['rami_potati']}, "
              f"tour valutati={sc['tour_valutati']}, ammissibili={sc['ammissibili']}")
        for g in sc["giri_dettaglio"]:
            print(f"  {dep} -> {' -> '.join(g['clienti'])} -> {dep}  {g['km']} km, {g['carico_kg']} kg, {g['ore_totali']:.2f} h")
        c = sc["costi"]
        print(f"  km tot={sc['km_totali']}  ore tot={sc['ore_totali']:.2f}  durata max={sc['durata_massima_h']:.2f} h  ultima consegna={sc['ultima_consegna_h']:.2f} h  COSTO={c['totale']:.2f} EUR")
    print("\nPareggio (B = A):")
    for k, b in breakeven.items():
        vp = b["valore_pareggio"]
        print(f"  {b['etichetta']}: base {b['base']} -> pareggio {vp:.2f}" if vp is not None else f"  {k}: nessun pareggio")


if __name__ == "__main__":
    main()
