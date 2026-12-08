# 🐺 Loup-Garou — jeux de soirée sur téléphone

## ▶️ Jouer

| Jeu | Lien |
| --- | --- |
| 🐺 **Loup-Garou** | **https://erosh713.github.io/Loup-Garou/** |
| 🌍 **Pays-Ville** (Petit Bac) | **https://erosh713.github.io/Loup-Garou/pays-ville.html** |

Rien à installer : ouvre le lien dans le navigateur de ton téléphone.

## 🐺 Loup-Garou : comment ça marche

1. **Le meneur** ouvre le lien et appuie sur « Créer une nouvelle partie ».
2. **Les joueurs** scannent le QR code (appuie dessus pour l'agrandir) ou entrent le code à 4 caractères, puis leur prénom.
3. Le meneur règle la composition (proposée automatiquement selon le nombre de joueurs) et distribue les rôles.
4. Chaque joueur maintient l'écran appuyé pour voir son rôle en secret.

### Fonctionnalités
- Rôles : Loup-Garou, Voyante, Sorcière, Chasseur, Cupidon, Petite Fille, Salvateur, Ancien, Idiot du village, Corbeau, Villageois, et le titre de Maire
- Bouton ⓘ pour expliquer chaque rôle
- Guide des nuits pour le meneur (ordre des réveils)
- Minuteur du débat affiché sur tous les téléphones
- Vote anonyme, annulable, confirmé par le meneur ; élection du Maire (voix double, tranche les égalités, successeur)
- Annonce des morts avec prénom et rôle, tir du Chasseur sur son téléphone
- Notification « Vous avez gagné / Vous avez perdu » selon le camp
- Règle de victoire officielle ou simplifiée
- Retardataires acceptés en cours de partie
- Mode test : joueurs fictifs et aperçu de l'écran d'un joueur

### Organisation des fichiers
| Fichier | Contenu |
| --- | --- |
| `index.html` | La page : structure, décor et chargement des fichiers ci-dessous |
| `css/style.css` | Tout le style : craie, boutons, cartes, décor animé, vue du village |
| `js/base.js` | Rôles, outils, chiffrement, connexion au relais, écran d'accueil |
| `js/decor.js` | Ciel, lune, nuages, village vu de haut, intro, ambiance nuit/jour |
| `js/meneur.js` | Écran et logique du meneur : salon, nuits, minuteur, votes, morts, victoire |
| `js/joueur.js` | Écran du joueur : connexion, carte du rôle, vote, notifications |
| `js/village.js` | Vue du village des joueurs : bouton Village, croix sur les maisons des morts |
| `js/demarrage.js` | Démarrage de l'application, reconnexion |
| `lib/` | Bibliothèques MQTT et QR code |

Les scripts sont chargés dans cet ordre et partagent les mêmes variables (pas de modules).
**Après une modification d'un fichier CSS ou JS**, change le numéro `?v=…` dans `index.html` (par exemple la date du jour) : sinon certains téléphones peuvent garder l'ancienne version en cache.

### Technique
- Site statique (HTML, CSS, JavaScript), sans serveur à gérer, hébergé sur GitHub Pages
- Connexion via un relais de messages MQTT public (EMQX, HiveMQ, Mosquitto en secours)
- Messages chiffrés de bout en bout entre chaque joueur et le meneur (ECDH P-256 + AES-GCM)
- Bibliothèques MQTT et QR code incluses dans `lib/`

## ✏️ Modifier le site
Modifie le fichier concerné (voir le tableau ci-dessus, ou `pays-ville.html`) et envoie la modification sur la branche `main` : le site se met à jour tout seul en 1 à 2 minutes.

## ⚖️ Mentions
Projet de fan **non officiel**, gratuit et sans but commercial, réalisé pour un portfolio. Il n'est ni affilié, ni approuvé, ni soutenu par Asmodee, Zygomatic ou les éditions Lui-même. « Les Loups-Garous de Thiercelieux » et ses personnages appartiennent à leurs ayants droit ; le jeu de société a été créé par Philippe des Pallières et Hervé Marly.

Code, design et décors : © 2026 Erosh713, tous droits réservés (voir [LICENSE](LICENSE)). Bibliothèques et polices tierces sous leur propre licence.
