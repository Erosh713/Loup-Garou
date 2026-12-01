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

### Technique
- Un seul fichier `index.html`, sans serveur à gérer, hébergé sur GitHub Pages
- Connexion via un relais de messages MQTT public (EMQX, HiveMQ, Mosquitto en secours)
- Messages chiffrés de bout en bout entre chaque joueur et le meneur (ECDH P-256 + AES-GCM)
- Bibliothèques MQTT et QR code incluses dans `lib/`

## ✏️ Modifier le site
Modifie `index.html` (ou `pays-ville.html`) et envoie la modification sur la branche `main` : le site se met à jour tout seul en 1 à 2 minutes.
