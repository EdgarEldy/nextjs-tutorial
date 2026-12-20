# Clients

Les clients fournissent la recherche paginee par nom, le detail, l'historique des lignes
de commande et les operations CRUD administrateur.

Chaque endpoint client utilise `api`. Le formulaire valide le nom, le telephone (format
international), l'email et l'adresse ; un 422 d'email en double garde le dialogue ouvert.
