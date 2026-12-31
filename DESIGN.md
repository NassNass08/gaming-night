---
version: 2
name: La Poste de Minuit
description: Une application de jeu de soirée au fini iOS premium. Matières éclairées, formes douces, un seul objet spectaculaire, le sceau de cire.
colors:
  nuit-0: "#050A1C"
  nuit-1: "#0B1535"
  lueur-cobalt: "rgba(58,104,232,.62)"
  lueur-lagon: "rgba(34,140,190,.30)"
  lueur-lanterne: "rgba(240,128,58,.34)"
  texte: "#F4F6FC"
  texte-2: "#B4C0E4"
  papier-0: "#FFFFFF"
  papier-1: "#F1F3F1"
  papier-2: "#DEE3E9"
  encre: "#101A3A"
  encre-2: "#525D80"
  cire: "#D33A2E"
  cire-haut: "#DC4338"
  cire-bas: "#B7241D"
  or: "#FFC861"
typography:
  titre:   { fontFamily: Gabarito, fontSize: 36px, fontWeight: 700, lineHeight: 1.04, letterSpacing: -0.022em }
  moment:  { fontFamily: Gabarito, fontSize: 44px, fontWeight: 700, lineHeight: 1.04, letterSpacing: -0.022em }
  chiffre: { fontFamily: Gabarito, fontWeight: 700, fontFeature: tnum }
  texte:   { fontFamily: Figtree, fontSize: 17px, fontWeight: 500, lineHeight: 1.4 }
  bouton:  { fontFamily: Figtree, fontSize: 19px, fontWeight: 700 }
  detail:  { fontFamily: Figtree, fontSize: 15px, fontWeight: 500 }
rounded: { petit: 14px, moyen: 22px, carte: 28px, panneau: 30px, bouton: 999px }
spacing: { xs: 4px, sm: 8px, md: 12px, lg: 20px, xl: 28px, xxl: 44px }
motion:
  appui:   { duration: 120ms, scale: 0.965 }
  courant: { type: spring, bounce: 0, duration: 0.4 }
  feuille: { type: spring, bounce: 0.15, duration: 0.4 }
  sceau:   { type: spring, bounce: 0.3, duration: 0.42 }
---

# La Poste de Minuit, version 2

**Cette version remplace entièrement la première.** L'ancienne interdisait les dégradés, les ombres et les arrondis : c'est la cause du rendu plat. Ces interdictions n'existent plus.

`docs/design/reference.html` et ses captures montrent le résultat attendu. **En cas de doute entre ce texte et la référence, la référence l'emporte.** `docs/design/assets` contient les matières à utiliser telles quelles.

## 1. L'idée

On regarde un guichet de nuit, éclairé par une lampe. Une seule source de lumière, **en haut à gauche**, explique tout : reflets sur les bords supérieurs, ombres vers le bas, relief de la cire. Un objet sans lumière cohérente a l'air faux.

Quatre matières, pas une de plus :

| Matière | Rôle | Jamais |
|---|---|---|
| **Nuit** | le fond, vivant mais discret | un aplat uni |
| **Verre** | ce qui informe : classement, compteurs, barres | sur du verre |
| **Papier** | ce qui se lit ou se décide : lettres, cartes, missions | pour toute une page |
| **Cire et métal** | ce qui engage ou récompense : sceau, jeton de points | en simple décoration |

**Règle de retenue :** un seul objet spectaculaire par écran. Tout le reste est calme.

## 2. Recettes exactes

**Nuit.** Dégradé vertical `nuit-1` vers `nuit-0`, et au-dessus trois lueurs radiales : cobalt en haut à gauche, lagon à droite, lanterne en bas. Le calque dérive lentement (46 s, `transform` seulement). Grain `assets/grain.png` en `overlay`, opacité 0,75. Aucun `filter: blur` animé. Le ciel est monté une seule fois à la racine : il ne redémarre pas au changement d'écran. Les lueurs s'intensifient pour une révélation, virent à l'or à minuit, et se figent pendant la nuit du Loup-Garou. **Jamais de violet ni de rose.**

**Papier.** `linear-gradient(168deg, #fff, #F1F3F1 46%, #DEE3E9)`. Ombre en trois couches :
`inset 0 1px 0 #fff, 0 1px 1px rgba(0,0,0,.25), 0 12px 20px -8px rgba(2,6,24,.5), 0 36px 56px -24px rgba(2,6,24,.85)`

**Verre.** `linear-gradient(180deg, rgba(158,182,255,.17), rgba(132,158,240,.09))`, arête `inset 0 1px 0 rgba(255,255,255,.24)`, contour intérieur de 0,5 px. `backdrop-filter: blur(20px) saturate(160%)` seulement quand du contenu défile dessous, deux fois par écran au maximum.

**Bouton principal.** Pilule de 60 px, dégradé `cire-haut` vers `cire-bas`, texte blanc 19 px gras. Reflet haut, assombrissement bas, halo coloré :
`inset 0 1.5px 0 rgba(255,255,255,.36), inset 0 -8px 14px -8px rgba(80,0,0,.55), 0 16px 30px -12px rgba(214,52,40,.62), 0 3px 8px rgba(0,0,0,.35)`

**Bouton secondaire.** Même forme, dégradé blanc vers `#DCE1EA`, texte `encre`. **Bouton discret :** pilule ou rond de verre, 44 px. **Un seul bouton de cire par écran.**

**Sceau.** Toujours l'image `assets/sceau.webp`, jamais redessiné en CSS ou en SVG. Ombre portée teintée de rouge sombre.

