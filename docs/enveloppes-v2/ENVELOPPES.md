# Les Enveloppes, version 2

Ce fichier remplace toutes les règles précédentes des Enveloppes. Les textes et les valeurs sont dans `contenu.json` ; en cas d'écart, `contenu.json` fait foi pour les chiffres.

- `catalogue-enveloppes.html` : les 76 lettres et un simulateur de soirée. Il montre les destinataires ; l'app ne le fait jamais.
- `parcours-enveloppes.html` : le style et l'enchaînement des écrans. Il date d'avant la version 2 : pour les règles et le rythme, suivre ce fichier.

## 1. But

Finir premier du classement de la soirée. Les lettres font parler, agir et douter les joueurs entre deux jeux. Rien n'est obligatoire. Le jeu continue si quelqu'un ignore son téléphone.

## 2. Quand elles tombent

- Seulement en **temps libre**. Pendant un jeu, dont le Loup-Garou : aucune vague, aucune accusation, tous les chronos des lettres gelés. Si l'hôte lance un jeu, une lettre déjà ouverte se termine d'abord (45 s au plus) ; une lettre fermée est rangée.
- Première vague après 8 min, puis toutes les 6 à 15 min au hasard. Reprise 2 min après un jeu.
- Taille d'une vague : 1 à 5 joueurs, selon les poids `rythme.tailles`.
- Une vague de 2 à 5 est **liée** une fois sur deux : un duel, un pacte ou une équipe de cette taille exacte. Sinon, lettres séparées, tirées selon `mixSeul`. S'il ne reste aucune lettre liée de cette taille, lettres séparées.
- Priorité à ceux qui ont le moins reçu. Écart maximum de 2 lettres, jamais deux vagues de suite pour la même personne. S'il n'y a pas assez de joueurs éligibles, la vague est plus petite.
- Un texte ne sert qu'une fois, sauf une trahison : deux fois, avec d'autres prénoms. Plus de lettre disponible : plus de vague.
- L'hôte peut fixer une heure de fin (1 h à 4 h, heure de Paris). Passé cette heure, plus aucune vague ; lettres, pactes et missions en cours se terminent. Par défaut : pas de fin.
- Un joueur absent est sauté. Un retardataire démarre au minimum de lettres reçues par les autres.
- L'hôte dispose de : une enveloppe maintenant, pause, moins souvent, et la liste des lieux disponibles.

## 3. Arrivée

1. La TV, ou le téléphone de l'hôte, joue un son et annonce le **nombre** de lettres, jamais les noms : « Trois lettres viennent d'arriver. »
2. Tout le monde ouvre une enveloppe identique, avec le même geste. Ceux qui n'ont rien lisent une phrase d'ambiance.
3. Une lettre attend 3 min. Une fois ouverte : 45 s pour choisir. Sans choix à la fin du temps, le serveur tire A ou B au hasard, une seule fois : lettre ouverte sans réponse, lettre jamais ouverte par un joueur présent, pacte sans réponse après ses 5 min. Le joueur seul l'apprend, avec le choix tiré, dans son courrier. Joueur absent (son téléphone n'a donné aucun signe depuis l'arrivée de la vague) : lettre rangée et proposée plus tard, sans pénalité ; dans un pacte, il compte comme B, comme un joueur parti ; de même si l'hôte ferme la soirée avant l'heure. Un jeu lancé pendant la vague range aussi les lettres fermées.
4. La conséquence est annoncée sans nommer le destinataire, sauf si la lettre le prévoit.

## 4. Les six familles

| `type` | Nombre | Principe |
|---|---|---|
| `mission` | 38 | accepter et réussir en 20 min, ou refuser pour 1 point |
| `dilemme` | 13 | choix A ou B, effet immédiat |
| `trahison` | 5 | choix A ou B, souvent au détriment d'un autre |
| `groupe` (« Pacte ») | 9 | 2 à 5 joueurs choisissent en secret, on compte les traîtres |
| `equipe` | 5 | mission commune, parfois avec un saboteur |
| `duel` | 6 | deux ordres opposés sur la même personne |

