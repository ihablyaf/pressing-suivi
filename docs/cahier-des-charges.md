# Cahier des charges

**Pressing Suivi — Projet de développement mobile**

## Besoin et objectif

Au comptoir d’un pressing, un dépôt correspond à un ensemble de vêtements, un prix et une date de retrait. Le client doit pouvoir retrouver ces informations et savoir quand ses vêtements sont prêts. Le commerçant doit pouvoir saisir un nouveau dépôt, retrouver la commande et en suivre l’avancement jusqu’à la remise des vêtements.

La première version couvre un seul pressing. Le parcours commence par un compte client et se termine par la confirmation du retrait.

## Utilisateurs et fonctions attendues

| Écran | Utilisateur | Fonction à vérifier |
| --- | --- | --- |
| Connexion et inscription | Client et commerçant | S’inscrire comme client, se connecter, afficher les erreurs et ouvrir l’espace correspondant au rôle. |
| Tableau de bord | Commerçant | Afficher les dépôts en cours, les commandes prêtes et les retraits prévus aujourd’hui. |
| Nouveau dépôt | Commerçant | Saisir l’e-mail du client, les vêtements, le prix et la date. Reprendre la saisie après fermeture. |
| Commandes | Commerçant | Rechercher, filtrer et passer à l’étape suivante. |
| Mes commandes | Client | Retrouver ses dépôts et filtrer les commandes en cours ou retirées. |
| Détail et suivi | Client | Consulter les vêtements, le prix, la date et les étapes déjà effectuées. |

Le prix est exprimé en euros. La date de retrait est indicative. Au comptoir, le commerçant associe le dépôt à un compte client existant grâce à son adresse e-mail. La commande progresse dans cet ordre : **Déposée → En traitement → Prête → Retirée**. Le paiement, les notifications et la gestion de plusieurs boutiques sont hors périmètre de cette version.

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

## Remise

Cahier des charges, dépôt GitHub, documentations utilisateur et technique, rapport de tests, fiche des contributions individuelles et soutenance de 10 à 15 minutes. Les comptes rendus restent dans le dépôt. Les noms, dates des réunions et contributions seront tirés du travail réel de l’équipe.

_Source de cadrage : « Projet de Développement Mobile avec React Native », consignes fournies par l’enseignant, sections 1 à 10._
