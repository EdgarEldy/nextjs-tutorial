# Categories

Les categories fournissent la liste paginee, le detail avec les produits renseignes, et les
operations CRUD administrateur.

Les lectures utilisent `publicApi`. Les mutations utilisent `api`.

Une recherche de categorie en 404 affiche un etat vide dedie plutot qu'une erreur
generique. Un rejet de suppression en 422 (la categorie a encore des produits) est affiche
en ligne et la ligne reste visible.
