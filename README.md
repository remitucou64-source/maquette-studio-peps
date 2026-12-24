# Maquette — Studio PEPS (Pau)

Refonte moderne, esthétique et facile à entretenir du site [studiopeps.fr](https://studiopeps.fr/).

## Ouvrir la maquette

- **Site public** : ouvrez [`index.html`](index.html) dans votre navigateur (ou servez le dossier en local).
- **Espace administrateur** : ouvrez [`admin.html`](admin.html), cliquez sur le petit cadenas dans la barre de navigation / pied de page, ou utilisez le raccourci `Ctrl + Shift + A`.

## Identifiants administrateur & sécurité

- **Identifiant** : `sandradu64`
- **Mot de passe** : stocké **uniquement côté serveur** dans Cloudflare KV (`studio-peps-cms`, clé `auth:admin`) sous forme d'empreinte **PBKDF2-HMAC-SHA256** (100 000 itérations, sel aléatoire). Aucun mot de passe ni hash n'est présent dans le code source.
- **Sessions** : cookie `HttpOnly` / `Secure` / `SameSite=Lax` (7 jours) vérifié à chaque requête d'écriture sur `/api/content`, `/api/messages` et `/api/auth/password`.
- **Contenu & médias** : sauvegardés dans Cloudflare KV (`PEPS_CMS`). Les images importées depuis l'espace admin sont automatiquement servies via `/api/media/:key` avec cache HTTP longue durée.
- **Changement de mot de passe** : possible à tout moment depuis l'onglet **Sauvegarde** de l'espace administrateur.

## Fonctionnalités de l'espace administrateur

1. **Tableau de bord** avec aperçu rapide et accès directs.
2. **Accueil & Textes** : modification du bandeau principal, philosophie De Gasquet / Pilates, studio, concept et parcours de Sandra.
3. **Photos & Logo** : import direct d'images avec redimensionnement automatique (notamment la **photo d'intérieur en fond d'accueil**).
4. **Les Cours** : ajout, édition, masquage, suppression et photo dédiée pour chaque discipline.
5. **Planning interactif** : gestion complète des 22 créneaux (Lundi à Vendredi) avec filtres, vue mobile par jour et impression A4 paysage.
6. **Tarifs & Conditions** : calcul automatique du prix par séance (corrigeant au passage `80 € / 5 = 16 €/cours` au lieu de `15 €/cours` sur le site actuel).
7. **Avis clients** et lien Google Reviews.
8. **Contact & Réseaux** : téléphone, e-mails, adresse, plan Google Maps, Facebook.
9. **Couleurs du site** : palette **rose pâle & violet clair** pré-configurée (`#4e3563`, `#4e2f68`, `#7e5a9b`, `#9b72cf`, `#a58cc2`, `#cbb6df`, `#e6b3c6`, `#8f65bd`, `#744ba3`), sans orange, personnalisable en direct.
10. **Messages reçus** : boîte de réception pour les demandes envoyées depuis le formulaire Contact.
11. **Sauvegarde & Publication** : export/import `.json` et export `js/default-content.js`.
12. **Mode « Éditer en direct »** : une fois connectée, une barre flottante apparaît sur `index.html` pour modifier les textes et la photo d'intérieur directement sur la page.

## Visuels

- **Récupérés depuis `studiopeps.fr`** :
  - Logo original : `assets/images/logo-studiopeps.png` et version détourée transparente `assets/images/logo-studiopeps-transparent.png`
  - Portrait de Sandra Tucou-Blanquet : `assets/images/sandra-coach.jpg`
  - Planning 2025 de référence : `assets/images/planning-2025-original.jpg`
- **Visuels illustratifs créés pour la maquette** (remplaçant la photo de bureau générique et les 11 images 404 du site actuel, remplaçables en 1 clic dans l'Admin) :
  - Intérieur du studio en fond d'accueil : `assets/images/hero-studio.jpg`
  - Intérieur & cour/vélos : `assets/images/studio-interior.jpg`, `assets/images/studio-courtyard.jpg`
  - Cours : `course-posture.jpg`, `course-posture-seniors.jpg`, `course-fitball.jpg`, `course-stretch-yoga.jpg`, `course-prenatal.jpg`, `course-postnatal.jpg`
