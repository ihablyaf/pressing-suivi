# Rapport de tests

## Bilan

Les tests d’intégration du serveur passent. Le parcours du dépôt au retrait a été vérifié dans deux sessions distinctes de Microsoft Edge à 360 px et 390 px de largeur. Le suivi côté client a été ouvert sur un émulateur Android après connexion à l’API de démonstration.

| Environnement | Vérification | Résultat |
| --- | --- | --- |
| Node.js 26.13, SQLite | `npm test` | 7 résultats au vert, dont 2 sous-tests de persistance. |
| Microsoft Edge via Playwright | Interface Web compilée, deux sessions séparées | Parcours complet réussi, sans débordement horizontal aux deux largeurs. |
| Android, émulateur API 37 avec Expo Go | Application React Native et API locale | Connexion client, liste, détail et déconnexion réussis. |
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

## Rejouer le parcours

1. Lancer `npm test`, puis `npm run demo`.
2. Ouvrir le mode commerçant et inscrire un nouveau client dans une fenêtre privée.
3. Saisir un dépôt, recharger et vérifier le brouillon. Tenter l’enregistrement avec une adresse inconnue, puis utiliser celle du client inscrit.
4. Enregistrer et relever la référence. Actualiser côté client, puis ouvrir la fiche.
5. Passer le dépôt à « En traitement », « Prête » puis « Retirée ». Actualiser côté client et vérifier l’historique.
6. Sur un appareil mobile avec Expo Go, rejouer la connexion, l’ouverture d’une commande et la déconnexion.

La démo utilise des données fictives. La vérification de l’interface mobile a été faite sur un émulateur Android. Les essais sur téléphones physiques restent à effectuer.