**Missions.** Une seule en cours par joueur, équipes et duels compris. `validateur` : `X` (valeur par défaut) ou `temoin`. Le joueur déclare sa réussite ; X, ou un témoin tiré au sort, confirme sur son téléphone. Personne n'est sollicité avant. Échec, délai dépassé ou refus de confirmer : 0 point.

**Pactes.** A trahit, B est loyal. On compte les A et on lit la ligne de `bareme` : `2+` signifie 2 ou plus. `cible` donne les points de la personne visée. Résultat dès que tous ont répondu, au plus tard 5 min après l'arrivée. Pour les pactes seulement, ce délai remplace les 45 s, afin de laisser le temps d'aller négocier. `membresConnus` dit si les noms des autres sont affichés. `reveler` : `tous` affiche tous les membres à tout le monde, `loyaux` les loyaux à tout le monde, `loyaux_a_X` les loyaux à X seul.

**Équipes.** 15 min. Un témoin hors de l'équipe valide. Le saboteur est seul à connaître son rôle : l'équipe réussit, chaque membre loyal gagne `reussite` et le saboteur 0 ; elle échoue, le saboteur gagne `siEchec` et les autres 0. Les membres savent si un saboteur existe, car le texte le dit.

**Duels.** Les deux joueurs reçoivent A et B au hasard. Chacun sait qu'il a un adversaire, pas lequel. X n'est pas prévenu. Après 10 min, l'app pose `question` à X. Oui : A gagne. Non : B gagne. Sans réponse en 2 min : personne. X n'est visé que par un duel à la fois.

## 5. Démasquer

- 3 essais par joueur pour toute la soirée. On accuse à voix haute, puis on choisit le nom sur son téléphone et on confirme.
- **Juste** : la mission est perdue, l'accusateur gagne 2 points et garde son essai.
- **Faux** : l'essai est perdu, l'accusé gagne 1 point.
- Concerne les missions solo acceptées et en cours. Mission avec `auGrandJour: true` : essai rendu, aucun point.
- Un joueur n'accuse la même personne qu'une fois par soirée.
- Accusation et réussite simultanées : la première reçue par le serveur l'emporte.
- Le résultat s'affiche à l'accusateur et à l'accusé seulement.

## 6. Autres champs de `contenu.json`

- `effets` : liste de `cible` et `points`. Cibles : `moi`, `X`, `Y`, `tous`, `autres` (tous sauf moi), `premier`, `dernier`, `trois_premiers`, `trois_derniers`, `hasard`.
- `hasard` : effet appliqué selon `chance`. `differe` : effet appliqué à minuit.
- `condition` : si elle est fausse, la lettre n'est pas tirée.
- `revelerSi` : ce choix affiche le nom du destinataire à tous.
- `annonceSuspects` : l'app annonce les deux noms, dans un ordre aléatoire, sans dire lequel.
- `revelation: dernier_voleur` : le nom est donné au destinataire seul.
- `lieu` : une lettre dont le lieu est désactivé n'est pas tirée.
- `ton` : information d'ambiance, sans effet.
- `{X}` et `{Y}` : joueurs actifs différents, jamais un destinataire de la même lettre. `{equipe}` : les autres membres. `{premier}` : le premier du classement. À égalité, tirage au sort.

## 7. Limites de points

Un joueur perd des points au plus **2 fois** et **4 points au total** dans la soirée, toutes lettres confondues. Un joueur qui a atteint la limite n'est plus tiré comme cible d'une perte. Si la cible est imposée (premier, trois premiers), la perte est réduite à ce qui reste permis. Aucun total sous 0. Le gain du voleur ne change pas.

## 8. Minuit

À 23 h 50, `enveloppeDeMinuit` s'ouvre chez tout le monde : vote de 60 s, majorité, égalité = A. Si un jeu est en cours, le vote attend sa fin. Les effets différés s'appliquent à minuit.

## 9. Secret

Le serveur n'envoie à un téléphone que ce que son joueur a le droit de savoir. Ne doivent jamais apparaître dans les réponses réseau des autres, ni de la TV : destinataires, choix, missions, saboteur, adversaire de duel, membres d'un pacte à membres inconnus.
