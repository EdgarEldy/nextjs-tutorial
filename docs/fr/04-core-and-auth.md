# Coeur, authentification et RBAC

La branche coeur fournit les instances Axios, le mapping d'erreurs, l'etat
d'authentification, les gardes, la mise en page, le theme et les routes publiques.

Les endpoints GET publics utilisent `publicApi`. Les mutations protegees utilisent `api`.

Les routes administrateur utilisent `ProtectedRoute`, `RoleRoute` et `HasRole`. Les
revendications du JWT fournissent les roles et les permissions ; une session restauree ou
malformee est traitee comme non authentifiee.

L'administration des utilisateurs, des roles et des permissions est disponible pour les
sessions ADMIN, sous reserve de l'autorisation du backend. Les gardes cote frontend ne sont
que des aides de presentation.
