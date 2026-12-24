# PW-23: un camion o due furgoni?

Project work di **Mahfujur Rahman**, matricola 0312500708.
Traccia 23, Informatica per le Aziende Digitali (L-31).

Confronto tra **un veicolo frigo grande** (scenario A) e **due furgoni frigo piccoli** (scenario B) per consegnare
i prodotti di un'impresa agroalimentare simulata, da un deposito a Bari a cinque clienti nei comuni vicini.

## Vedere le soluzioni

**[Apri la pagina web](https://shantoxasx.github.io/pw23-percorsi-consegna/)**. La versione web include già tutto: non serve installare nulla.

La pagina contiene le soluzioni ottime calcolate dal programma Python, con i percorsi sul grafo, i costi
e come cambia la convenienza al variare dei prezzi.

| | Scenario A | Scenario B |
|---|---|---|
| Veicoli | 1 da 1200 kg | 2 da 700 kg |
| Distanza totale | 81,6 km | 100,5 km |
| Costo al giorno | **317,73 €** | 335,94 € |
| Fine dell'ultima consegna | 3 h 33 min | **1 h 56 min** |

## Struttura del repository

```text
data/    instance.json      dati di partenza: comuni, distanze, quantità, veicoli, prezzi
         results.json       risultati calcolati
         sensitivita.csv    costi al variare dei prezzi
src/     grafo.py           grafo pesato con liste di adiacenza
         model.py           lettura dei dati e calcolo dei costi
         solver.py          ricerca dei percorsi ottimi (enumerazione completa)
         run.py             avvia il calcolo e salva i risultati
tests/   test_solver.py     27 test
docs/    index.html, style.css, app.js, data.js    pagina web
         casi_di_test.md    descrizione dei test
PW23_programma_windows_final.zip    programma pronto per Windows
```

## Il codice

Il codice si può leggere direttamente qui nel repository. La parte centrale è
[`src/solver.py`](src/solver.py), con la ricerca dei percorsi ottimi.

## Provarlo sul proprio computer (facoltativo, Windows 64 bit)

1. Scaricare [`PW23_programma_windows_final.zip`](PW23_programma_windows_final.zip) (su GitHub: pulsante **Download raw file**).
2. Estrarre tutto lo zip.
3. Seguire le istruzioni nel file `LEGGIMI.txt`.

Python è già incluso nello zip.

## Fonti dei dati

- **Distanze:** Google Maps, 23 dicembre 2026.
- **Gasolio (2,13 €/l):** Ministero delle Imprese e del Made in Italy, media nazionale self service del 20 dicembre 2026.
- **Autista (29,31 €/h):** Ministero del Lavoro, decreto direttoriale 135 del 19 dicembre 2025, livello E2.
- **Ipotesi:** azienda, quantità, capacità, noleggi, consumi, manutenzione, gruppo frigo, velocità e tempo di consegna.
