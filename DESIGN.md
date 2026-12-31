---
version: alpha
name: La Poste de Minuit
description: Identité visuelle d'une application de jeux de réveillon. Un bureau de poste clandestin, ouvert une seule nuit par an.

colors:
  nuit: "#0E1B3D"            # fond de l'application
  nuit-haute: "#1A2B5C"      # surface posée sur la nuit
  trait-nuit: "#6F82B5"      # contours et séparateurs sur la nuit
  papier: "#F2F4EC"          # lettres ; texte principal sur la nuit
  papier-ombre: "#DDE2D6"    # rabats, second plan du papier
  encre: "#0E1B3D"           # texte sur papier
  encre-douce: "#4A5678"     # texte secondaire sur papier
  brume: "#9FB0DA"           # texte secondaire sur la nuit
  cire: "#E8432E"            # sceaux, grandes formes
  cire-sombre: "#B8301D"     # texte rouge sur papier ; fond sous un texte papier
  or: "#FFC23C"              # rare : minuit, victoire, focus clavier

typography:
  tv-titre:    { fontFamily: "Big Shoulders", fontSize: 96px, fontWeight: 800, lineHeight: 0.95 }
  affiche:     { fontFamily: "Big Shoulders", fontSize: 64px, fontWeight: 800, lineHeight: 0.95 }
  consigne:    { fontFamily: "Big Shoulders", fontSize: 40px, fontWeight: 700, lineHeight: 1.0 }
  chrono:      { fontFamily: "Big Shoulders", fontSize: 56px, fontWeight: 700, lineHeight: 1.0, fontFeature: tnum }
  jeu:         { fontFamily: "Instrument Sans", fontSize: 20px, fontWeight: 500, lineHeight: 1.4 }
  bouton:      { fontFamily: "Instrument Sans", fontSize: 20px, fontWeight: 600, lineHeight: 1.2 }
  detail:      { fontFamily: "Instrument Sans", fontSize: 16px, fontWeight: 500, lineHeight: 1.4 }

spacing: { xs: 4px, sm: 8px, md: 16px, lg: 24px, xl: 40px, xxl: 64px }
rounded: { none: 0px, lettre: 2px, sceau: 9999px }

motion:
  toucher:    { duration: 90ms,   easing: ease-out }
  navigation: { duration: 220ms,  easing: "cubic-bezier(0.2, 0, 0, 1)" }
  pli:        { duration: 320ms,  easing: "cubic-bezier(0.3, 0, 0.1, 1)" }
  cachet:     { duration: 700ms,  easing: linear }
  claquement: { duration: 180ms,  easing: "cubic-bezier(0.2, 1.6, 0.4, 1)" }
  revelation: { duration: 2800ms }
---

# La Poste de Minuit

## Overview

Tout ce qui est secret est une **lettre**. Tout ce qui est décidé reçoit un **cachet**. Chaque jeu a son **timbre**. Si un élément n'est ni une lettre, ni un cachet, ni un timbre, il reste discret.

L'ambiance est nocturne, complice et un peu illicite. L'application est sobre pendant neuf écrans pour être spectaculaire au dixième.

Ce n'est pas du papier ancien : ni parchemin, ni taches de café, ni écriture manuscrite, ni sépia. Le papier est froid, net, presque neuf.

## Colors

- **Nuit** couvre au moins 60 % de chaque écran de temps libre.
- **Papier** apparaît quand il y a quelque chose à lire ou à décider. Plus l'écran est papier, plus le moment compte.
- **Cire** signale une décision, jamais une erreur ni un simple décor. Une seule zone de cire par écran.
- **Or** se mérite : contour de focus clavier, victoire, minuit. À minuit seulement, il remplit l'écran.

Paires de texte autorisées, contrastes calculés :

| Texte | Fond | Contraste |
|---|---|---|
| papier | nuit | 15,2 |
| papier | nuit-haute | 12,3 |
| brume | nuit | 7,8 |
| brume | nuit-haute | 6,3 |
| or | nuit | 10,5 |
| encre | papier | 15,2 |
| encre-douce | papier | 6,5 |
| cire-sombre | papier | 5,4 |
| papier | cire-sombre | 5,4 |

Interdit : petit texte en `cire` sur n'importe quel fond, et `cire-sombre` sur la nuit.

## Typography

- **Big Shoulders** pour les consignes, chiffres et titres. Condensée et haute, comme un panneau de guichet. Casse normale, pas de capitales forcées.
- **Instrument Sans** pour tout le reste.
- Jamais plus de deux tailles par écran joueur, chrono compris à part.
- Chiffres tabulaires pour chronos et scores, pour qu'ils ne sautent pas.
- Un prénom trop long réduit d'un cran, puis passe sur deux lignes. Il n'est jamais coupé pendant un vote ou un choix.

## Layout

- Écran joueur en trois bandes : en haut, le contexte (chrono, manche) ; au centre, une seule chose à lire ; en bas, une seule chose à faire.
- Marges latérales de 24 px, zones de sécurité iPhone respectées, hauteur en `dvh`.
- L'action principale est à 24 px au moins du bas utile.
- Texte aligné à gauche. Le centrage est réservé au chrono, au sceau et aux révélations.
- TV : marges de 5 %, 7 lignes au maximum.

## Elevation & Depth

Pas d'ombres floues. La profondeur vient de la superposition : une lettre dépasse de l'écran, un rabat se soulève, un timbre recouvre un bord. Une ombre nette de 4 px, couleur nuit, décalée vers le bas, est permise sous une lettre posée sur `nuit-haute`.

