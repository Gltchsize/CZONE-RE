# CZONE RE, site de téléchargement

Landing page de CZONE RE, l'atelier de reverse engineering pour Windows. Site statique, sans étape de build : Vercel publie le dossier tel quel à chaque push sur `main`.

## Contenu

- `index.html` : textes et structure
- `assets/style.css` : couleurs reprises du thème de l'app
- `assets/js/scene.js` : la scène 3D (onde, sections du fichier, graphe, logo)
- `assets/js/main.js` : interactions
- `assets/js/content.js` : instructions, raccourcis et les 290 outils
- `assets/js/data.js` : valeurs des octets de `CZoneRE.exe` 1.3.0 et points du logo
- `telecharger/` : l'installeur

## Publier une nouvelle version

1. Dépose le nouvel installeur dans `telecharger/` et retire l'ancien.
2. Dans `index.html`, remplace `1.3.0`, la taille et l'empreinte SHA-256 (`Get-FileHash .\CZoneRE_Setup_X.Y.Z.exe`).
3. Pousse sur `main`.

## Voir le site en local

```
python -m http.server 8000
```

Puis ouvre http://localhost:8000. Ouvrir `index.html` par double-clic ne suffit pas, car les scripts sont des modules.

## Licences

Three.js est sous licence MIT (`vendor/three.LICENSE.txt`). Playfair, Hanken Grotesk et Cascadia Code sont sous licence SIL OFL 1.1 (`assets/fonts/LICENCES.txt`). CZONE RE et son logo : © CZONE, tous droits réservés.
