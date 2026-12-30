# Édition Nouvel An : application premium pour le 31 au soir

## Le parti pris

Trois jeux très soignés plutôt que huit moyens.

| Priorité | Jeu | Pourquoi |
|---|---|---|
| 1 | **Partage ou Vol**, avec une Grande Finale après minuit | le plus simple à fiabiliser, le plus fort en révélations |
| 2 | **Les Enveloppes**, toute la soirée, avec l'Enveloppe de minuit | la signature de la soirée |
| 3 | **Trouve la règle** | peu de code, gros fous rires, jouable sur papier en secours |

Les Tricheurs, Loup-Garou et Undercover attendront une prochaine soirée.

## Ce que tu fais, toi

**Ce soir**
1. Décompresse `poste-de-minuit.zip` : tout y est déjà. Sinon, crée un dossier avec `DESIGN.md` à la racine et, dans un sous-dossier `docs` : `JEUX.md` (le fichier `JEUX-retenus.md` renommé) et `contenu.json`.
2. Crée un projet Supabase en région européenne et un compte Vercel.
3. Lance les étapes 1 et 2. Le style est déjà choisi, tu valides seulement.

**Demain**

| Heure limite | Ce qui doit être validé | Sinon |
|---|---|---|
| 10 h | Étape 2 : Partage ou Vol sur 3 téléphones | on ne passe pas à la suite, on répare |
| 13 h | Étape 3 : Les Enveloppes | seulement les dilemmes, sans missions |
| 15 h | Étape 4 : Trouve la règle | jouer sur papier, avec les règles de `contenu.json` |
| 17 h | Étape 5 : répétition | |
| **17 h 30** | **Gel. Plus aucune modification** | revenir à la dernière version validée dans Vercel |

Colle un prompt à la fois. Après chaque « Étape validée », tape `/clear`.

## Déroulé de la soirée

1. **Accueil :** QR code, prénom, et les enveloppes commencent.
2. **Trouve la règle** pour se dégeler.
3. **Partage ou Vol,** 4 manches, vers 23 h.
4. **23 h 50 :** l'Enveloppe de minuit, un vote de toute la table.
5. **Minuit :** compte à rebours sur tous les écrans.
6. **Après minuit :** la Grande Finale, puis le podium.

---

## Étape 1. Style et maquettes jouables

```text
Nous construisons en une journée une application web de jeux pour un réveillon : 10 à 15 amis dans la même pièce, chacun sur son téléphone, écran TV facultatif. Elle doit être belle, fluide et fiable. Le périmètre est fermé : si une idée n'est pas écrite ici, ne la développe pas.

Lis docs/JEUX.md (sections 1, 2, 4, 5 et 6 ; la section 3, Les Tricheurs, est hors périmètre) et docs/contenu.json. Lis DESIGN.md en entier : il fait foi pour tout ce qui est visuel.

SKILLS. Regarde d'abord dans .claude/skills et installe seulement ceux qui manquent :
npx skills add anthropics/skills --skill frontend-design --skill webapp-testing -a claude-code -y
npx skills add emilkowalski/skill --skill emil-design-eng --skill mobile-native -a claude-code -y
npx skills add supabase/agent-skills --skill supabase -a claude-code -y
npx skills add vercel-labs/agent-skills --skill web-design-guidelines -a claude-code -y

CLAUDE.md. S'il existe déjà, complète-le sans rien retirer. Il commence par la ligne « @DESIGN.md », pour qu'il soit chargé à chaque session. Puis une page : périmètre fermé, règles d'écran ci-dessous, « une étape à la fois, attendre "Étape validée" ».

UNIVERS : « La Poste de Minuit ». Un bureau de poste clandestin qui n'ouvre qu'une nuit par an. Tout ce qui est secret est une lettre cachetée, tout ce qui est décidé reçoit un cachet, chaque jeu a son timbre.
- Couleurs : nuit #0E1B3D (fond), papier #F2F4EC (lettres), vermillon #E8432E (cire), vermillon foncé #B8301D (texte rouge sur papier, ou fond sous un texte clair), or #FFC23C (accent rare : minuit, victoire), brume #9FB0DA (texte secondaire sur nuit). Le vermillon clair ne porte jamais de petit texte.
- Polices Google via next/font : Big Shoulders pour les titres, chiffres et chronos ; Instrument Sans pour le reste.
- Formes : bords dentelés de timbre, oblitérations, cachets de cire, liserés de courrier par avion. Pas de cartes blanches arrondies, pas de dégradé violet, pas de verre dépoli, pas d'emoji à la place d'icônes. Tout en SVG et CSS, original.

LE GESTE SIGNATURE : le cachet. Partout, une décision importante se prend en gardant le doigt appuyé : la cire se répand sous le doigt pendant 700 ms, puis le sceau claque, avec un son et une vibration si le téléphone le permet. Relâcher avant annule. Pour lire un secret, on garde le doigt sur la lettre ; elle se replie au relâchement. Soigne ce composant plus que tout le reste, avec une alternative au clavier.

RÈGLES D'ÉCRAN
- Une seule question par écran : « je fais quoi, là ? ». Consigne de 8 mots maximum, action principale en bas, cible de 56 px minimum.
- Aucun défilement à 375 x 667, sauf les listes. Texte de 20 px minimum pendant un jeu.
- Aucun rôle ne se devine en regardant un téléphone de loin.
- L'attente n'est jamais vide : montre qui a répondu, jamais quoi.
- Révélations de 2 à 4 s, le reste en moins de 250 ms. Anime seulement transform et opacity. Respecte prefers-reduced-motion.
- Tutoiement, ton complice, boutons qui commencent par un verbe.

À LIVRER. Projet Next.js (App Router, TypeScript strict, Tailwind, Motion). Composants définitifs, alimentés par de fausses données, sans base de données :
1. /maquettes : le parcours d'un joueur, cliquable, chronos actifs. Accueil, prénom, salon qui se remplit, temps libre, arrivée puis ouverture d'une enveloppe, Partage ou Vol (rencontre, négociation, choix, révélation), Trouve la règle (vue enquêteur, suspect, arbitre), compte à rebours de minuit, Grande Finale, podium.
2. /maquettes/mur : 13 téléphones et la TV côte à côte au même instant, avec un curseur de phase.
3. Un bouton « Pire cas » : « Marie-Charlotte de la Rochefoucauld », « Jo », deux Léa, 15 joueurs, égalités.

Commence par le composant cachet et la révélation de Partage ou Vol, montre-les-moi, puis continue sans attendre.

Quand les écrans sont finis, lance web-design-guidelines sur leurs fichiers et corrige. Ses règles servent à la qualité et à l'accessibilité ; en cas de conflit de style, DESIGN.md l'emporte.

Regarde vraiment tes captures à 375 x 667, 430 x 932 et 1920 x 1080 et corrige. Déploie sur Vercel et donne-moi l'adresse de production. STOP : attends mes retours, puis « Étape validée ».
```

