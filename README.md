# Sous la soie

Une nuit, six choix. Au bout, votre sac.

**Jouer : https://g3rm1.github.io/YSL-Test/**

Quiz en 3D temps réel : un voile de soie recouvre un sac dont la silhouette se précise à chaque réponse, puis tombe.

**Concept non officiel.** Ce projet n'est ni réalisé, ni commandé, ni approuvé par Saint Laurent. Les noms, les modèles et le monogramme YSL appartiennent à leur propriétaire et ne sont pas couverts par une licence de ce dépôt.

## Lancer

`index.html` est autonome : il s'ouvre dans un navigateur, sans serveur ni connexion.

Pour le reconstruire depuis `src/` :

```bash
npm install
```

```bash
npm run build
```

`index.html` est la version allégée (332 Ko). Version non allégée, au rendu identique (783 Ko, `dist/index.html`) :

```bash
node build.mjs
```

## Composants tiers

- [three.js](https://github.com/mrdoob/three.js), licence MIT, texte dans `THIRD-PARTY.txt`
- TeX Gyre Heros (GUST e-foundry), GUST Font License, sous-ensemble de caractères
