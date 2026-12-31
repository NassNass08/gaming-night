@DESIGN.md

# La Poste de Minuit

Application web de jeux pour un réveillon : 10 à 15 amis dans la même pièce, chacun sur son téléphone, TV facultative. Elle doit être belle, fluide et fiable.
Règles des jeux : `docs/JEUX.md` (section 3, Les Tricheurs, **hors périmètre**). Loup-Garou : `docs/LOUP-GAROU.md` fait foi. Enveloppes : `docs/enveloppes-v2/ENVELOPPES.md` fait foi pour les règles, `contenu.json` du même dossier pour les chiffres et tous les textes (règles de Trouve la règle comprises). Particularités de Next.js : `AGENTS.md`.
Visuel : `DESIGN.md` fait foi. Étapes et prompts : `docs/PROMPTS.md`.

## Méthode
- **Périmètre fermé.** Si une idée n'est pas écrite dans le brief ou dans `docs/`, ne la développe pas.
- **Une étape à la fois.** À la fin d'une étape, s'arrêter et attendre « Étape validée ».
- Ne jamais supprimer ni affaiblir un test pour le faire passer.
- Vérifier chaque écran sur de vraies captures à 375 x 667, 430 x 932 et 1920 x 1080 : `npm run captures`.

## Isolation des comptes (non négociable)
Nass a déjà un autre projet personnel sur ses comptes Supabase et Vercel. **Il ne doit jamais être modifié.**
- Ce jeu utilise un nouveau projet Vercel et un nouveau projet Supabase, tous deux nommés `gaming-night` (nom gardé par Nass). Identifiant Supabase : `awrvhkaavzmsmfzrblcg`. Contrôle : `/api/sante`.
- Avant toute migration, commande SQL, modification de variable ou déploiement : afficher le nom et l'identifiant du projet visé, et s'arrêter si ce n'est pas l'un de ces deux-là.
- Ne réutiliser aucune clé, aucun fichier `.env`, aucune liaison (`.vercel`, `supabase/.temp`) d'un autre dossier.
- Ne jamais demander une clé secrète dans la conversation.

## Skills installés dans `.claude/skills`
- `frontend-design`, `emil-design-eng`, `mobile-native` : créer les écrans et animations.
- `web-design-guidelines` : relire l'interface une fois créée.
- `supabase` : base de données. `webapp-testing` : parties simulées.
- En cas de conflit de style, `DESIGN.md` l'emporte.
- `create-next-app` a déjà servi : ne jamais le relancer ici, il écraserait `CLAUDE.md`, `DESIGN.md`, `docs/` ou `.claude/`.