---

## Étape 2. Socle et Partage ou Vol

```text
Étape 2 : le vrai jeu. Lis CLAUDE.md, docs/JEUX.md sections 1 et 4, et les composants existants. Montre-moi un plan de 15 lignes maximum, puis code sans attendre.

ARCHITECTURE, choisie pour sa fiabilité :
- Le serveur décide de tout. Route Handlers, transaction avec verrou sur la soirée, numéro de version.
- PAS de Supabase Realtime. Chaque téléphone relit son état chaque seconde pendant un jeu, toutes les 4 s en temps libre, et tout de suite au retour au premier plan. Rien quand la page est masquée. Si la version n'a pas changé, la réponse est minuscule.
- Révélations synchronisées : le serveur fixe l'heure de début 2 s dans le futur, chaque téléphone lance l'animation à cette heure, corrigée de son décalage d'horloge.
- Échéances en base. Une fois passée, la première requête reçue fait avancer la partie, une seule fois.
- Deux couches : la soirée (joueurs, journal de points, temps libre ou jeu en cours) et le jeu. Un jeu reçoit des joueurs et rend des points.
- Règles en fonctions pures, hasard à graine enregistrée.
- Pas d'authentification Supabase : un jeton aléatoire par joueur en cookie httpOnly, empreinte en base. RLS activé sans aucune politique, clé secrète côté serveur seulement, entrées validées avec Zod, identifiant unique par action.

À CONSTRUIRE
1. Soirée : code à 4 lettres, QR code, salon, temps libre, TV. L'hôte joue aussi, et peut lancer, passer, mettre en pause, retirer un joueur, corriger un score. Reprise après rechargement. Code de reprise pour changer de téléphone. Un autre joueur peut reprendre le rôle d'hôte après 30 s d'absence.
2. Partage ou Vol : 4 manches, selon docs/JEUX.md.
3. La Grande Finale : une entrée séparée du menu, disponible quand les 4 manches sont finies. Paires selon le classement, cagnotte de 6, ou de 10 si la table l'a voté. Le bonus Cœur pur tombe après elle, ou au podium si elle n'a pas lieu.
4. Podium.

TESTS
- Vitest : 8 à 16 joueurs, pas d'adversaire répété en 4 manches, jamais deux fois le même parieur, table des résultats, absence de choix, départ en cours.
- Playwright : 13 navigateurs et une TV, sur Chromium et WebKit. Rechargement en plein choix, 20 s hors ligne, 13 choix dans la même seconde, double appui.
- Fuite : aucune réponse réseau ne contient le choix d'un autre avant la révélation.

Dis-moi exactement quelles variables saisir dans .env.local et dans Vercel. Ne me demande jamais de coller une clé secrète ici.

Déploie, pose l'étiquette git « ok-2 » après ma validation. STOP : je teste avec un iPhone et un Android.
```

