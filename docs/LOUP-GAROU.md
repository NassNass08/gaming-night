# Jeu Loup-Garou : spécification et étapes de travail

Ce document fait foi pour ce jeu. Il remplace toute version antérieure du Loup-Garou dans `docs/`.

## 1. Intention

On joue au Loup-Garou classique, autour d'une table, les yeux fermés la nuit, sans cartes et sans meneur. **La TV est le maître du jeu :** elle parle, appelle les personnages, lance les chronos et annonce les morts. **Les téléphones sont les cartes et les pouvoirs :** chaque joueur y découvre son rôle et y fait lui-même ses choix. L'application n'agit jamais à la place d'un joueur.

- 8 à 16 joueurs, idéal de 10 à 15. L'hôte joue comme les autres.
- Sans TV, le téléphone de l'hôte, relié à une enceinte, porte la voix.
- Durée : 30 à 45 min.

## 2. Préparer la partie (téléphone de l'hôte)

Trois écrans courts, avec des valeurs déjà remplies : on peut lancer sans rien changer.

### 2.1 Choisir les personnages

Une grille de cartes illustrées, avec un compteur « moins / plus » pour les Loups et les Villageois, et un simple choix pour les autres. Un total en bas : « 13 cartes pour 13 joueurs ».

**Mode exact.** Autant de cartes que de joueurs. Toutes sont distribuées.

**Mode mystère.** L'hôte met **plus de cartes que de joueurs**. L'application en tire au hasard le bon nombre et écarte le reste, sans le dire à personne, pas même à l'hôte.
- Il règle un **minimum et un maximum de loups**. Le tirage recommence jusqu'à les respecter.
- Tout le monde voit la réserve complète et la fourchette (« entre 2 et 4 loups »), jamais ce qui a été écarté.
- Le bouton Lancer reste bloqué, avec la raison en clair, si la fourchette est impossible, s'il manque des cartes, ou si le minimum de loups est à 0.
- Les cartes écartées sont montrées à la fin de la partie.

**Compositions proposées**

| Joueurs | Mode exact | Mode mystère |
|---|---|---|
| 8 à 9 | 2 loups, Voyante, Sorcière, Chasseur, villageois | 3 cartes en plus, 2 loups |
| 10 à 11 | 2 loups, Voyante, Sorcière, Chasseur, Cupidon, Idiot, villageois | 3 cartes en plus, dont 3 loups ; de 2 à 3 |
| 12 à 15 | 3 loups dont le Loup Noir, Voyante, Sorcière, Chasseur, Cupidon, Salvateur, Idiot, villageois | 3 cartes en plus, dont 4 loups ; de 2 à 4 |
| 16 | 4 loups, les mêmes, Petite Fille, villageois | 3 cartes en plus, dont 5 loups ; de 3 à 5 |

### 2.2 Régler les temps

- **Débat du jour :** 1 à 10 min, par pas de 30 s. Par défaut 4 min.
- **Temps par personnage la nuit :** court (15 s), normal (20 s), long (30 s). Les loups ont 15 s de plus.
- **Capitaine :** oui ou non. Par défaut oui.
- **Révéler le rôle des morts :** oui ou non. Par défaut oui.

### 2.3 Vérifier

Test du son obligatoire : « Vous m'entendez ? », avec le bouton « On l'entend bien ». Un rappel : « Baissez la luminosité au minimum et gardez l'écran allumé. »

## 3. Les personnages

| Personnage | Quand | Action sur son téléphone |
|---|---|---|
| **Loup-Garou** | chaque nuit | Choisit une victime avec sa meute |
| **Villageois** | jamais | Aucune |
| **Voyante** | chaque nuit | Touche un joueur, voit sa carte |
| **Sorcière** | chaque nuit | Voit la victime des loups ; décide d'utiliser ou non ses potions |
| **Chasseur** | à sa mort | Désigne un joueur, qui meurt aussi |
| **Cupidon** | première nuit | Désigne deux amoureux, lui compris s'il veut |
| **Salvateur** | chaque nuit | Protège un joueur, lui compris, jamais le même deux nuits de suite |
| **Petite Fille** | pendant l'appel des loups | Aucune sur le téléphone : elle peut entrouvrir les yeux, à ses risques |
| **Loup Noir** | avec les loups | Chasse avec sa meute ; une fois dans la partie, change la victime en loup |
| **Idiot du village** | au vote | Aucune : éliminé une première fois, il montre sa carte et reste |

Un personnage est un module : nom, camp, texte, moment d'appel, action. On doit pouvoir en ajouter un sans toucher au reste.

**Détails des pouvoirs**