## Le vrai jeu
- Le serveur décide de tout : `src/lib/moteur.ts` (déroulé, fonctions pures), `src/lib/tirage.ts` (hasard à graine), `src/serveur/base.ts` (transaction avec verrou, version), `src/app/api`.
- `src/lib/vue.ts` est la seule porte de sortie : un choix n'y passe jamais avant sa révélation. Tout ajout doit garder le test de fuite vert.
- Les Enveloppes : `src/lib/enveloppes.ts` (rythme, vagues, effets, missions, pactes, équipes, duels, accusations). Annonces et questions aux témoins : `src/lib/contenu.ts`. Un gain secret est une ligne « Lettre sous pli » : il n'entre au classement public qu'au podium, sinon le classement trahirait le destinataire.
- Minuit : `MINUIT` dans `src/lib/soiree.ts`, déroulé dans `moteur.ts` ; compte à rebours et vœux se calculent sur chaque téléphone (`sceneDe` dans `src/jeu/useJeu.ts`). Répétition : cinq appuis sur le titre « Gérer la soirée » ou « Gérer la partie ».
- Vocabulaire : la « soirée » contient les joueurs et le classement ; une « partie » est un jeu lancé dedans. Dans le code, `etat.partie` (et la colonne `partie`) est le numéro de la soirée, `etat.parties` la liste des parties, `etat.compteur` l'identifiant de la dernière, joint à chaque action.
- Commandes de l'hôte : `agir` dans `moteur.ts`, menus dans `src/ecrans/Guichet.tsx`. On n'efface rien : une partie annulée garde son statut et ses manches (`ecartees`), les points se corrigent par une ligne inverse (`contrePasser`). Toute commande laisse une phrase pour tous (`aviser`).
- Le téléphone relit l'état (`src/jeu/useJeu.ts`), jamais Supabase Realtime. Une seule variable : `DATABASE_URL`, secrète.
- Les écrans servent aux maquettes et au vrai jeu : `partie.vrai` n'existe que dans le vrai jeu.
- Loup-Garou : `src/lib/loup.ts` (personnages, composition), `src/lib/village.ts` (déroulé, pouvoirs, `vueLoup`), `src/loup/` (écrans, `conteur.ts` pour la voix). Phrases et durées : `src/lib/voix.json`, un mp3 par phrase dans `public/voix`, un par bruitage dans `public/sons` (`DECORS` dans `village.ts`) ; tout se refabrique avec `scripts/conteur`. Compter les loups avec `estLoup`, jamais `=== "loup"`. Un personnage de plus : une ligne dans `loup.ts` et `PRETS`, sa place dans `ORDRE`, son écran dans `Pouvoir`. Joueurs simulés et interrupteur du jeu : cinq appuis sur « Gérer la soirée ». Captures : `scripts/captures-village.cjs`, base locale seulement.
- Tests : `npm test`, puis `npm run e2e` sur une base Postgres locale (migration dans `supabase/migrations`).

## Univers
Un bureau de poste clandestin qui n'ouvre qu'une nuit par an. Ce qui est secret est une lettre cachetée, ce qui est décidé reçoit un cachet, chaque jeu a son timbre.
- Couleurs : nuit `#0E1B3D` (fond), papier `#F2F4EC` (lettres), cire `#E8432E` (jamais de petit texte), cire sombre `#B8301D` (texte rouge sur papier, ou fond sous un texte clair), or `#FFC23C` (rare : minuit, victoire), brume `#9FB0DA` (texte secondaire sur nuit).
- Big Shoulders Display pour titres, chiffres et chronos ; Instrument Sans pour le reste.
- Bords dentelés, oblitérations, cachets de cire, liserés par avion. Tout en SVG et CSS, original.
- Interdits : cartes blanches arrondies, dégradé violet, verre dépoli, emoji à la place d'icônes.

## Le geste signature : le cachet
- Une décision importante se prend doigt appuyé : la cire se répand 700 ms, puis le sceau claque (son, vibration). Relâcher avant annule.
- Un secret se lit doigt posé sur la lettre ; elle se replie au relâchement.
- Toujours une alternative au clavier (maintenir Espace ou Entrée, ou un appui bref puis confirmer). Composants : `Cachet`, `Lettre` ; `Sceller` (sceau de 96 px, une seule décision), `Tuiles` et `Pli` (plusieurs choix).

## Règles d'écran
- Une seule question par écran : « je fais quoi, là ? ». Consigne de 8 mots maximum.
- Action principale en bas, cible de 56 px minimum.
- Aucun défilement à 375 x 667, sauf les listes. Texte de 20 px minimum pendant un jeu.
- Aucun rôle ne se devine en regardant un téléphone de loin.
- L'attente n'est jamais vide : montrer qui a répondu, jamais quoi.
- Révélations de 2 à 4 s, le reste en moins de 250 ms. Animer seulement `transform` et `opacity`. Respecter `prefers-reduced-motion`.
- Le bouton « ? » ouvre le règlement de tous les jeux depuis n'importe quel écran (`src/lib/reglement.ts`, à garder fidèle à `docs/JEUX.md`).
- Une liste ne coupe jamais une ligne : utiliser `Liste`.
- Tutoiement, ton complice, boutons qui commencent par un verbe.
