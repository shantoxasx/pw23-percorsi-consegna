"""Enumerazione completa con backtracking per TSP e VRP (deposito + 5 clienti).

Nessuna euristica e nessun solutore esterno. Si costruisce ogni giro un
cliente alla volta con una funzione ricorsiva (Algoritmi e strutture dati,
lezione 43 Backtracking: scelta, ricorsione, controllo del vincolo come
`is_safe`). Un ramo viene abbandonato (potato) appena il carico supera la
capacita' del veicolo, senza generare i giri che ne derivano.
"""


def km_tondi(km):
    """Le distanze hanno un decimale: si toglie l'errore dei numeri in virgola
    mobile, cosi' due giri di pari lunghezza risultano davvero uguali."""
    return round(km, 1)


def lunghezza_giro(grafo, deposito, giro):
    """Distanza di un giro chiuso deposito -> clienti -> deposito."""
    if not giro:
        return 0
    totale = grafo.peso(deposito, giro[0])
    for i in range(len(giro) - 1):
        totale += grafo.peso(giro[i], giro[i + 1])
    return km_tondi(totale + grafo.peso(giro[-1], deposito))


def carico(giro, domanda):
    totale = 0
    for c in giro:
        totale += domanda[c]
    return totale


def giro_ammissibile(giro, domanda, capacita):
    """Vincolo di capacita': il carico del giro non supera la capacita'."""
    return carico(giro, domanda) <= capacita


def miglior_giro(grafo, deposito, clienti, domanda, capacita, stats):
    """TSP con capacita' su un insieme di clienti: backtracking ricorsivo.

    Restituisce (km, giro) del giro piu' corto, oppure (None, None) se
    nessun giro rispetta la capacita'. A parita' di km resta il primo
    trovato (minimo con confronto stretto, come MINIMUM(S) di Algoritmi 20).
    """
    n = len(clienti)
    migliore = {"km": None, "giro": None}

    def esplora(giro, carico_corrente, km_corrente):
        stats["nodi_visitati"] += 1
        if len(giro) == n:                      # soluzione completa
            totale = km_corrente
            if n > 0:
                totale = km_tondi(totale + grafo.peso(giro[-1], deposito))
            stats["tour_valutati"] += 1
            if migliore["km"] is None or totale < migliore["km"]:
                migliore["km"] = totale
                migliore["giro"] = list(giro)
            return
        for c in clienti:
            if c in giro:
                continue
            if carico_corrente + domanda[c] > capacita:   # is_safe: falso
                stats["rami_potati"] += 1
                continue
            precedente = giro[-1] if giro else deposito
            giro.append(c)                                # scelta
            esplora(giro, carico_corrente + domanda[c],
                    km_corrente + grafo.peso(precedente, c))
            giro.pop()                                    # annulla la scelta

    esplora([], 0, 0)
    return migliore["km"], migliore["giro"]


def nuove_statistiche():
    return {"nodi_visitati": 0, "rami_potati": 0, "tour_valutati": 0}


def scenario_a(grafo, deposito, clienti, domanda, capacita):
    """Scenario A: un solo veicolo, un solo giro su tutti i clienti."""
    stats = nuove_statistiche()
    km, giro = miglior_giro(grafo, deposito, clienti, domanda, capacita, stats)
    if km is None:
        return None
    return {"km": km, "giri": [giro], "ammissibili": stats["tour_valutati"], **stats}


def scenario_b(grafo, deposito, clienti, domanda, capacita):
    """Scenario B: due veicoli identici, ogni cliente a uno dei due.

    Prima si sceglie, cliente per cliente, il veicolo (backtracking con
    controllo di capacita' su entrambi). Il primo cliente va sempre al
    veicolo 1: i due veicoli sono identici, quindi le soluzioni scambiate
    sarebbero la stessa soluzione. Per ogni assegnamento ammissibile il
    giro migliore di ciascun veicolo si trova con `miglior_giro`; i due
    giri sono indipendenti, quindi il costo e' la somma dei due minimi.
    """
    stats = nuove_statistiche()
    stats["partizioni_ammissibili"] = 0
    migliore = {"km": None, "giri": None}
    n = len(clienti)

    def assegna(i, g1, g2, c1, c2):
        stats["nodi_visitati"] += 1
        if i == n:
            stats["partizioni_ammissibili"] += 1
            km1, r1 = miglior_giro(grafo, deposito, g1, domanda, capacita, stats)
            km2, r2 = miglior_giro(grafo, deposito, g2, domanda, capacita, stats)
            if km1 is None or km2 is None:
                return
            totale = km_tondi(km1 + km2)
            if migliore["km"] is None or totale < migliore["km"]:
                migliore["km"] = totale
                migliore["giri"] = [r for r in (r1, r2) if r]
            return
        c = clienti[i]
        if c1 + domanda[c] <= capacita:                 # veicolo 1
            g1.append(c)
            assegna(i + 1, g1, g2, c1 + domanda[c], c2)
            g1.pop()
        else:
            stats["rami_potati"] += 1
        if i > 0:                                       # il primo cliente non va al veicolo 2
            if c2 + domanda[c] <= capacita:             # veicolo 2
                g2.append(c)
                assegna(i + 1, g1, g2, c1, c2 + domanda[c])
                g2.pop()
            else:
                stats["rami_potati"] += 1

    assegna(0, [], [], 0, 0)
    if migliore["km"] is None:
        return None
    return {"km": migliore["km"], "giri": migliore["giri"],
            "ammissibili": stats["partizioni_ammissibili"], **stats}
