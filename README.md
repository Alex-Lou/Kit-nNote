# Kit-nNote

Un bloc-notes pour deux, sur Android. Chacun a ses notes sur son téléphone :
pas de compte, pas de serveur, rien ne quitte l'appareil.

- Notes texte et **listes à cocher** (on passe de l'une à l'autre sans rien perdre)
- **Recherche** dans tout (sans souci des accents : « ete » trouve « Été »)
- **Couleurs**, **étiquettes** (#maison, #nous…), notes **épinglées**
- Sauvegarde automatique, suppression avec **Annuler**
- **Export / restauration** dans un fichier JSON (Téléchargements, Drive…)
- Deux thèmes, repris de MemoCat : **Neo** (nuit) et **Scrapbook** (papier)

## Stack

Même famille que MemoCat et Patotube : React 18 + TypeScript + Vite + Tailwind,
emballé par **Tauri 2** pour Android. Les notes vivent dans une base **SQLite**
dans le dossier privé de l'app (`tauri-plugin-sql`).

```
src/styles/tokens.css   design tokens (palettes MemoCat) — source de vérité du style
src/notes/              modèle, recherche, sauvegarde, stockage, écrans
src-tauri/              noyau Rust + migrations SQL (migrations/ : ajout seulement)
.github/workflows/      build + signature de l'APK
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
le signe, et le publie en **pré-release** sur GitHub (onglet *Releases*). On
l'ouvre depuis le téléphone et on l'installe.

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

## Données

- Une note supprimée reste récupérable (bouton *Annuler*) jusqu'au prochain
  lancement de l'app.
- La restauration **ajoute** les notes du fichier : une note déjà présente
  garde sa version la plus récente, rien n'est effacé.
- Désinstaller l'app efface ses notes : exporter avant.
