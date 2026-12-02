# Kit-nNote

Un bloc-notes pour deux, sur Android. Chacun a ses notes sur son téléphone :
pas de compte, pas de serveur, rien ne quitte l'appareil.

- Notes texte et **listes à cocher** (on passe de l'une à l'autre sans rien perdre)
- **Recherche** dans tout (sans souci des accents : « ete » trouve « Été »)
- **Couleurs**, **étiquettes** (#maison, #nous…), notes **épinglées**
- Sauvegarde automatique, suppression avec **Annuler**, **corbeille** de 30 jours
- Listes : **Tout décocher** / **Retirer** les cochées (avec Annuler)
- **Copier** une note en texte propre, pour l'envoyer dans un message
- **Export / restauration** dans un fichier JSON (Téléchargements, Drive…),
  avec un rappel discret si le dernier export date de plus de 14 jours
- Pastille **Nouvelle version disponible** quand un APK plus récent sort
- Deux thèmes, repris de MemoCat : **Neo** (nuit) et **Scrapbook** (papier)

## Stack

Même famille que MemoCat et Patotube : React 18 + TypeScript + Vite + Tailwind,
emballé par **Tauri 2** pour Android. Les notes vivent dans une base **SQLite**
dans le dossier privé de l'app (`tauri-plugin-sql`).

```
src/styles/tokens.css   design tokens (palettes MemoCat) — source de vérité du style
src/notes/              modèle, recherche, sauvegarde, stockage, écrans
src-tauri/              noyau Rust + migrations SQL (migrations/ : ajout seulement)
landing/                page de présentation (GitHub Pages)
.github/workflows/      android.yml : APK signé · landing.yml : la page
```

## Développer

```bash
npm install
npm run dev      # aperçu dans le navigateur (http://localhost:1420), stockage localStorage
npm test         # tests de la logique (recherche, sauvegarde, conversions)
npm run build
```

Dans le navigateur, les notes vont dans `localStorage` : c'est seulement pour
essayer le design. L'app installée utilise toujours SQLite.

## Obtenir l'APK

Chaque push lance `.github/workflows/android.yml` : il construit l'APK arm64,
le signe, et le publie sur GitHub (onglet *Releases*). Depuis la branche par
défaut, c'est la **dernière release** : le lien

    https://github.com/Alex-Lou/Kit-nNote/releases/latest/download/Kit-nNote.apk

donne toujours le dernier APK (c'est celui de la landing). Depuis une autre
branche, c'est une pré-release de test.

Le numéro du run est le **numéro de build** : il est inscrit dans l'app
(`VITE_BUILD`) et sert de `versionCode` Android. Au lancement, l'app lit la
dernière release ; si son numéro est plus grand, la pastille « Nouvelle
version disponible » ouvre le téléchargement, et Android propose d'installer
par-dessus (les notes restent). C'est le seul appel réseau de l'app ; un
build local (sans `VITE_BUILD`) ne vérifie rien.

### Clé de signature (à faire une seule fois)

Android n'accepte une nouvelle version **par-dessus** l'ancienne (en gardant
les notes) que si elle est signée avec **la même clé**. Le workflow refuse donc
de construire sans elle.

1. Créer la clé (Java installé) :
   ```bash
   keytool -genkeypair -v -keystore kit-nnote.jks -alias kitnnote \
     -keyalg RSA -keysize 4096 -validity 36500 -storetype PKCS12
   ```
2. Dans le repo GitHub → *Settings → Secrets and variables → Actions*, ajouter :
   - `ANDROID_KEYSTORE_BASE64` : le résultat de `base64 -w0 kit-nnote.jks`
   - `ANDROID_KEYSTORE_PASSWORD` : le mot de passe choisi
   - `ANDROID_KEY_ALIAS` : `kitnnote`
3. **Garder `kit-nnote.jks` et son mot de passe en lieu sûr** (hors du repo).
   Perdre la clé, c'est devoir désinstaller l'app (exporter les notes avant).

## Landing

`landing/` est une page statique (HTML + CSS, sans build), publiée par
`.github/workflows/landing.yml` sur GitHub Pages. Les dessins du chat viennent
de l'app (`src/assets/cat/`), copiés au déploiement.

- Une fois : *Settings → Pages → Source : GitHub Actions* (le repo doit être
  public, ou sur une offre GitHub qui permet Pages en privé).
- Aperçu local : `cp src/assets/cat/*.svg landing/assets/cat/` puis
  `python3 -m http.server -d landing`.

## Données

- Une note supprimée (ou vidée puis quittée) va dans la **corbeille** :
  récupérable 30 jours, puis effacée toute seule au lancement suivant.
  *Supprimer définitivement* / *Vider la corbeille* demandent confirmation.
- La restauration **ajoute** les notes du fichier : une note déjà présente
  garde sa version la plus récente, rien n'est effacé.
- Désinstaller l'app, « Effacer les données » ou réinitialiser le téléphone
  efface ses notes : seul un export (fichier gardé ailleurs) protège de ça.
  L'app ne bloque pas la sauvegarde automatique Android (Google), mais sa
  restauration n'est pas garantie pour une app hors Play Store.
- La clé de signature (`.jks`) ne peut pas être relue depuis GitHub : la
  garder en double. Sans elle, plus de mise à jour par-dessus.