**Joueur.** Pastille ronde, initiale, dégradé propre à chacun, reflet et ombre. Sa couleur le suit partout, TV comprise. Deux prénoms identiques : couleurs différentes et deux lettres.

**Jeton de points.** Disque d'or avec tranche et reflet. Réservé aux gains révélés et à la cagnotte de Partage ou Vol.

## 3. Formes

Rien n'est à angle vif. Panneaux 30 px, cartes 28 px, petits éléments 14 à 22 px, boutons en pilule. Un élément dans une carte a pour rayon celui de la carte moins sa marge. Les timbres dentelés ne servent plus que d'illustration de jeu, jamais de bouton ni de carte.

## 4. Typographie

- **Gabarito** pour titres, prénoms mis en avant et chiffres. **Figtree** pour le reste. `Big Shoulders` et `Instrument Sans` disparaissent.
- Titre de 36 à 44 px, deux lignes au maximum. Jamais de mots géants pour remplir un écran vide.
- Trois tailles par écran au plus. La hiérarchie vient du contraste entre une taille forte et des textes calmes.
- Chiffres tabulaires pour les chronos et les scores.

## 5. Composition

- Référence 390 x 844, vérifiée aussi en 375 x 667 et 430 x 932. Marges de 20 px, zones de sécurité respectées.
- **Un écran a un objet, pas seulement un titre.** Un texte centré seul sur la nuit est interdit : montre la lettre, le joueur, la cagnotte, la pièce ou la scène.
- Écrans de lecture et d'attente : alignés à gauche. Moments de tension : centrés.
- Les objets peuvent dépasser du bord, comme la poche en temps libre. C'est ce qui donne de la profondeur.
- Règles, réglages, gestion de la partie : **feuille qui monte du bas**, avec poignée, qu'on ferme en glissant. Jamais une page à onglets.
- Sur 667 px de haut, une liste défile sous la poche, avec un fondu de bord. On réduit d'abord les vides, puis les objets, jamais les textes.

## 6. Mouvement

- Tout ce qui suit un doigt utilise un ressort interruptible. Réaction à l'appui, pas au relâchement.
- **Le sceau :** l'anneau se remplit en 700 ms pendant l'appui, l'empreinte se creuse, puis la cire tombe avec un léger rebond. Son mat et vibration sur la même image.
- **L'enveloppe :** le rabat pivote en 3D, la lettre monte avec un temps de retard, l'ombre s'allonge.
- **La révélation :** les deux lettres basculent en profondeur, silence, puis le jeton d'or roule vers le gagnant.
- **Entre deux écrans :** l'objet commun voyage (la pastille du joueur, la lettre), le reste fond. Pas d'apparition en cascade à chaque écran.
- Chiffres qui changent : ils roulent.
- `prefers-reduced-motion` : fondus de 150 ms, ciel immobile. `prefers-reduced-transparency` : verre opaque `#1B2A58`.

## 7. Secret

- Les écrans de deux rôles différents restent identiques à deux mètres.
- Après 600 ms, un choix scellé se retourne : les deux lettres montrent le même dos. Personne ne voit laquelle porte le sceau.
- Les choix opposés ont même matière, même taille, même poids.

## 8. Nuit du Loup-Garou

Même langage, autre lumière : la lune remplace la lampe. Scène du village en couches, une fenêtre allumée par vivant. Verre plus sombre, aucun halo de cire, luminosité basse. Écran d'un joueur endormi : presque noir.

## 9. TV

Une composition propre, pas un téléphone agrandi : grands panneaux, le meneur sur une lettre, prénoms de 27 px au moins pour 1280 px de large. Aucun élément ne chevauche un score. Marges de 5 %.

## 10. Contrastes vérifiés

`texte` sur nuit : 16,6, et 6,8 dans la lueur la plus claire. `texte-2` sur `nuit-1` : 9,9. `encre` sur papier : 13 au moins. `encre-2` sur papier : 5 au moins. Blanc sur le bouton de cire : 4,3 en haut, 6,4 en bas, donc texte gras de 19 px au minimum.

## 11. Ce qui trahit un écran généré

Refuse tout écran qui présente un de ces signes :
1. un titre et une ligne grise centrés sur un fond vide ;
2. un rectangle plein à angles vifs, ou une bande de couleur sur toute la largeur ;
3. le même objet répété partout sans raison ;
4. un dégradé violet, un halo néon, du verre empilé sur du verre ;
5. la même ombre grise sous tous les éléments ;
6. un texte géant qui occupe la place d'une image ;
7. des cartes identiques en grille ;
8. un élément qui chevauche un texte par accident ;
9. un effet qui n'explique ni un état, ni une action.

## 12. L'objet principal de chaque jeu

| Jeu | Objet | Ce qu'il raconte |
|---|---|---|
| Arrivée | la pastille du joueur | elle prend sa couleur, puis le suit toute la soirée |
| Trouve la règle | la lettre cachetée, avec trois sceaux | un sceau perdu, un essai perdu |
| Partage ou Vol | la pile de jetons entre deux joueurs | elle grossit avec les manches, le chrono l'entoure |
| Loup-Garou | la carte, puis le village | une fenêtre s'éteint à chaque mort |
| Enveloppes | l'enveloppe fermée | la même pour tous |
| Podium | trois marches de papier | elles montent de la troisième à la première |

Maquettes : `parcours-autres-jeux.html`, `parcours-loup-garou.html`, `parcours-enveloppes.html`.
