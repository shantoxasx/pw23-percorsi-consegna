# Casi di test (PW-23)

Impostazione: Ingegneria del software, prof. Fabiano Pecorelli, lezioni 33 (oracolo, test case, test suite),
34 (unit test), 35 (specifica dei casi di test), 36 (classi di equivalenza, valori limite),
37 (copertura e mutation testing), 38 (test-driven development).
I test sono in `tests/test_solver.py`; ogni funzione `test_tcN_...` e' il caso TCN.

| Codice | Unita' | Classe di equivalenza / valore limite | Ingresso | Risultato atteso (oracolo) |
|---|---|---|---|---|
| TC1 | grafo | grafo completo | 6 nodi del progetto | 15 archi = n(n-1)/2, grado 5 per ogni nodo |
| TC2 | grafo | simmetria, diagonale | ogni coppia | w(a,b) = w(b,a); w(a,a) = 0 |
| TC3 | dati | disuguaglianza triangolare | ogni terna di nodi | w(a,b) <= w(a,c) + w(c,b) |
| TC4 | grafo | arco assente | due nodi senza arco | KeyError |
| TC5 | capacita' | carico sotto la capacita' | Modugno + Bitonto (550 kg), cap. 700 | ammissibile |
| TC6 | capacita' | **limite**: carico = capacita' | 750 kg, cap. 750 | ammissibile |
| TC7 | capacita' | carico sopra la capacita' | 750 kg con cap. 700 e 749 | non ammissibile |
| TC8 | dati | domanda totale tra le due capacita' | 1150 kg | > 700 e <= 1200 |
| TC9 | scenario A | numero di soluzioni | 5 clienti, cap. 1200 | 120 giri valutati (5!), 0 rami potati |
| TC10 | scenario A | oracolo | minimo su tutte le permutazioni | 81,6 km |
| TC11 | scenario A | giro valido | giro trovato | ogni cliente una volta, km coerenti, ultima consegna prima del rientro |
| TC12 | scenario A | nessuna soluzione | cap. 1149 (limite) e 100 | None |
| TC13 | scenario B | oracolo | minimo su tutte le bipartizioni | 100,5 km |
| TC14 | scenario B | vincoli | giri trovati | 2 giri, carico <= 700, tutti serviti una volta |
| TC15 | scenario B | potatura | cap. 700 | rami potati > 0, meno di 16 assegnamenti ammissibili |
| TC16 | scenario B | capacita' grande | cap. 1200 | un giro puo' restare vuoto, km <= 81,6 |
| TC17 | scenario B | nessuna soluzione | cap. 100 e 574 (limite: 1150 > 2 x 574) | None |
| TC18 | miglior_giro | insieme vuoto | nessun cliente | 0 km, giro vuoto |
| TC19 | miglior_giro | un solo cliente | Modugno | 21,6 km |
| TC20 | costi | caso nullo | 0 km, 0 ore | solo il noleggio |
| TC21 | costi | valore atteso | 81,6 km, 4,00 h | 317,73 EUR |
| TC22 | costi | linearita' | gasolio 1, 2, 3 EUR/l | differenze uguali |
| TC23 | miglior_giro | **limite** nel backtracking | 750 kg con cap. 750 e 749 | ammissibile / None |
| TC24 | scenario B | niente soluzioni specchio, **limite** nel furgone 1 | cap. 700 e 750 | 6 assegnamenti (non 12) e 9 |
| TC25 | lunghezza_giro | giro vuoto | [] | 0 |
| TC26 | run | punto di pareggio | noleggio veicolo grande | differenza nulla a 158,21 EUR |
| TC27 | miglior_giro | parita' di km | due giri equivalenti | resta il primo trovato |

TC23-TC27 sono stati aggiunti dopo aver misurato la copertura e provato a introdurre errori nel codice
(vedi sotto).

## Copertura (lezione 37)

Misurata con `coverage` (istruzioni e rami), eseguendo i test e poi `src/run.py`:

| File | Copertura istruzioni + rami |
|---|---|
| `src/grafo.py` | 100% |
| `src/model.py` | 100% |
| `src/run.py` | 99% |
| `src/solver.py` | 98% (una riga di difesa non raggiungibile: `if km1 is None or km2 is None`) |
| **Totale** | **99%** |

## Mutanti provati a mano (lezione 37, mutation testing)

Ho cambiato una riga alla volta in `solver.py` e ho eseguito i test. Prima colonna: cosa e' successo con i primi 22 test (TC1-TC22);
"non provato" = il mutante e' stato provato solo dopo aver aggiunto TC23-TC27. Ultima colonna: i test che falliscono ora.

| Modifica | Con TC1-TC22 | Test che falliscono ora |
|---|---|---|
| `>` diventa `>=` nel controllo di capacita' di `miglior_giro` | sopravvissuto | TC23 |
| il primo cliente puo' andare anche al veicolo 2 (soluzioni specchio) | sopravvissuto | TC24 |
| `<=` diventa `<` nel controllo del veicolo 1 | non provato | TC24 |
| `<` diventa `<=` nel confronto del minimo | sopravvissuto | TC11, TC27 |
| manca il ritorno al deposito nei km del giro | non provato | TC10, TC11, TC13, TC19, TC27 |
| soglia di capacita' +100 kg | ucciso | TC12, TC23 |

Il mutante "`<` diventa `<=`" non cambia i km minimi, solo quale tra due giri di pari lunghezza viene scelto: per questo serviva un test
specifico sulla parita' (TC27).

## Sviluppo guidato dai test (lezione 38)

TC1-TC22 sono stati scritti dopo il codice del solver: non sono sviluppo guidato dai test e nella relazione va dichiarato.
TC23-TC27 sono nati dall'analisi dei mutanti sopravvissuti: ogni test e' stato scritto per far fallire il codice modificato
(rosso) e passa sul codice corretto (verde), ma l'idea e' venuta dopo il codice, non prima.
