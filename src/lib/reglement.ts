import type { Motif } from "@/components/Timbre";

export type Chapitre = { motif: Motif; nom: string; accroche: string; etapes: string[]; points: [quoi: string, combien: string][]; bon: string[]; conseil: string };

/** Les règles de docs/JEUX.md, racontées. Tout chiffre modifié là-bas se modifie ici. */
export const REGLEMENT: Chapitre[] = [
  {
    motif: "poste",
    nom: "La soirée",
    accroche: "Une nuit, un guichet, et tes amis prêts à te vendre pour deux points.",
    etapes: [
      "Entre deux jeux, des enveloppes tombent. Ne range pas ton téléphone trop loin.",
      "L'hôte lance un jeu quand il veut. Tout le monde joue, personne n'est éliminé.",
      "Juste avant minuit, la table vote : 5 points pour tous, ou une finale plus chère.",
      "Grande Finale : le 1er affronte le 2e, le 3e le 4e, et ainsi de suite. Puis podium.",
    ],
    points: [["Tes points sous pli", "ajoutés au podium"], ["Ton total, même après un désastre", "0 minimum"]],
    bon: ["Pour décider, garde le doigt appuyé jusqu'au sceau. Tu relâches avant ? Rien n'est fait.", "Pour lire un secret, garde le doigt sur la lettre. Elle se replie quand tu lâches."],
    conseil: "Souris à tout le monde. Tu ne sais pas encore qui tu vas trahir.",
  },
  {
    motif: "enveloppes",
    nom: "Les Enveloppes",
    accroche: "Ça sonne, et toute la pièce plonge sur son téléphone. Une à cinq lettres sont vraies. Les autres font semblant, comme toi.",
    etapes: [
      "Ouvre ton enveloppe. Tu as 3 minutes.",
      "Lis-la, le doigt posé dessus et l'air de rien.",
      "Cachette A ou B en 45 secondes. Rien à choisir ? Cachette au hasard, ça brouille les pistes.",
      "La poste annonce ce qui s'est passé, mais pas qui, sauf si la lettre prévenait.",
      "La suite se joue dans « Ton courrier » : missions, pactes et petites nouvelles.",
    ],
    points: [["Mission réussie", "3 ou 4"], ["Mission refusée", "1"], ["Équipe qui réussit", "3 chacun"], ["Saboteur, si l'équipe rate", "5"], ["Duel gagné", "4"], ["Démasquer quelqu'un", "2"], ["Être accusé à tort", "1"], ["Dilemmes, trahisons et pactes", "selon ta conscience"]],
    bon: [
      "Mission : 20 minutes pour réussir, une seule à la fois. Ta cible ou un témoin confirme. S'il dit non, c'est perdu.",
      "Pacte : 2 à 5 joueurs choisissent en secret, puis on compte les traîtres. Tu as 5 minutes pour promettre, jurer, et changer d'avis.",
      "Équipe : une mission commune en 15 minutes. Si ta lettre parle d'un traître, il est vraiment là. C'est peut-être toi.",
      "Duel : quelqu'un a reçu l'ordre contraire du tien. Tu ne sauras pas qui. Au bout de 10 minutes, la personne visée tranche.",
      "Démasquer : tu as 3 essais pour la soirée. Accuse à voix haute, puis cachette. Juste, tu gardes ton essai et sa mission tombe à l'eau. Faux, tu le perds.",
      "On accuse une même personne une seule fois. Équipes et duels ne comptent pas, seulement les missions en solo.",
      "Les lettres te prennent des points 2 fois au plus, et 4 en tout. Après, tu es intouchable. Profites-en.",
      "Pas choisi à temps ? Le sort choisit A ou B pour toi, même si ta lettre est restée fermée. Toi seul sauras ce qu'il a pris.",
      "Pendant un jeu, tout le courrier s'arrête, chronos compris.",
      "Ce que tu gagnes en secret reste sous pli jusqu'au podium. Garde le doigt sur ta poche pour compter.",
    ],
    conseil: "Soupire toujours de déception. Surtout quand tu viens de gagner.",
  },
  {
    motif: "regle",
    nom: "Trouve la règle",
    accroche: "Une équipe sort. Quand elle revient, tout le monde est bizarre. À elle de trouver pourquoi.",
    etapes: [
      "De 1 à 4 enquêteurs sortent de la pièce. Écouter à la porte, c'est petit.",
      "Les suspects inventent une règle et l'un d'eux l'écrit. Par exemple : on se gratte le nez avant de répondre.",
      "Les enquêteurs reviennent et interrogent qui ils veulent. Les suspects suivent la règle, l'air parfaitement normal.",
      "Une idée ? Touchez « On tente » et dites-la à voix haute. Le chrono se met en pause, le suspense non.",
      "Un suspect garde le doigt sur « Trouvé » ou « Raté ». Trois ratés ou plus de temps, et la règle s'affiche partout.",
    ],
    points: [["Chaque enquêteur, au 1er, 2e ou 3e essai", "+5, +4, +3"], ["Chaque suspect, si la règle tient bon", "+2"]],
    bon: [
      "L'enquête dure de 8 à 15 minutes, au choix de l'hôte. Chaque essai raté éteint un sceau.",
      "Il n'y a pas d'arbitre. Tout repose sur ta bonne foi. Oui, on a bien réfléchi.",
      "Suspect, tu as oublié la règle ? Garde le doigt sur la lettre pour la relire.",
      "« Trouvé » ou « Raté » touché de travers ? Tu as 5 secondes pour annuler.",
      "Un retardataire devient suspect d'office. Ça lui apprendra.",
    ],
    conseil: "Suspect, aie l'air normal. C'est de loin le plus difficile.",
  },
  {
    motif: "loup",
    nom: "Loup-Garou",
    accroche: "Le village dort. Pas tout le monde. Au matin, il manque quelqu'un, et chacun jure que ce n'est pas lui.",
    etapes: [
      "Garde le doigt sur ta carte pour la lire. Ne la montre à personne.",
      "La nuit, pose ton téléphone et ferme les yeux. La voix appelle chaque personnage : si c'est toi, joue en silence.",
      "Au matin, on découvre qui est mort. Puis on débat, et on accuse.",
      "Un, deux, trois : tout le monde pointe son coupable du doigt. L'hôte note le verdict.",
    ],
    points: [["Chaque membre du camp vainqueur, même mort", "+5"]],
    bon: [
      "Le Village gagne quand il n'y a plus de loup. Les Loups gagnent dès qu'ils sont au moins aussi nombreux que les autres.",
      "Loups : tous d'accord, on scelle. Sinon la majorité décide, et une égalité sauve tout le monde.",
      "Voyante : une carte chaque nuit. Sorcière : une potion de vie, une de mort, une seule fois chacune.",
      "Chasseur : quand il meurt, il a 20 secondes pour emporter quelqu'un.",
      "Loup Noir : un loup comme les autres, mais une fois dans la partie, la victime ne meurt pas. Elle devient loup, et l'apprend au matin en relisant sa carte.",
      "Idiot du village : la première fois que le vote l'élimine, il montre sa carte et reste. Il ne vote plus.",
      "En mode mystère, des cartes sont écartées sans le dire. La voix les appelle quand même.",
    ],
    conseil: "Si on t'accuse, reste calme. Si on ne t'accuse pas, inquiète-toi.",
  },
  {
    motif: "partage",
    nom: "Partage ou Vol",
    accroche: "Promets de partager, les yeux dans les yeux. Ensuite, fais ce que tu veux.",
    etapes: [
      "Retrouve ton adversaire. Son passé de voleur s'affiche, le tien aussi.",
      "Négociez 60 secondes. Mentir est autorisé, bien mentir est recommandé.",
      "Dos à dos, cachette Partage ou Vol en 15 secondes.",
      "Les cachets cèdent devant tout le monde. Assume.",
    ],
    points: [["Vous partagez", "la moitié chacun"], ["Un seul vole", "il prend tout"], ["Vous volez tous les deux", "0"], ["Parieur qui devine juste", "la moitié"], ["Cœur pur : jamais volé du jeu", "+4"]],
    bon: ["La cagnotte grimpe : 2, 2, 4, 4, puis 6 en finale, ou 10 si la table l'a voté.", "Pas de choix à temps ? Tu partages.", "Nombre impair ? Quelqu'un espionne une paire et parie sur elle."],
    conseil: "Si quelqu'un te dit « fais-moi confiance », tu as déjà ta réponse.",
  },
];
