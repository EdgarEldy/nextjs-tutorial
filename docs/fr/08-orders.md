# Commandes

Les commandes fournissent des resultats pagines a plat, des filtres client et produit
limites a la page, le detail, le panier, le paiement et les mises a jour de statut.

La creation ajoute des articles au panier avant le paiement avec `POST /orders` et sans
corps de requete. Le total du panier est etiquete comme une estimation. Le total de la
commande enregistree provient toujours du `total_amount` du serveur, jamais du total
propre au panier.
