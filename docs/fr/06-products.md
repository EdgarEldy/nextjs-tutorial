# Produits

Les produits fournissent des filtres categorie/nom/prix, des donnees paginees, le detail,
les images et les operations CRUD administrateur.

Les filtres vides sont omis de la requete. Les prix utilisent `formatMoney`. Une mise a
jour concurrente en 409 garde le dialogue ouvert et propose une action Recharger plutot
que d'ecraser silencieusement les donnees.
