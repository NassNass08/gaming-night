# Trouve la règle

Des enquêteurs sortent de la pièce. Les autres, les suspects, inventent une règle et l'écrivent dans l'app. Les enquêteurs reviennent, posent des questions, et ont un temps limité et 3 essais pour la deviner. À la fin, l'app révèle la règle.

Il n'y a pas d'arbitre. Tout repose sur la bonne foi des joueurs. L'app garde la règle secrète, tient le temps et compte les essais.

Ce fichier remplace toute règle précédente de ce jeu, dont la section de `docs/JEUX.md`. La clé `regles` de `contenu.json` ne sert plus.

## Réglages de l'hôte

- **Durée de l'enquête :** de 8 à 15 minutes, 10 par défaut.
- **Enquêteurs :** 1 à 4 personnes. L'app en propose au hasard, en commençant par ceux qui ne l'ont pas encore été. L'hôte peut changer les noms en les touchant. Il reste toujours au moins 2 suspects.

## Déroulé

| Étape | Enquêteurs | Suspects | TV |
|---|---|---|---|
| 1. Écriture, sans limite de temps | « Sortez, on vous rappelle » | un champ pour écrire la règle, 140 caractères au maximum | noms des enquêteurs dehors |
| 2. Enquête, 8 à 15 min | chrono, 3 sceaux, bouton « On tente » | chrono, 3 sceaux, règle à relire en gardant le doigt | chrono, 3 sceaux |
| 3. Essai, chrono en pause | « Dites votre réponse à voix haute » | « Trouvé » ou « Raté » | « Ils tentent une réponse » |
| 4. Révélation | la règle en grand et les points | pareil | pareil |

**Écriture.** Les suspects se mettent d'accord à voix haute. N'importe lequel écrit la règle ; les autres la voient et peuvent la corriger. Si deux personnes enregistrent, la dernière version compte. Un suspect touche « Faire entrer les enquêteurs », avec une confirmation : la règle est verrouillée et le chrono démarre.

**Essai.** Un enquêteur touche « On tente ». Ils parlent, puis n'importe quel suspect garde le doigt sur « Trouvé » ou « Raté ». La première réponse compte et peut être annulée pendant 5 secondes. « Raté » éteint un sceau et le chrono reprend. Les enquêteurs peuvent annuler leur demande tant que personne n'a répondu.

**Fin.** Règle trouvée, troisième essai raté, ou temps écoulé. Un essai lancé avant la fin du temps va jusqu'au bout. La règle écrite par les suspects s'affiche alors sur tous les écrans.

**Ensuite.** « Rejouer avec d'autres enquêteurs » ou « Retour à la soirée ».

## Points

| Qui | Quand | Points |
|---|---|---|
| Chaque enquêteur | trouvé au 1er, 2e, 3e essai | 5, 4, 3 |
| Chaque suspect | règle non trouvée | 2 |

## Secret

Le texte de la règle n'est jamais envoyé au téléphone d'un enquêteur ni à la TV avant la révélation, même si l'hôte est enquêteur. Pendant l'enquête, il reste caché sur les téléphones des suspects, sauf en gardant le doigt dessus.

## Cas limites

- Règle vide : impossible de faire entrer les enquêteurs.
- Suspect qui écrivait et se déconnecte : les autres continuent, le dernier texte enregistré est gardé.
- Retardataire : il devient suspect.
- Tous les enquêteurs partis : l'hôte arrête la partie, sans points.
- Téléphone rechargé : même écran, même chrono.
- L'hôte peut mettre en pause, révéler la règle ou arrêter. S'il est enquêteur, « Révéler la règle » demande une confirmation et met fin à la partie.