- **Loups.** Chacun touche un nom et voit en direct le choix des autres. Quand tous désignent la même personne, un sceau « Dévorer » apparaît ; un loup le maintient pour confirmer. Au bout du temps : la majorité décide ; égalité ou aucun choix, pas de victime. Un loup ne peut pas viser un autre loup.
- **Sorcière.** Une potion de vie et une potion de mort, **chacune une seule fois dans toute la partie**. Elle choisit elle-même, potion par potion : « Sauver Léa », « Empoisonner… », « Ne rien faire ». Elle peut se sauver, et utiliser les deux la même nuit. Une potion utilisée reste visible, vide. Si elle n'a plus de potion de vie, on ne lui montre plus la victime. Sans réponse, rien n'est utilisé.
- **Salvateur.** Sa protection bloque les loups, pas la potion de mort. Un joueur à la fois protégé et sauvé survit.
- **Chasseur.** Son tir est public, après l'annonce de sa mort : 20 s pour choisir sur son téléphone, sinon personne. Il tire quelle que soit la cause de sa mort.
- **Loup Noir** (ajout de Nass, 31/12). Un loup comme les autres : il compte dans la fourchette, la victoire et les points. Quand la meute a scellé sa victime, lui seul peut la changer en loup au lieu de la dévorer, une fois dans la partie. La Sorcière voit la victime comme d'habitude : la sauver annule la morsure, et le pouvoir est perdu ; l'empoisonner la tue. À l'aube, personne ne meurt, et la victime perd son ancien pouvoir. **Règle contre les indices :** tant que la mort du Loup Noir n'est pas connue de tous, chaque matin tout le monde relit sa carte en même temps, même s'il est écarté ou a déjà mordu. Avec lui dans la réserve, l'appel des loups dure 10 s de plus.
- **Idiot du village** (ajout de Nass, 31/12). La première fois que le vote l'élimine, sa carte est montrée à tous, même si l'on ne révèle pas les morts, et il reste en vie. Il ne pointe plus personne. La deuxième fois, ou la nuit, il meurt comme les autres. S'il est mordu, il est loup : plus de grâce.
- **Amoureux.** Si l'un meurt, l'autre meurt aussitôt. S'ils sont de camps opposés, ils forment leur propre camp et doivent rester les deux derniers.
- **Capitaine.** Élu le premier jour, à main levée. En cas d'égalité lors d'un vote, il tranche. À sa mort, il choisit son successeur sur son téléphone : 20 s, sinon tirage au sort parmi les vivants.

## 4. Déroulé

### 4.1 Distribution

1. La TV : « Le village se remplit. Prenez vos téléphones. »
2. Chaque téléphone reçoit une carte face cachée, dos identique pour tous. On garde le doigt appuyé pour la retourner ; elle se referme au relâchement.
3. Chacun touche « J'ai vu ma carte ». La TV montre qui est prêt.
4. Toute la partie, une petite carte face cachée en bas de l'écran permet de relire son rôle le jour.

### 4.2 La nuit

La TV : « La nuit tombe. Fermez les yeux et posez vos téléphones devant vous. »

**Ordre :** Cupidon (nuit 1), Amoureux (nuit 1), Voyante, Salvateur, Loups-Garous, Sorcière.

Pour chaque appel :
1. **La voix appelle :** « La Voyante se réveille. » L'écran de la Voyante s'éclaire faiblement, tous les autres restent noirs.
2. **Elle agit** sur son téléphone, en silence.
3. **La voix la rendort :** « La Voyante se rendort. » Son écran redevient noir. Pause de 4 s avant l'appel suivant.

**Amoureux.** On ne peut pas toucher leur épaule. La voix dit : « Tout le monde ouvre les yeux et regarde son téléphone. » Chacun ouvre une lettre identique en appui long. Deux personnes lisent « Tu es amoureux de… », les autres « Personne ne t'aime ce soir ». Puis tout le monde se rendort.

**Règles contre les indices**
- **Tout personnage de la réserve est appelé chaque nuit où il doit l'être,** même s'il a été écarté en mode mystère. Il n'est plus appelé seulement si sa mort et son rôle ont été annoncés publiquement. Si l'option « Révéler le rôle des morts » est désactivée, il est toujours appelé.
- **Un appel dure toujours tout son temps,** même si l'action est finie ou s'il n'y a personne. Celui qui a fini voit « C'est fait. Ferme les yeux. »
- **Aucun son, aucune vibration** ne vient d'un téléphone la nuit. La TV joue une ambiance continue (vent, chouette, bois qui craque) qui couvre les doigts sur l'écran.
- Écran de nuit presque noir. L'écran éclairé reste assez sombre pour ne pas illuminer un visage.
- La TV ne montre jamais un nom, un choix, ni « en attente de… ».

