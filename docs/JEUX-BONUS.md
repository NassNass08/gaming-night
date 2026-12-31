# Deux jeux en plus : Les Lettres anonymes et Chiche !

Règles communes : les Enveloppes sont suspendues pendant le jeu et les missions gelées. L'hôte peut mettre en pause, passer une étape ou arrêter. Un téléphone rechargé revient au même écran. Les deux jeux se jouent aussi sans TV.

---

# A. Les Lettres anonymes

Chacun écrit une anecdote ou un aveu sur lui-même. L'app ouvre les lettres une par une, sans signature. Tout le monde vote : qui l'a écrite ?

**Joueurs :** 5 à 16. **Durée :** environ 20 min à 13. **Objet principal :** une enveloppe cachetée qui s'ouvre.

## Déroulé

| Étape | Durée | Téléphone | TV |
|---|---|---|---|
| 1. Écriture | 4 min, ou dès que tous ont fini | 3 sujets au choix, une lettre de 200 caractères au maximum | nombre de lettres reçues, jamais les noms |
| 2. Lecture | 10 s au moins | la lettre | la lettre en grand |
| 3. Vote | 30 s, ou dès que tous ont voté | on choisit un joueur | la lettre et le chrono |
| 4. Révélation | jusqu'à « Lettre suivante » | l'auteur, les points | les votes apparaissent, puis l'auteur |

- **Nombre de lettres :** une par joueur à partir de 8 joueurs, deux en dessous. Toutes sont lues, dans un ordre aléatoire. Avec deux lettres par joueur, jamais deux de suite du même auteur.
- **L'auteur vote aussi**, pour ne pas se trahir. Son vote ne rapporte rien. Personne ne voit son propre nom dans la liste ; l'écran de l'auteur est identique à celui des autres.
- **Retirer sa lettre :** possible tant qu'elle n'est pas ouverte. Elle disparaît sans aucun message.
- **Passer une lettre :** l'hôte peut le faire à tout moment. L'auteur n'est pas révélé, aucun point.
- Consigne affichée à l'écriture : « Parle de toi, pas des autres. N'écris que ce que tu acceptes de raconter ce soir. »

## Points

| Qui | Quand | Points |
|---|---|---|
| Un votant | il trouve l'auteur | 2 |
| L'auteur | par personne qui a voté pour quelqu'un d'autre | 1, avec 4 au maximum par lettre |

Ne pas voter ne rapporte rien à personne. Avec deux lettres par joueur, tous ces points sont divisés par deux : 1 pour le votant, 2 au maximum pour l'auteur, soit 1 point pour deux personnes trompées, arrondi à l'inférieur.

## Secret et vie privée

- L'identité de l'auteur n'est jamais envoyée à un autre téléphone ni à la TV avant la révélation, pas même à l'hôte.
- Les lettres sont effacées de la base à la fin du jeu. Elles n'apparaissent ni dans le récapitulatif, ni dans les journaux du serveur.
- Le texte est affiché comme du texte simple, jamais comme du HTML.

## Cas limites

- Lettre non écrite à la fin du temps : le joueur vote quand même. Un brouillon n'est jamais envoyé sans son accord.
- Auteur parti : sa lettre est retirée si elle n'est pas ouverte ; sinon le vote se termine normalement.
- Moins de 4 lettres : l'app propose 2 minutes de plus ou d'arrêter.
- Retardataire : il vote, sans écrire.

## Sujets

Trois au hasard par joueur, avec un bouton « Autres sujets ».

