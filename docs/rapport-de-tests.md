# Rapport de tests

## Bilan

Les tests d’intégration du serveur passent. La nouvelle version a été vérifiée entre deux sessions distinctes de Microsoft Edge, avec un écran client de 360 px et un écran commerçant de 1 360 px. Le parcours couvre la demande de créneau, le total calculé, le brouillon, le dépôt et le règlement. Le parcours du dépôt au retrait et le suivi sur émulateur Android avaient été vérifiés sur la première version.

| Environnement | Vérification | Résultat |
| --- | --- | --- |
| Node.js 26.13, SQLite | `npm test` | 10 résultats au vert, dont 2 sous-tests de persistance. |
| Microsoft Edge via Playwright | Interface Web compilée, deux sessions séparées | Accueil, rendez-vous, brouillon, commande et règlement réussis, sans débordement horizontal sur le client. |
| Android, émulateur API 37 avec Expo Go | Application React Native et API locale | Connexion client, liste, détail et déconnexion réussis en première version. |
| iOS | Exécution sur appareil ou simulateur | À vérifier lors d’une recette sur un appareil iOS. |

## Cas vérifiés

| Cas | Attendu | Observation |
| --- | --- | --- |
| Inscription et session | Un compte inscrit reçoit le rôle client. Un doublon, un mot de passe incorrect et l’utilisation d’une session fermée sont refusés. | Conforme dans les tests API. Le navigateur a aussi affiché le message de connexion incorrecte. |
| Droits d’accès | Le commerçant crée un dépôt. Le client propriétaire le consulte. Un autre client ne peut pas l’ouvrir. | Conforme dans les tests API. |
| Formulaire | Une date invalide, un prix négatif, un libellé vide et un client inconnu sont refusés. | Conforme dans les tests API. Le message client inconnu a aussi été vérifié dans le navigateur. |
| Brouillon | Les vêtements et le prix sont repris après rechargement. | Conforme dans le navigateur. |
| Nouvel envoi | Deux envois avec la même clé et les mêmes champs pointent vers la même commande. | Conforme dans les tests API. |
| Suivi | Les étapes arrivent dans l’ordre. Un rejeu ne duplique pas l’historique. | Conforme dans l’API et lors du parcours marchand-client jusqu’à « Retirée » dans le navigateur. |
| Redémarrage | La base démarre sans commande hors démo et conserve un dépôt après réouverture. | Conforme dans les tests API. |
| Catalogue | Le prix est vérifié par le serveur. Une quantité incorrecte ou un article inconnu sont refusés. | Conforme dans les tests API. La démo calcule 19,50 € pour une chemise et un manteau. |
| Rendez-vous | Le commerçant confirme la demande, puis crée un seul dépôt lié. Le client propriétaire peut annuler avant le dépôt. | Conforme dans les tests API. Le parcours demande, confirmation et création du dépôt a aussi été vérifié dans le navigateur. |
| Règlement | Seul le commerçant enregistre le règlement. Une nouvelle tentative ne crée pas de doublon. Le client retrouve l’information. | Conforme dans les tests API et dans le navigateur. |

## Rejouer le parcours

1. Lancer `npm test`, puis `npm run demo`.
2. Utiliser les comptes du README pour se connecter dans deux fenêtres séparées. Vérifier le retour à l’accueil avec le logo.
3. Demander un rendez-vous côté client et le confirmer côté commerçant. Préparer le dépôt et l’associer à la demande.
4. Sélectionner une chemise et un manteau. Recharger, vérifier le brouillon et le total, puis enregistrer.
5. Saisir un règlement reçu au comptoir. Actualiser les rendez-vous côté client et ouvrir la commande associée pour vérifier le règlement.
6. Sur un appareil mobile avec Expo Go, rejouer la connexion, l’ouverture d’une commande et la déconnexion.

La démo utilise des données fictives. La vérification de l’interface mobile a été faite sur un émulateur Android. Les essais sur téléphones physiques restent à effectuer.
