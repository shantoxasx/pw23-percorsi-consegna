"""Grafo pesato non orientato con liste di adiacenza.

Impostazione ripresa da Algoritmi e strutture dati, lezione 31 (Grafo -
implementazione): classe con `defaultdict(list)` e tuple (vicino, peso).
Il grafo del progetto e' completo (lezione 30, p. 8): ogni coppia di nodi
e' collegata da un arco, il cui peso e' la distanza in km (funzione peso
w: E -> R, Algebra, dispensa "Introduzione alla teoria dei grafi").
"""
from collections import defaultdict


class GrafoPesatoNonOrientato:
    def __init__(self):
        self.adiacenti = defaultdict(list)   # nodo -> lista di (vicino, peso)

    def aggiungi_nodo(self, u):
        if u not in self.adiacenti:
            self.adiacenti[u] = []

    def aggiungi_arco(self, u, v, peso):
        """Arco non orientato: compare nelle liste di entrambi i nodi."""
        self.adiacenti[u].append((v, peso))
        self.adiacenti[v].append((u, peso))

    def nodi(self):
        return list(self.adiacenti)

    def grado(self, u):
        return len(self.adiacenti[u])

    def numero_archi(self):
        # somma dei gradi = 2|E| (Algebra, teoria dei grafi)
        return sum(self.grado(u) for u in self.adiacenti) // 2

    def peso(self, u, v):
        """Peso dell'arco {u, v}: scansione della lista di adiacenza di u."""
        if u == v:
            return 0
        for vicino, p in self.adiacenti[u]:
            if vicino == v:
                return p
        raise KeyError(f"arco {u}-{v} assente")

    def is_completo(self):
        n = len(self.adiacenti)
        return all(self.grado(u) == n - 1 for u in self.adiacenti)
