"""Modello dati e costi per il PW-23 (enumerazione completa TSP/VRP)."""
import json
from pathlib import Path

from grafo import GrafoPesatoNonOrientato

ROOT = Path(__file__).resolve().parent.parent


def carica_istanza(path=None):
    path = Path(path) if path else ROOT / "data" / "instance.json"
    with open(path, encoding="utf-8") as f:
        inst = json.load(f)
    nodi = [n["id"] for n in inst["nodi"]]
    deposito = next(n["id"] for n in inst["nodi"] if n["tipo"] == "deposito")
    clienti = [n["id"] for n in inst["nodi"] if n["tipo"] == "cliente"]
    domanda = {n["id"]: n["domanda_kg"] for n in inst["nodi"]}
    grafo = GrafoPesatoNonOrientato()       # grafo completo: 6 nodi, 15 archi
    for a in nodi:
        grafo.aggiungi_nodo(a)
    for a, riga in inst["distanze_km"].items():
        for b, d in riga.items():
            grafo.aggiungi_arco(a, b, d)
    return inst, deposito, clienti, domanda, grafo


def costo_scenario(veicolo, km, n_giri, prezzi, ore_totali):
    """Costo totale giornaliero di uno scenario (funzione lineare dei prezzi).

    veicolo: dict dei parametri del veicolo
    km: km totali (somma di tutti i giri)
    n_giri: veicoli effettivamente usati (un autista per veicolo).
    ore_totali: somma delle durate dei giri (guida + servizio): ore pagate
                agli autisti e ore di funzionamento del gruppo frigo.
    """
    noleggio = n_giri * veicolo["noleggio_giorno"]
    carburante = km * veicolo["consumo_l_100km"] / 100 * prezzi["gasolio_l"]
    manutenzione = km * veicolo["manutenzione_km"]
    autisti = ore_totali * prezzi["autista_ora"]
    frigo = ore_totali * veicolo["gruppo_frigo_ora"]
    return {
        "noleggio": noleggio,
        "carburante": carburante,
        "manutenzione": manutenzione,
        "autisti": autisti,
        "frigo": frigo,
        "totale": noleggio + carburante + manutenzione + autisti + frigo,
    }
