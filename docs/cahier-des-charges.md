# Cahier des charges

**Pressing Suivi — Projet de développement mobile**

## Besoin et objectif

Au comptoir d’un pressing, un dépôt correspond à un ensemble de vêtements, un prix et une date de retrait. Le client doit pouvoir retrouver ces informations et savoir quand ses vêtements sont prêts. Le commerçant doit pouvoir saisir un nouveau dépôt, retrouver la commande et en suivre l’avancement jusqu’à la remise des vêtements.

L’application couvre un seul pressing. Le client peut consulter les tarifs avant de créer un compte ou de demander un créneau. Le commerçant reprend une demande confirmée à l’arrivée des vêtements et enregistre les opérations jusqu’au retrait.

## Utilisateurs et fonctions attendues

| Écran | Utilisateur | Fonction à vérifier |
| --- | --- | --- |
| Accueil | Visiteur | Accéder à la connexion, à l’inscription et aux tarifs. Le logo revient à l’accueil dans chaque espace. |
| Connexion et inscription | Client et commerçant | S’inscrire comme client, se connecter, afficher les erreurs et ouvrir l’espace correspondant au rôle. |
| Tarifs | Visiteur et client | Consulter les prix par vêtement. |
| Tableau de bord | Commerçant | Consulter les commandes du jour, les demandes et le total à encaisser. |
| Nouveau dépôt | Commerçant | Associer le client et, s’il y en a une, sa demande confirmée. Choisir des quantités au catalogue ou saisir un prix particulier. |
| Commandes | Commerçant | Rechercher, filtrer, avancer le statut et enregistrer un règlement reçu. |
| Mes commandes | Client | Retrouver ses dépôts et filtrer les commandes en cours ou retirées. |
| Détail et suivi | Client | Consulter les articles, l’avancement et le règlement. |
| Demandes de dépôt et rendez-vous | Client et commerçant | Proposer ou annuler un créneau, le confirmer ou le refuser, puis le lier à un dépôt. |

Le prix est exprimé en euros. La date de retrait est indicative. Au comptoir, le commerçant associe le dépôt à un compte client existant grâce à son adresse e-mail. La commande progresse de **Déposée** à **Retirée**, en passant par **En traitement** et **Prête**. Le règlement se fait au comptoir et le commerçant l’enregistre dans l’application. Le paiement en ligne, les notifications et la gestion de plusieurs boutiques sont hors périmètre.

## Contraintes de réalisation

- Application mobile en React Native et JavaScript, avec des composants fonctionnels et React Navigation.
- Gestion de l’état avec React Context pour la session et les hooks React pour le chargement, les formulaires et les filtres.
- API REST consommée par l’application. Le serveur conserve les dépôts dans SQLite et contrôle les droits. Le brouillon et la session mobile utilisent le stockage de l’appareil.
- Interface lisible sur un écran de téléphone, avec des boutons identifiés, des libellés en français et des messages en cas de saisie invalide ou de problème réseau.
- Dépôt GitHub, suivi des tâches, commits individuels réguliers, réunions de suivi et comptes rendus. L’équipe désigne un responsable de coordination. La consigne prévoit quatre à cinq membres. Une équipe de six doit faire valider sa taille.

## Critères de recette

1. Un client peut créer un compte, se connecter et commencer sans commande.
2. Le commerçant peut créer un dépôt lié à ce client. La commande apparaît côté client après actualisation.
3. Un autre client ne peut pas ouvrir la commande.
4. Le commerçant peut aller jusqu’à « Retirée ». Le détail affiche les étapes et leur date.
5. Un formulaire est récupérable après fermeture de l’application. Un e-mail inconnu ou une erreur réseau déclenche un message visible.
6. Une commande reste disponible après redémarrage du serveur.
7. Un client peut proposer puis annuler un créneau. Le commerçant peut confirmer une demande et créer un seul dépôt associé.
8. Le serveur calcule le total des lignes au catalogue. Le client peut vérifier ce détail et retrouver le règlement enregistré.

## Remise

Cahier des charges, dépôt GitHub, documentations utilisateur et technique, rapport de tests, fiche des contributions individuelles et soutenance de 10 à 15 minutes. Les comptes rendus restent dans le dépôt. Les noms, dates des réunions et contributions seront tirés du travail réel de l’équipe.

_Source de cadrage : « Projet de Développement Mobile avec React Native », consignes fournies par l’enseignant, sections 1 à 10._