### 4.3 Le lever du jour

1. La voix : « Le soleil se lève. Ouvrez les yeux. »
2. Suspense de 3 s, puis la TV et les téléphones annoncent les morts, avec leur rôle si l'option est active. Sans mort : « Personne n'est mort cette nuit. »
3. Conséquences, dans l'ordre : chagrin d'amour, tir du Chasseur, puis à nouveau chagrin d'amour s'il le faut, succession du Capitaine.
4. On vérifie si un camp a gagné, seulement quand toutes ces conséquences sont finies.
5. Le premier jour, élection du Capitaine : 1 min de campagne, vote à main levée, l'hôte touche son nom.

### 4.4 Le débat et l'élimination

1. **Débat :** le chrono choisi au départ s'affiche en grand sur la TV et sur les téléphones. La voix prévient à 1 min et à 10 s. L'hôte peut ajouter 1 min, une fois par jour, ou passer directement au vote.
2. **Vote :** « Le temps est écoulé. À trois, désignez votre coupable. Un, deux, trois. » On vote en pointant du doigt, comme dans le jeu classique.
3. **Désignation :** l'hôte touche sur son téléphone le nom de la personne éliminée, ou « Personne ». Il confirme avec le sceau. La TV affiche « Le village a choisi Léa » pendant 8 s, avec un bouton « Corriger » chez l'hôte.
4. **Égalité :** bouton « Égalité ». Le Capitaine tranche sur son téléphone, parmi les noms cochés par l'hôte. Sans Capitaine, personne n'est éliminé.
5. Révélation de la carte, conséquences, vérification de la victoire, puis nouvelle nuit.

### 4.5 La fin

- **Le Village gagne** quand il n'y a plus de loup vivant.
- **Les Loups gagnent** dès qu'ils sont au moins aussi nombreux que les autres vivants.
- **Les Amoureux de camps opposés gagnent** s'ils sont les deux derniers vivants. Tant qu'ils sont vivants tous les deux, l'égalité de nombre ne fait pas gagner les Loups.
- Plus personne en vie : personne ne gagne.

**Le film de la partie,** sur la TV : toutes les cartes se retournent, puis chaque nuit est racontée (qui les loups ont visé, ce que la Voyante a vu, ce que la Sorcière a fait), et enfin les cartes écartées. C'est la récompense de la soirée, soigne-le.

**Points de soirée :** +5 pour chaque membre du camp vainqueur, morts compris.

## 5. Qui voit quoi

| Moment | Téléphone concerné | Autres vivants | Morts | Hôte | TV |
|---|---|---|---|---|---|
| Appel d'un personnage | Son action | Écran noir, lune discrète | Idem vivants | Idem vivants, plus « Pause » en appui long | Lune, nom du personnage appelé |
| Débat | Chrono, liste des vivants | Idem | Chrono, sa carte révélée | Idem, plus « 1 min » et « Voter » | Chrono, vivants et morts |
| Désignation | – | « Attends le verdict » | Idem | Liste des vivants | « Le village délibère » |
| Tir du Chasseur | Liste des vivants, 20 s | « Le Chasseur vise… » | Idem | Idem | Suspense |

La nuit, l'hôte n'a **aucune information de plus** que les autres. Un mort ne voit pas les rôles des vivants.

## 6. Ambiance visuelle : « Le Village »

Le jeu a son propre thème, posé sur les mêmes composants, le même sceau et les mêmes polices que le reste.

**Couleurs**

| Nom | Valeur | Usage |
|---|---|---|
| noirceur | #070A14 | fond de nuit |
| forêt | #131D30 | surfaces de nuit |
| lune | #EDE6CF | texte principal, dos des cartes |
| brouillard | #8E9BB3 | texte secondaire |
| sang | #E5484D | loups, mort ; sur `noirceur` seulement |
| sang-profond | #8F1D24 | sceau des loups, avec texte `lune` |
| aube | #E9A15B | fond du jour, avec texte `noirceur` |

**La nuit.** Une colline, un village minuscule, une fenêtre allumée par vivant ; elle s'éteint à chaque mort. La lune avance dans le ciel à mesure que les personnages sont appelés. Brume lente sur deux plans.

**Le jour.** L'aube monte derrière la même colline en 3 s. Même décor, autre lumière.

**La bascule entre les deux** est le grand moment du jeu : 4 s, avec la voix.