## Shapes

- **Lettre :** angles presque vifs (2 px), rabat triangulaire, liseré de courrier aérien sur un seul bord.
- **Timbre :** bord dentelé en SVG, format 3:4.
- **Sceau :** disque irrégulier, contour de cire qui coule, jamais un cercle parfait.
- **Oblitération :** deux cercles et des vagues, en `trait-nuit` ou `encre-douce`.

## Components

### Sceau (geste signature)
96 px, en `cire`, libellé en `papier` placé dessous, jamais dedans.
1. **Repos :** immobile. Consigne : « Garde le doigt appuyé ».
2. **Appui :** la cire s'étend du point touché pendant 700 ms. La lettre s'enfonce de 2 px.
3. **Relâché trop tôt :** la cire se rétracte en 200 ms, rien n'est envoyé.
4. **Scellé :** claquement, léger rebond, son mat, vibration de 20 ms si disponible. L'écran affiche « C'est scellé ».
5. **Refusé par le serveur :** le sceau se fend, une phrase dit quoi faire.

Clavier et lecteurs d'écran : Entrée, puis confirmation explicite. Pas de menu contextuel ni de sélection de texte pendant l'appui.

### Lettre secrète
Fermée, identique pour tous les rôles. Le rabat s'ouvre en 320 ms tant que le doigt reste posé et se referme au relâchement. Même taille de papier et même position du texte quel que soit le rôle.

### Choix double (Partage ou Vol)
Deux lettres de même taille, même couleur, même poids. Seuls le mot et le pictogramme changent. Leur ordre est tiré au sort. Ni vert, ni rouge : l'interface ne juge pas.

### Chrono
Chiffres seuls. Dans les 5 dernières secondes, il double de taille et bat une fois par seconde.

### Attente
Une rangée de petits timbres, un par joueur. Quand quelqu'un a répondu, son timbre est oblitéré. On voit qui, jamais quoi.

### Bouton secondaire
Contour de 2 px `trait-nuit`, texte `papier`, 56 px de haut, angles de 2 px.

### Classement
Une ligne par joueur, sans cadre. Les places qui changent glissent en 220 ms. Seul le premier a un filet d'or.

### Timbres des jeux
- **Partage ou Vol :** deux mains, une seule pièce.
- **Les Enveloppes :** une enveloppe entrouverte sur un œil.
- **Trouve la règle :** une loupe dont le verre est une bulle de dialogue.

## Motion

- `toucher` et `navigation` pour tout ce qui est courant.
- **Révélation de Partage ou Vol, 2,8 s :** les deux lettres se retournent face cachée (0,6 s), silence (0,8 s), la première s'ouvre (0,4 s), silence (0,5 s), la seconde s'ouvre et le résultat s'oblitère (0,5 s).
- **Minuit :** les aiguilles se rejoignent, le sceau géant claque sur la TV et les téléphones ensemble, l'or envahit l'écran, puis des timbres retombent.
- Anime seulement `transform` et `opacity`.
- `prefers-reduced-motion` : fondus de 150 ms, mêmes durées de suspense.

## Voice

Un guichetier de nuit : complice, bref, pince-sans-rire. Tutoiement.
- « Quelqu'un a reçu du courrier. Vérifie. »
- « C'est scellé. Trop tard pour les remords. »
- « Pas de réponse. On a choisi pour toi. »

## Le Village (Loup-Garou)

Thème propre à ce jeu, posé sur les mêmes composants, le même sceau et les mêmes polices : la classe `.village` change seulement les encres. Valeurs et interdits : `docs/LOUP-GAROU.md`, section 6.
- `noirceur`, `foret` : la nuit. `lune` : texte et cartes. `brouillard` : texte secondaire. `aube` : le ciel du jour, sous un texte `noirceur`.
- `sang` : texte et contours sur `noirceur` seulement. `sang-profond` : sceau et bouton, sous un texte `lune`.
- Le jour, le ciel porte le texte et la colline porte les gestes.
- Une carte ne se distingue jamais d'une autre de loin : même cadre, même masse claire, deux couleurs.
- La nuit, aucun son ni vibration sur un téléphone.

## Do's and Don'ts

**À faire**
- Une seule idée par écran.
- Garder les écrans calmes entre deux révélations.
- Comparer à deux mètres les écrans de deux rôles différents : ils doivent être indiscernables.

**À éviter**
- Dégradés, verre dépoli, halos, ombres floues.
- Cartes blanches arrondies en grille, pastilles partout, emojis comme icônes.
- Petites capitales espacées au-dessus des titres.
- Confettis ailleurs qu'à minuit et sur le podium.
- Une seconde couleur vive « pour égayer ».

## Responsive Behavior

| Écran | Comportement |
|---|---|
| 375 x 667 | référence, tout tient sans défilement |
| 430 x 932 | l'espace gagné va au centre, pas au texte |
| Paysage sur téléphone | message « Remets ton téléphone droit », le jeu continue |
| TV 1920 x 1080 | mise en page propre, pas un téléphone agrandi |

## Iteration Guide

1. Modifier une valeur ici d'abord, puis dans le code.
2. Déclarer les couleurs, tailles et durées comme variables Tailwind. Aucune valeur en dur dans un composant.
3. Un nouvel écran réutilise les composants ci-dessus avant d'en inventer un.