---

## Étape 3. Les Enveloppes et minuit

```text
Étape 3 : le jeu de fond. Lis CLAUDE.md, la section 5 de docs/JEUX.md et docs/contenu.json. Pour cette édition, contenu.json remplace la bibliothèque de JEUX.md : seulement des dilemmes, des missions et l'enveloppe de minuit. Pas de pouvoirs, ni de chaînes, ni de duos.

À CONSTRUIRE
1. Le moteur d'effets, exactement selon les champs de contenu.json : effets, hasard, differe, mission, revelerSi, condition. Chaque effet et chaque condition est une fonction testée. Une même personne ne perd des points par une enveloppe qu'une fois ; aucun total sous 0.
2. Le rythme : une vague toutes les 5 à 8 min de temps libre, une ou deux enveloppes, par tours pour que personne ne soit oublié. Suspendu pendant un jeu, missions gelées. Jamais deux fois le même texte. Quand le paquet est épuisé, plus de vague.
3. L'arrivée : la TV ou le téléphone de l'hôte joue un son et affiche « Une enveloppe vient d'arriver ». Tout le monde ouvre une lettre identique ; une seule contient un choix, les autres une phrase d'ambiance. Écris 30 de ces phrases.
4. Les commandes de l'hôte : une enveloppe maintenant, pause, moins souvent.
5. Minuit, heure de Paris :
   - à 23 h 50, l'Enveloppe de minuit s'ouvre chez tout le monde pour un vote de 60 s ;
   - à 23 h 59, compte à rebours plein écran sur tous les téléphones et la TV, calculé localement : il doit marcher même si le réseau est saturé ;
   - à minuit, le grand spectacle, le seul moment où l'or envahit l'écran. Puis les effets différés tombent ;
   - si un jeu est en cours à 23 h 50, préviens l'hôte. Son bouton « Minuit d'abord » met le jeu en pause et le reprend ensuite.
   - Réglage caché pour l'hôte : simuler minuit dans 2 minutes, pour la répétition.

TESTS, horloge simulée : soirée de 20 h à 1 h 30 avec 10, 13 et 15 joueurs, jeux lancés à des moments variés, minuit pendant un jeu, minuit sans réseau, retardataire, départ, chaque enveloppe. Le destinataire n'apparaît jamais dans les réponses réseau des autres. Rejoue les tests de l'étape 2.

Déploie, étiquette « ok-3 » après ma validation. STOP.
```

---

## Étape 4. Trouve la règle

```text
Étape 4 : Trouve la règle. Lis CLAUDE.md, la section 2 de docs/JEUX.md et les 20 règles de docs/contenu.json. Ne modifie ni le socle, ni les autres jeux.

À construire : 4 manches, équipes et arbitres selon le tableau, vues enquêteur, suspect, arbitre, hôte et TV, chrono en pause pendant un essai, 3 essais, annulation de manche.

Tests : répartition de 8 à 16 joueurs, points par essai, plafond de fautes, arbitre déconnecté, chrono fini pendant un essai. La règle n'arrive jamais sur le téléphone d'un enquêteur avant la révélation. Une partie à 13 dans Playwright. Rejoue tous les tests.

Prévois un interrupteur pour retirer ce jeu du menu sans redéployer. Déploie, étiquette « ok-4 » après ma validation. STOP.
```

---

## Étape 5. Répétition et gel

```text
Étape 5 : aucune nouvelle fonctionnalité.

1. Joue 3 réveillons complets simulés à 11, 13 et 15 joueurs, avec rechargements, coupures réseau, retardataire, départ, hôte absent.
2. Vérifie que la clé publique de Supabase ne donne accès à rien.
3. Lance web-design-guidelines sur toute l'interface, puis relis chaque écran sur captures. Corrige les débordements et les textes flous.
4. Crée /check, lisible sur téléphone : base, temps de réponse, décalage d'horloge.
5. Écris SOIREE.md, une page : lancer, relancer, changer d'hôte, revenir à la version précédente dans Vercel.

Pour chaque bug : un test qui le reproduit, puis la correction. Donne les résultats réels et ce que tu n'as pas pu vérifier.

Termine par une répétition de 10 minutes pour 3 vrais téléphones, dont « minuit dans 2 minutes ». Après elle, plus aucune modification sans mon accord.
```

---

## Avant l'arrivée des invités

- Ouvre l'application et `/check` à 18 h.
- Affiche le QR code de l'adresse de **production**, pas de prévisualisation.
- Téléphone de l'hôte branché, son activé, relié à une enceinte.
- Donne le Wi-Fi à tout le monde : le réseau mobile peut saturer à minuit.
- Garde les 20 règles et une feuille de scores sur papier, au cas où.
