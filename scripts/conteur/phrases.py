"""Ce que dit le conteur. id -> variantes. Jamais un prénom, jamais un secret.

Entre crochets, le jeu du comédien (balises d'Eleven v4) : la voix les suit, l'écran ne les montre pas.
"""
import re

P = {
    "essai": ["[warm, conspiratorial] Vous m'entendez ? [low, amused] Approchez. [whispers] Encore un peu."],
    "distribution": ["[warm old storyteller, inviting] Le village se remplit. Prenez vos téléphones. [low, conspiratorial] Une carte vous attend. [pause] [whispers] Et surtout, pas un mot."],
    "nuit": [
        "[slow and suspenseful] Voilà. La nuit tombe sur le village. [pause] [low, calm] Posez vos téléphones. Fermez les yeux. [whispers] Et ne trichez pas. Je vous vois.",
        "[slow and suspenseful] Un à un, les volets se ferment. [pause] [low, calm] Posez vos téléphones. Fermez les yeux. [whispers] Et respirez. Tant que vous le pouvez.",
        "[slow and suspenseful] Le vent se lève. On souffle les bougies. [pause] [low, calm] Posez vos téléphones. Fermez les yeux. [whispers] Bonne nuit. À ceux qui en reviendront.",
    ],
    "cupidon": ["[mysterious, warm] Un battement d'ailes, au-dessus des toits. [pause] [low, amused] Cupidon se réveille."],
    "cupidon-dort": ["[soft, amused] La flèche est partie. [pause] [slowly] Cupidon se rendort."],
    "amoureux": ["[soft, inviting] Tout le monde ouvre les yeux, et regarde son téléphone. [pause] [whispers] En secret. Une lettre vous attend."],
    "amoureux-dort": ["[low, calm] Refermez la lettre. Refermez les yeux. [whispers] Et ne rougissez pas."],
    "chagrin": ["[grave, slowly] Un cœur s'est arrêté. [pause] [sad, low] L'autre n'a pas voulu continuer seul."],
    "victoire-amoureux": ["[warm, tender] Il ne reste plus qu'eux deux. [pause] [slowly] Contre les loups. Contre le village. [triumphant] Les Amoureux ont gagné !"],
    "voyante": [
        "[mysterious, soft] Là-bas, derrière un rideau, une lueur. [pause] [low, intrigued] La Voyante se réveille.",
        "[mysterious, soft] Il y a quelqu'un, ici, à qui l'on ne peut rien cacher. [pause] Voyante, ouvre les yeux.",
        "[whispers] Chut. [mysterious, soft] La boule de cristal s'éclaire. [pause] La Voyante se réveille.",
    ],
    "voyante-dort": [
        "[soft, unsettled] La boule de cristal s'éteint. [slowly] La Voyante se rendort.",
        "[soft, knowing] La Voyante referme les yeux. [whispers] Elle n'oubliera pas.",
        "[soft, slowly] Ce qui est vu est vu. [pause] La Voyante se rendort.",
    ],
    "loup": [
        "[whispers] Écoutez. [pause] [low, threatening] Ils ont faim. [growing menace] Les Loups-Garous se réveillent.",
        "[fearful whisper] Ça gratte à la porte. [pause] [low, threatening] Loups-Garous, ouvrez les yeux. [cruel, savoring] Et choisissez.",
        "[low, threatening] La lune est haute. La chasse est ouverte. [pause] [growing menace] Les Loups-Garous sortent du bois.",
    ],
    "loup-dort": [
        "[low, satisfied] Les hurlements s'éloignent. [pause] [relieved, soft] Les Loups-Garous se rendorment.",
        "[low, slowly] La forêt se tait. [pause] [cold, soft] Les Loups-Garous referment les yeux.",
        "[whispers] Ne bougez pas. [pause] [relieved, soft] Voilà. Les Loups-Garous retournent dans l'ombre.",
    ],
    "sorciere": [
        "[playful, sinister] Ça bouillonne, au fond du bois. [chuckles] [pause] La Sorcière se réveille.",
        "[playful, sinister] Une potion pour la vie. [low, darker] Une potion pour la mort. [pause] Sorcière, ouvre les yeux.",
        "[sniffs, intrigued] Vous sentez ? Du soufre. [pause] [playful, sinister] La Sorcière se réveille.",
    ],
    "sorciere-dort": [
        "[soft, slowly] Le feu s'éteint sous le chaudron. La Sorcière se rendort.",
        "[amused, low] La Sorcière referme les yeux. [whispers] Et garde ses secrets.",
        "[soft, slowly] Les fioles tintent. Une ombre passe. [pause] La Sorcière se rendort.",
    ],
    "aube": [
        "[bright, relieved] Le coq a chanté ! Ouvrez les yeux. [pause] [darker] Regardez bien autour de vous.",
        "[bright, warm] Le soleil se lève sur le village. Ouvrez les yeux. [pause] [uneasy] Tout est calme. Trop calme.",
        "[bright, warm] Debout, village ! Ouvrez les yeux. [pause] [low, uneasy] Et comptez-vous.",
    ],
    "mort": [
        "[grave, slowly] Une porte est restée ouverte. [pause] [sad, low] Quelqu'un manque à l'appel.",
        "[grave, slowly] Cette nuit, une fenêtre s'est éteinte. [pause] [sad, low] Et personne ne la rallumera.",
        "[grave, slowly] Le village se réveille. [long pause] [low] Mais pas tout le monde.",
    ],
    "morts": ["[grave, slowly] Cette nuit, deux fenêtres se sont éteintes. [pause] [low, horrified] Oui. Deux."],
    "personne": ["[surprised, delighted] Personne n'est mort cette nuit ! [pause] [dry, mischievous] C'est presque décevant."],
    "debat": [
        "[provocative] Alors ? [pause] [low, sly] L'un de vous ment très bien.",
        "[low, sly] Regardez-vous bien. [pause] Un loup vous sourit.",
        "[provocative, energetic] Parlez ! Accusez ! [low, sly] Quelqu'un tremble déjà.",
    ],
    "minute": ["[urgent, low] Plus qu'une minute. [pause] [sly] Et vous n'avez toujours rien vu."],
    "dix": ["[urgent, intense] Dix secondes !"],
    "vote": ["[commanding] Silence ! Le temps est écoulé. [tense, slowly] À trois, pointez votre coupable. [pause] Un. [pause] Deux. [pause] [shouts] Trois !"],
    "vote-avance": ["[commanding] Assez parlé ! [tense, slowly] À trois, pointez votre coupable. [pause] Un. [pause] Deux. [pause] [shouts] Trois !"],
    "verdict": ["[solemn, slowly] Le village a choisi. [low] Sans trembler."],
    "verdict-personne": ["[incredulous] Personne ? [pause] [dry, amused] Les loups vous remercient."],
    "egalite": ["[solemn] Égalité. [pause] [disappointed, dry] Personne n'est éliminé."],
    "carte": ["[slow and suspenseful] Voyons un peu [pause] qui c'était vraiment."],
    "elimine": ["[grave, slowly] Une fenêtre s'éteint. [pause] [low, sly] Le doute, lui, reste allumé."],
    "chasseur": ["[shocked] C'était le Chasseur ! [pause] [low, tense] Et il lui reste une balle."],
    "tir": ["[shocked, breathless] Le coup est parti."],
    "tir-personne": ["[exhales] [relieved, low] Le Chasseur a baissé son arme."],
    "victoire-village": ["[triumphant, joyful] Le dernier loup est tombé ! [pause] [warm, tender] Dormez tranquilles. [triumphant] Le village a gagné !"],
    "victoire-loups": ["[cold, slowly] Il n'y a plus de village. [pause] [low, threatening] Il n'y a plus qu'une meute. [savage, triumphant] Les loups ont gagné !"],
    "victoire-personne": ["[hollow, slowly] Plus personne. [pause] Plus un bruit. [long pause] [whispers] Le village est vide."],
    "relire": [
        "[low, serious] Avant de parler, tous, regardez votre carte. [pause] [whispers] Une morsure change tout.",
        "[low, uneasy] La nuit laisse des traces. [pause] Tous, regardez encore votre carte. [whispers] En secret.",
        "[low, intrigued] Êtes-vous toujours le même, ce matin ? [pause] Tous, regardez votre carte.",
    ],
    "idiot": ["[starts laughing] C'est l'Idiot du village ! [pause] [amused, dry] On n'élimine pas un idiot. Il reste."],
}
JOUEES = {f"{k}-{i + 1}" if len(v) > 1 else k: t for k, v in P.items() for i, t in enumerate(v)}
"""Ce que l'écran affiche, et ce que la reconnaissance vocale doit entendre."""
TOUTES = {k: re.sub(r" ([!?])", "\u00a0\\1", " ".join(re.sub(r"\[[^]]*\]", " ", t).split())) for k, t in JOUEES.items()}
