# Documentation technique

## Installation et lancement

Prérequis : Node.js 24.16 ou plus récent et npm. À la racine, installer les dépendances avec `npm ci`.

| Commande | Résultat |
| --- | --- |
| `npm run demo` | Compile le Web, puis sert le site et l’API de démo sur le port 4100. |
| `npm run demo:api` | Démarre l’API de démo et crée les exemples à la première ouverture. |
| `npm start` | Démarre Metro pour Expo. |
| `npm run build:android` | Produit le bundle Android et les ressources Metro. |
| `npm run build:web` | Produit les fichiers du site dans `dist/`. |
| `npm test` | Lance les tests d’intégration avec Node et SQLite. |

Pour un téléphone, saisir par exemple `EXPO_PUBLIC_API_URL=http://192.168.1.20:4100` dans `.env.local` en remplaçant l’adresse par l’IP de la machine. Le serveur écoute sur le réseau local. Sur émulateur Android, on peut indiquer `http://10.0.2.2:4100`, ou utiliser `adb reverse tcp:4100 tcp:4100` avec `http://127.0.0.1:4100`. Sur le Web compilé, le navigateur utilise par défaut l’URL du site pour appeler l’API.

### Démarrer sans les données fictives

Dans PowerShell, définir `$env:STAFF_EMAIL` et `$env:STAFF_PASSWORD` avant le premier `npm run api`. Le mot de passe commerçant doit avoir au moins 12 caractères. Le serveur initialise le premier commerçant dans `data/pressing.sqlite`. Chaque client s’inscrit depuis l’application. La variable d’environnement `PRESSING_DB` permet de choisir un autre fichier SQLite. Réserver l’API HTTP au poste ou au réseau de démonstration. Un accès externe nécessite un hébergement HTTPS et sa propre configuration serveur.

## Parcours d’une commande

1. `App.js` déclare la pile de navigation et les onglets du commerçant. `src/store.js` restaure la session et expose les appels authentifiés.
2. `src/screens.js` lit les commandes et valide la saisie. `src/ui.js` définit les composants visuels réutilisés. `src/api.js` gère les appels REST, leurs délais et les erreurs réseau.
3. `server/app.mjs` valide le jeton, le rôle et les champs. Les montants sont stockés en centimes. SQLite enregistre les utilisateurs, les sessions et les commandes. Chaque étape indique le statut et sa date.
4. La clé d’envoi du brouillon permet de répéter une requête de création après une coupure sans créer de deuxième commande. Les changements de statut suivent la progression prévue et un même statut répété ne double pas l’historique.
5. Les tarifs sont définis dans `server/catalog.mjs`. Les quantités sont validées et le prix est recalculé côté serveur. Les lignes de prix sont enregistrées avec la commande. Si elle provient d’un rendez-vous confirmé, les écritures du dépôt et du rendez-vous font partie de la même transaction.
6. Les rendez-vous, les lignes de commande et les règlements utilisent des tables supplémentaires. Les commandes de la première version restent lisibles après l’ouverture de leur base.

### Modèles 3D, disponibilité et suivi

- Les maillages dans `src/garments/mesh.mjs` comportent des triangles, des normales et des couleurs. La vue Expo GL les affiche avec deux angles de rotation. `node scripts/export-garments.mjs` produit les fichiers GLB à partir de la même géométrie.
- Le propriétaire modifie les tarifs et leur visibilité dans `catalog_options`. Une nouvelle commande est recalculée côté serveur. Une commande déjà créée garde ses prix unitaires et une répétition avec la même clé renvoie ce dépôt.
- La capacité quotidienne est définie par demi-journée. Les rendez-vous confirmés ou convertis occupent une place. La confirmation vérifie la capacité dans la même requête SQLite que le changement de statut.
- SQLite crée les notifications au moment de l’écriture du dépôt, du changement de statut, de la réponse et du règlement. Elles sont privées et consultables dans l’application. Les anciens événements ne sont pas importés.
- Le bilan agrège les règlements enregistrés selon leur date et les dépôts selon leur date de création, en UTC. Le reste à encaisser est indépendant de la période.

### Stockage

| Donnée | Emplacement |
| --- | --- |
| Brouillon par compte commerçant | AsyncStorage sur l’appareil. |
| Jeton de session | SecureStore sur mobile. Session du navigateur pour la démo Web. |
| Comptes, sessions et commandes | SQLite côté serveur. Le serveur stocke des empreintes de jetons et des mots de passe dérivés avec un sel. |

La session expire après sept jours ou à la déconnexion quand le serveur est joignable. L’application peut se déconnecter localement lors d’une coupure du réseau.

## API REST

| Méthode et chemin | Accès | Rôle de la route |
| --- | --- | --- |
| GET /api/health | Public | Vérifier la disponibilité du serveur et le mode démo. |
| GET /api/catalog | Public | Obtenir le catalogue et les prix unitaires en centimes. |
| POST /api/estimates | Public | Calculer un total indicatif à partir de `selection`. |
| POST /api/auth/register | Public | Créer un compte client. |
| POST /api/auth/login | Public | Vérifier le compte et ouvrir une session. |
| GET /api/me | Connecté | Restituer le profil de la session. |
| POST /api/auth/logout | Connecté | Fermer la session côté serveur. |
| GET /api/orders | Connecté | Lister les commandes correspondant au rôle. |
| GET /api/orders/:id | Connecté | Ouvrir une commande. Un client doit en être propriétaire. |
| POST /api/orders | Commerçant | Créer un dépôt avec `email`, `due`, `requestId` et `selection` ou les champs libres `items` et `cents`. `appointmentId` est facultatif. |
| PATCH /api/orders/:id/status | Commerçant | Appliquer le prochain `status` numérique, de 0 à 3. |
| POST /api/orders/:id/payment | Commerçant | Enregistrer un règlement, avec `method` égal à `cash` ou `card`. |
| GET /api/appointments | Connecté | Lister les demandes du client ou les demandes de tous les clients pour le commerçant. |
| POST /api/appointments | Client | Proposer une `date`, un `slot` (`morning` ou `afternoon`) et une description `note`. |
| PATCH /api/appointments/:id | Connecté | Confirmer ou refuser côté commerçant, ou annuler côté client propriétaire. |
| GET /api/availability?date=AAAA-MM-JJ | Connecté | Afficher les places restantes par créneau. |
| GET /api/notifications | Client | Obtenir les derniers événements du compte et le nombre de non lus. |
| POST /api/notifications/read | Client | Marquer comme lus ses événements jusqu’à l’identifiant `through`. |
| GET /api/operations/report?days=7 | Propriétaire | Consulter le bilan sur 7, 30 ou 90 jours. |
| GET /api/operations/catalog | Propriétaire | Voir les articles, y compris ceux masqués. |
| PATCH /api/operations/catalog/:id | Propriétaire | Modifier `cents` et `active`. |
| GET /api/operations/capacity | Propriétaire | Lire les limites des créneaux. |
| PATCH /api/operations/capacity | Propriétaire | Modifier `morning` et `afternoon` de 0 à 30. |

Les routes authentifiées utilisent `Authorization: Bearer <jeton>`. Une réponse d’erreur JSON contient un champ `message`. Les codes principaux sont 400 (saisie incorrecte), 401 (session requise), 403 (rôle insuffisant), 404 (ressource introuvable) et 409 (conflit).

## Préparer une contribution

Prendre une tâche dans GitHub Issues, créer une branche, vérifier le parcours concerné, puis ouvrir une pull request. Inclure le cas vérifié et le résultat. Éviter le partage de `.env.local`, des bases SQLite et des identifiants personnels.
