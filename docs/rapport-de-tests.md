# Rapport de tests

## Bilan

Les tests d’intégration du serveur passent. La version avec catalogue 3D et pilotage a été vérifiée dans deux sessions Microsoft Edge à une largeur de 390 px. Le parcours va de la rotation du vêtement à la notification client et au bilan propriétaire.

| Environnement | Vérification | Résultat |
| --- | --- | --- |
| Node.js 26.13, SQLite | `npm test` | 13 résultats au vert, dont 2 sous-tests de persistance. |
| Microsoft Edge via Playwright | Interface Web compilée, deux sessions séparées | Rotation WebGL, estimation, capacité, dépôt, règlement, bilan et notifications vérifiés. |
| Android, émulateur API 37 avec Expo Go | Catalogue 3D dans l’application React Native | La chemise s’affiche et change d’orientation après activation du bouton de rotation. |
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
| Mise à jour du catalogue | Un nouveau prix s’affiche dans les estimations. Les dépôts déjà enregistrés gardent le prix précédent. | Conforme dans les tests API et dans le navigateur. |
| Capacité et confidentialité | Un créneau saturé refuse la confirmation. Chaque client ne peut lire et marquer que ses notifications. | Conforme dans les tests API. La fermeture d’un créneau et le marquage d’une notification ont été vérifiés dans le navigateur. |
| Bilan | Le règlement est compté sur la période choisie. L’accès client est refusé. | Conforme dans les tests API et dans le navigateur. |
| Modèles 3D | Les sept fichiers GLB correspondent aux maillages source. La rotation change la vue du vêtement. | Structure des exports vérifiée. Rotation vérifiée dans Microsoft Edge et sur émulateur Android. |

## Rejouer le parcours

1. Lancer `npm test`, puis `npm run demo`.
2. Utiliser les comptes du README pour se connecter dans deux fenêtres séparées. Vérifier le retour à l’accueil avec le logo.
3. Ouvrir un vêtement en 3D, le faire tourner et demander une estimation.
4. Modifier un tarif et fermer un créneau côté propriétaire. Confirmer un autre rendez-vous et créer le dépôt associé.
5. Enregistrer le règlement, ouvrir le bilan et vérifier les nouvelles notifications du compte client.
6. Sur un appareil mobile avec Expo Go, rejouer la connexion, l’ouverture d’une commande et la déconnexion.

La démo utilise des données fictives. La vérification de l’interface mobile a été faite sur un émulateur Android. Les essais sur téléphones physiques restent à effectuer.