**Les cartes.** Un dos commun : la lune prise dans des branches. Une illustration originale par personnage, en silhouettes découpées et deux couleurs, en SVG. N'imite ni les illustrations, ni le logo, ni la typographie du jeu du commerce.

**Interdits :** gouttes de sang, crânes, police gothique, loups de dessin animé, brouillard animé qui fait ramer les téléphones.

## 7. La voix

- Fichiers audio préparés à l'avance, un par phrase, 3 variantes pour les moments fréquents. Sur Mac, la commande `say` avec une voix française peut les produire. À défaut, synthèse vocale du navigateur, avec le choix de la voix dans l'écran de test.
- **La voix ne prononce jamais un prénom :** l'écran s'en charge.
- Un seul appareil parle. S'il se déconnecte, la partie se met en pause et l'hôte peut dire « Je prends la voix ».
- Le texte dit s'affiche aussi sur la TV.
- Boutons de l'hôte : pause, reprendre, répéter la dernière phrase.
- Ton : conteur très théâtral, voix grave avec du grain (demande de Nass, 31/12). Un bruitage par moment, avant la voix : cloche et vent au soir, hurlements à l'appel des loups, chaudron, cristal, coq, tambour. Il ne dépend jamais d'un secret.

## 8. Technique

- Réutilise le socle : serveur seul décideur, phases à échéance en base, relecture chaque seconde, animations calées sur une heure commune. Aucune modification du socle sans me l'expliquer avant.
- Un appel de nuit est une phase avec trois heures fixées par le serveur : début de la voix, début de l'action, fin. La durée de l'audio est connue à l'avance.
- **Rien de secret ne quitte le serveur.** Le téléphone d'un joueur ne reçoit que son rôle, et pendant son appel, ce que son pouvoir permet de voir. Les réponses ont la même forme et une taille proche pour tous.
- Les actions de nuit ne sont appliquées qu'à l'aube, dans cet ordre : loups, protection, potion de vie, potion de mort.
- Wake Lock demandé au lancement, avec un message clair s'il est refusé.
- Rechargement en pleine nuit : retour sur le bon écran, noir ou actif.
- Joueur parti : l'hôte le retire le jour. Sa carte est révélée, les conséquences s'appliquent, sauf le tir du Chasseur.
- Les Enveloppes sont suspendues pendant toute la partie.
- Interrupteur pour retirer le jeu du menu sans redéployer.

## 9. Tests

- **Règles :** 8 à 16 joueurs ; mode exact ; mode mystère, 1 000 tirages dans la fourchette, réglages impossibles refusés ; chaque pouvoir ; deux potions la même nuit ; potion déjà utilisée ; Sorcière visée ; Salvateur deux nuits de suite ; loups en désaccord ; amoureux de camps opposés ; Chasseur amoureux ; Capitaine tué la nuit ; égalité ; chaque victoire ; personne en vie.
- **Indices :** un personnage écarté est appelé avec la même durée ; aucune réponse réseau ne contient le rôle d'un autre, une carte écartée ou un choix de nuit ; l'hôte ne reçoit rien de plus.
- **Partie complète** dans Playwright : 13 joueurs et la TV, sur Chromium et WebKit, avec un rechargement pendant un appel, un téléphone coupé 20 s et une pause la nuit.
- Les tests des autres jeux passent toujours.

## 10. Étapes de travail

**Étape A, ambiance et maquettes.** Cinq écrans avec de fausses données : choix des personnages, carte retournée, nuit côté Loup et côté Villageois endormi, lever du jour sur la TV, débat avec chrono. Plus une phrase dite par la voix. **STOP.**

**Étape B, partie jouable.** Loup-Garou, Villageois, Voyante, Sorcière, Chasseur ; modes exact et mystère ; débats réglables ; voix ; victoires ; tests. Déploie. **STOP :** test avec 4 téléphones et des joueurs simulés pour compléter la table.

**Étape C, compléments.** Petite Fille (faite le 31/12 : l'hôte la choisit, proposée d'office à 16), Cupidon et Amoureux (faits le 31/12 : Cupidon scelle deux noms, l'un après l'autre, avec 10 s de plus ; un seul nom scellé ne lie personne ; des amoureux de camps opposés ne gagnent qu'à deux). Restent Capitaine, Salvateur, film de la partie. Un par un, chacun testé et déployé. **STOP.** Tant qu'un personnage n'est pas terminé, il n'apparaît pas dans la grille, et les compositions proposées le remplacent par un Villageois.

**Joueurs simulés :** un réglage caché ajoute des joueurs automatiques, pour tester à 2 ou 3 personnes. Jamais visible en soirée.