```json
["Mon pire moment de 2026.","Ce que je n'ai jamais avoué à cette table.","Ma plus grosse honte en public.","Le mensonge que je répète depuis des années.","La chose la plus chère que j'ai cassée.","Mon pire rendez-vous.","Une peur ridicule que j'ai vraiment.","La chanson que j'écoute en cachette.","Mon dernier achat complètement inutile.","Une bêtise d'enfance que mes parents ignorent.","Le message envoyé à la mauvaise personne.","Ce que je fais quand je suis seul chez moi.","Mon talent le plus inutile.","La pire excuse que j'ai inventée.","Un truc que tout le monde aime et que je déteste.","La fois où j'ai fait semblant de comprendre.","Mon moment préféré de 2026.","Ma résolution que je ne tiendrai jamais.","La chose la plus bizarre que j'ai mangée.","Le jour où j'ai eu le plus de chance.","Une célébrité que j'ai croisée, ou presque.","Le surnom que je voudrais oublier.","Ce que j'ai fait de plus fou par amour.","Mon plus gros fou rire au mauvais moment."]
```

---

# B. Chiche !

Deux équipes surenchérissent sur un défi : « On cite 9 fromages. » « Nous, 12 ! » « Chiche ! » L'équipe qui a annoncé le plus doit le prouver.

**Joueurs :** 4 à 16. **Durée :** environ 10 min. **Objet principal :** le nombre annoncé, énorme, sur un jeton d'or.

## Préparation

- Deux équipes au hasard, de tailles égales à un près. L'hôte peut échanger des joueurs en les touchant.
- 3, 5 ou 7 manches, 5 par défaut.
- À chaque manche, un **capitaine** différent par équipe. Lui seul a les boutons ; les autres lui crient leurs conseils.

## Une manche

1. **Le défi** s'affiche 5 s chez tout le monde, avec sa durée.
2. **Les enchères.** Les équipes ouvrent chacune à leur tour d'une manche à l'autre. La première annonce au moins le minimum du défi. Ensuite, chaque capitaine a 12 s pour annoncer plus, avec +1, +2 ou +5, ou dire **« Chiche ! »**.
   - L'équipe qui ouvre ne peut pas dire « Chiche ! ».
   - Pas de réponse à l'ouverture : l'app annonce le minimum. Pas de réponse ensuite : cela vaut « Chiche ! ».
   - Au bout de 10 annonces, l'équipe suivante dit « Chiche ! » automatiquement.
3. **La preuve.** L'équipe qui a annoncé le nombre se prépare 5 s, puis joue le défi pendant sa durée. Le capitaine adverse compte : un grand bouton +1, et un petit bouton pour annuler le dernier.
   - Les répétitions et les mauvaises réponses ne comptent pas. On se fait confiance.
   - Le nombre est atteint : réussite immédiate. Le temps est écoulé : échec.
4. **Le résultat.** Réussite : la manche est gagnée par l'équipe qui a joué. Échec : elle est gagnée par l'autre.

En cas de dispute, l'hôte peut rejouer la manche avec un autre défi. Les points de la manche sont alors retirés.

## Points

- Chaque membre de l'équipe qui gagne une manche : 1 point.
- Chaque membre de l'équipe qui gagne la partie : 2 points de plus.

## Cas limites

- Capitaine déconnecté 10 s : un autre membre de l'équipe le remplace, le chrono de l'étape repart.
- Équipe de moins de 2 joueurs présents : l'hôte rééquilibre ou arrête.
- Retardataire : il rejoint la plus petite équipe à la manche suivante.
- « Chiche ! » et surenchère ne peuvent pas arriver ensemble : un seul capitaine a la main. Un double appui compte une fois.
- Un défi ne revient pas dans la soirée tant qu'il en reste.
- L'hôte peut toucher « Autre défi » avant la première annonce, par exemple si personne ne veut faire de pompes.

## Défis

`minimum` est la première annonce possible. `duree` est en secondes. L'app affiche : « Chiche de… » suivi de `texte`.

