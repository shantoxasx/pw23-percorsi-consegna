# PW-23 · Percorsi di consegna di un'impresa agroalimentare (Bari)

Project work di **Mahfujur Rahman**, matricola 0312500708.

Project Work, traccia 23, CdS Informatica per le Aziende Digitali (L-31).
Confronto economico tra **un veicolo frigo grande** (scenario A) e **due furgoni frigo piccoli** (scenario B)
per servire cinque clienti da un deposito a Bari, con enumerazione completa (TSP/VRP) in Python
e una pagina HTML interattiva.

## Struttura

| Percorso | Contenuto |
|---|---|
| `data/instance.json` | Istanza: deposito (Bari), 5 clienti, distanze, quantità, veicoli, prezzi |
| `src/grafo.py` | Grafo pesato non orientato con liste di adiacenza (`defaultdict(list)`, tuple vicino/peso) |
| `src/model.py` | Lettura dati (costruisce il grafo completo) e formula dei costi |
| `src/solver.py` | Backtracking ricorsivo con potatura sulla capacità: scenario A (un giro, 5! = 120 giri) e scenario B (assegnamento dei clienti a due furgoni, poi giro migliore di ciascuno) |
| `src/run.py` | Esegue tutto, calcola costi, punti di pareggio e scrive i risultati |
| `tests/test_solver.py` | 27 test (TC1-TC27): oracolo indipendente, classi di equivalenza, valori limite |
| `docs/casi_di_test.md` | Tabella dei casi di test, copertura (99%) e mutanti provati |
| `data/results.json`, `data/sensitivita.csv` | Risultati generati |
| `docs/` | Pagina web (`index.html`, `style.css`, `app.js`, `data.js`, `fonts/`) |

## Come eseguire

```bash
python src/run.py            # rigenera data/results.json, data/sensitivita.csv e docs/data.js
python tests/test_solver.py  # 27 test (oppure: pytest tests/)
```

Poi apri `docs/index.html` con un doppio clic (funziona anche senza server).

## La pagina web

Oltre ai grafi, ai dati e ai grafici richiesti dalla traccia, la pagina contiene:

- un racconto a scorrimento con una **gara animata** tra il camion e i due furgoni;
- il gioco **Batti l'algoritmo**, che confronta il giro scelto con tutti i 120 possibili;
- un **simulatore** con sei cursori e sei situazioni pronte. Il cursore "Quanto vale finire un'ora prima" e' un'ipotesi
  presente solo nella pagina: parte da zero, quindi i risultati iniziali sono quelli di `src/run.py`.
- una sezione **Test** con l'elenco dei 27 test, i mutanti, la copertura e una prova dal vivo: il browser rifa' i calcoli
  principali e li confronta con i risultati di Python (non sostituisce `tests/test_solver.py`).

## Pubblicare la pagina con GitHub Pages

Settings → Pages → Branch `main`, cartella `/docs`. Il link sarà del tipo
`https://<utente>.github.io/<repository>/`. Ricorda: il repository deve essere **pubblico**.

## Modello (sintesi)

- Percorso ottimo = quello con meno km totali (enumerazione completa con backtracking, nessuna euristica).
- Perche' non un algoritmo greedy o una ricerca locale: non garantiscono l'ottimo (Algoritmi 42, pp. 4-5; Fondamenti di IA 9, p. 6). Con 5 clienti i giri sono 5! = 120 (scenario A) e le bipartizioni sono 2^4 = 16 (scenario B): l'enumerazione e' fattibile; con 15 clienti i giri sarebbero oltre 10^12 (Algoritmi 6, p. 10).
- Costo giornaliero = noleggio + carburante + manutenzione + autisti + gruppo frigo.
  Ore di lavoro = km / velocità media + 20 minuti per cliente servito.
- Il costo è lineare in ogni prezzo, quindi i punti di pareggio sono calcolati esattamente.

## Dati e fonti

- **Distanze**: rilevate con Google Maps il 23 dicembre 2026 (per ogni coppia, la piu' corta tra le alternative in auto proposte).
  Per cambiarle si modifica `data/instance.json` e si rilancia `python src/run.py`: lo script controlla da solo che gli
  scenari restino validi (domanda totale > capacita' di un furgone piccolo e <= capacita' del veicolo grande).
- **Gasolio**: 2,13 EUR/l, prezzo medio nazionale self service del 20 dicembre 2026 (Ministero delle Imprese e del Made in Italy).
- **Autista**: 29,31 EUR/h, costo medio orario 2026, personale viaggiante senza discontinuita', livello E2
  (Ministero del Lavoro, decreto direttoriale 135 del 19 dicembre 2025).
- **Ipotesi**: quantita', capacita', noleggi, consumi, manutenzione, gruppo frigo, velocita' media e tempo di consegna.
- **Carattere della pagina**: Overpass, licenza SIL Open Font License (`docs/fonts/`), incluso nel repository.

## Dove e' stato insegnato ogni concetto (e cosa e' studio autonomo)

| Concetto nel progetto | Corso, docente, lezione (pagine del PDF) |
|---|---|
| Grafo completo, cammino e ciclo, grafo pesato | Algoritmi e strutture dati, Stefano D'Urso, lezione 30 (pp. 8-10); Algebra, teoria dei grafi (pp. 3-5, 9-10) |
| Grafo con liste di adiacenza in Python | Algoritmi, D'Urso, lezione 31 (pp. 12-14); lezione 37 Bellman-Ford (p. 9) |
| Backtracking ricorsivo con controllo del vincolo | Algoritmi, D'Urso, lezione 43 (pp. 4-16); Fondamenti di IA, Giuseppe De Pietro, lezione 15 |
| Complessita' fattoriale | Algoritmi, D'Urso, lezione 6 (p. 10); Fondamenti di IA, De Pietro, lezione 6 (p. 10) |
| Minimo di un insieme | Algoritmi, D'Urso, lezione 20 (p. 4) |
| Perche' non greedy / ricerca locale | Algoritmi, D'Urso, lezione 42 (pp. 4-5); Fondamenti di IA, De Pietro, lezione 9 (p. 6) |
| Test: oracolo, classi di equivalenza, valori limite, copertura, TDD | Ingegneria del software, Fabiano Pecorelli, lezioni 33-38 |
| Git e GitHub | Ingegneria del software, Pecorelli, lezioni 46 (pp. 9-10) e 44 |
| Fasi di lavoro, WBS, Gantt | Project management, Stefano Abbate, lezioni 13, 14, 16; Ingegneria del software, lezione 39 |

**Studio autonomo** (non presente nei PDF dei corsi letti): moduli `json`, `csv`, `pathlib` della libreria standard;
HTML, CSS, JavaScript e SVG della pagina web (in `docs/`); costi fissi e variabili e calcolo del pareggio
(il calcolo e' un'equazione lineare); GitHub Pages; raccolta delle distanze con Google Maps.
