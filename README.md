# Pressing Suivi

Une application React Native en français pour suivre les vêtements déposés dans un pressing. Le commerçant enregistre le dépôt et fait avancer la commande. Le client retrouve les vêtements, le prix et la date de retrait depuis son compte.

## Démarrage rapide

Prérequis : Node.js 24.16 ou plus récent et npm. Depuis ce dossier :

```sh
npm ci
npm run demo
```

Ouvrir [localhost:4100](http://localhost:4100), puis choisir **Commerçant** ou **Client** dans la section de démonstration. Le même projet React Native tourne dans le navigateur et sur mobile. Pour la démo à deux, ouvrir une fenêtre privée pour le deuxième compte.

### Sur Android ou iOS

Dans un terminal, lancer `npm run demo:api`. Dans un autre, lancer `npm start`, puis ouvrir le projet avec une version d’Expo Go compatible avec le SDK 58. Le téléphone et l’ordinateur doivent être sur le même Wi-Fi. Si l’adresse automatique n’est pas joignable, définir `EXPO_PUBLIC_API_URL` dans `.env.local` avec l’IP locale de l’ordinateur et redémarrer Expo. Pour un émulateur Android, voir le [guide technique](docs/documentation-technique.md). [Documentation Expo](https://docs.expo.dev/tutorial/create-your-first-app/)

### Comptes de démonstration

| Espace | Adresse | Mot de passe |
| --- | --- | --- |
| Commerçant | camille@pressing.test | PressingDemo26! |
| Client | lina@pressing.test | PressingDemo26! |

Ces comptes et les premiers dépôts sont fictifs. La démo utilise `data/demo.sqlite`. Pour démarrer avec une base vide, suivre le guide technique.

## Livrables

- [Cahier des charges](docs/cahier-des-charges.md)
- [Guide utilisateur](docs/documentation-utilisateur.md)
- [Documentation technique](docs/documentation-technique.md)
- [Rapport de tests](docs/rapport-de-tests.md)
- [Organisation, contributions et comptes rendus](docs/suivi-equipe.md)
- [Présentation et déroulé de la démonstration](docs/soutenance.md)

`npm test` vérifie l’API et SQLite, et `npm run build:web` produit l’application Web dans `dist/`. GitHub Actions relance ces deux vérifications à chaque mise à jour.