```json
[
{"texte":"citer des films de Noël","minimum":4,"duree":30},
{"texte":"citer des fromages français","minimum":6,"duree":30},
{"texte":"citer des capitales d'Europe","minimum":6,"duree":30},
{"texte":"citer des marques de voitures","minimum":8,"duree":30},
{"texte":"citer des pays d'Afrique","minimum":6,"duree":30},
{"texte":"citer des sports olympiques","minimum":8,"duree":30},
{"texte":"citer des super-héros","minimum":6,"duree":30},
{"texte":"citer des acteurs et actrices français","minimum":6,"duree":30},
{"texte":"citer des prénoms qui commencent par M","minimum":8,"duree":30},
{"texte":"citer des chansons françaises avec un prénom dans le titre","minimum":3,"duree":45},
{"texte":"citer des mots qui riment avec « minuit »","minimum":5,"duree":30},
{"texte":"citer des émissions de télé","minimum":6,"duree":30},
{"texte":"citer des choses qu'on trouve dans une salle de bains","minimum":8,"duree":30},
{"texte":"citer des villes françaises au bord de la mer","minimum":6,"duree":30},
{"texte":"citer des événements de 2026","minimum":4,"duree":45},
{"texte":"citer des plats italiens","minimum":6,"duree":30},
{"texte":"citer des dessins animés de notre enfance","minimum":6,"duree":30},
{"texte":"citer des instruments de musique","minimum":8,"duree":30},
{"texte":"inventer des excuses pour arriver en retard","minimum":5,"duree":30},
{"texte":"trouver des compliments pour l'équipe d'en face","minimum":6,"duree":30},
{"texte":"trouver des résolutions impossibles à tenir","minimum":5,"duree":30},
{"texte":"rapporter des objets bleus","minimum":4,"duree":60},
{"texte":"rapporter des objets plus vieux que nous","minimum":2,"duree":60},
{"texte":"enchaîner des refrains différents, au moins cinq mots chacun","minimum":3,"duree":45},
{"texte":"mimer des animaux que votre équipe devine","minimum":4,"duree":45},
{"texte":"faire des squats, tous ensemble et en rythme","minimum":10,"duree":30},
{"texte":"faire des pompes, un seul joueur choisi par l'équipe","minimum":8,"duree":45},
{"texte":"faire des pompes, en additionnant toute l'équipe","minimum":15,"duree":30},
{"texte":"citer des joueurs de l'équipe de France de football, de toutes les époques","minimum":8,"duree":30},
{"texte":"citer des champions du monde 1998 ou 2018","minimum":6,"duree":30},
{"texte":"citer des pays qui finissent par un A","minimum":5,"duree":30},
{"texte":"citer des pays qui finissent par un E","minimum":8,"duree":30},
{"texte":"citer des clubs de football européens","minimum":10,"duree":30},
{"texte":"citer des sportifs français, sans aucun footballeur","minimum":6,"duree":30},
{"texte":"citer des départements français","minimum":8,"duree":30},
{"texte":"citer des stations de métro parisiennes","minimum":8,"duree":30},
{"texte":"citer des rappeurs ou rappeuses français","minimum":6,"duree":30},
{"texte":"citer des films avec un numéro dans le titre","minimum":4,"duree":45},
{"texte":"citer des marques qu'on trouve dans un supermarché","minimum":10,"duree":30},
{"texte":"citer des animaux qui commencent par C","minimum":6,"duree":30},
{"texte":"citer des fruits et légumes verts","minimum":6,"duree":30},
{"texte":"citer des séries","minimum":8,"duree":30},
{"texte":"citer des jeux vidéo","minimum":8,"duree":30},
{"texte":"citer des présidents de la République française","minimum":5,"duree":30},
{"texte":"citer des métiers qui finissent par « eur »","minimum":8,"duree":30},
{"texte":"dire « Bonne année » dans des langues différentes","minimum":3,"duree":45},
{"texte":"faire des jongles avec une boule de papier, avec le pied","minimum":3,"duree":45},
{"texte":"lancer des boulettes de papier dans un saladier à trois mètres","minimum":3,"duree":45},
{"texte":"empiler des gobelets vides en une seule tour","minimum":6,"duree":45},
{"texte":"se passer un coussin sans les mains","minimum":6,"duree":45}
]
```
