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

Les routes authentifiées utilisent `Authorization: Bearer <jeton>`. Une réponse d’erreur JSON contient un champ `message`. Les codes principaux sont 400 (saisie incorrecte), 401 (session requise), 403 (rôle insuffisant), 404 (ressource introuvable) et 409 (conflit).

## Préparer une contribution

Prendre une tâche dans GitHub Issues, créer une branche, vérifier le parcours concerné, puis ouvrir une pull request. Inclure le cas vérifié et le résultat. Éviter le partage de `.env.local`, des bases SQLite et des identifiants personnels.
