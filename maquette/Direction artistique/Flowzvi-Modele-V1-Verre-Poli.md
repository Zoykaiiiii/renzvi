# Flowzvi — Modèle Verre poli V1 · Bureau aérien

![Canevas Flowzvi — Modèle Verre poli V1 · Bureau aérien](Flowzvi-Modele-V1-Verre-Poli.png)

## Prompt à copier dans Codex

Lis impérativement le PNG `maquette/Direction artistique/Flowzvi-Modele-V1-Verre-Poli.png` avant d’implémenter le modèle. C’est la référence visuelle retenue pour le rendu de tous les widgets Flowzvi. Les valeurs ci-dessous précisent comment la rendre dans l’interface réelle.

## Direction artistique

Reprends la structure visuelle de V1 : des cartes indépendantes, une seule matière de verre au-dessus du fond, un libellé et une icône alignés, une donnée dominante, puis une action compacte. Le fond bleu et mauve du PNG est illustratif. Applique le traitement optique au fond choisi par l’utilisateur. Le canevas montre six widgets en grille pour comparer les rendus. La grille réelle dicte leurs dimensions et leurs positions.

| Élément | Valeur de référence à implémenter |
|---|---|
| Surface de widget | `rgb(0 0 0 / .20)` sur un fond compatible, texte clair |
| Flou de la coque | `backdrop-filter: blur(24px) saturate(1.12)`, une couche |
| Bordure de coque | `1px solid rgb(255 255 255 / .24)` |
| Relief | `inset 0 1px 0 rgb(255 255 255 / .12), 0 8px 24px rgb(0 0 0 / .16)` |
| Géométrie standard | Rayon 24 px, marge intérieure 20 px, écart de grille 16 px par défaut |
| Couleurs de lecture | `#FFFFFF` et `#E6E7EC` |
| Filet / contrôle secondaire | `rgb(255 255 255 / .20)` / `rgb(0 0 0 / .22)` |
| Action principale ponctuelle | `#F2F2F0`, texte `#17191C`, rayon 12 px, hauteur min. 36 px |
| Segment actif | `#F2F2F0`, texte `#17191C`, rayon 9999 px, piste sombre |
| Date sélectionnée | Fond rose sombre `#9C3E79`, texte `#FFFFFF`, rayon 10 px, contrôle 32 × 32 px au format compact |

Augmente la teinte si la zone derrière le texte est trop claire. Sur une photo chargée, utilise une surface plus opaque pour la carte ou un fond de lecture homogène. Pour un navigateur sans flou et avec la transparence réduite, utilise une surface opaque comme `#262832`. Garde la même géométrie et les mêmes contrôles. Respecte les préférences explicites de coins et de densité quand elles sont personnalisées.

Repères typographiques en taille / graisse / interligne : nom de widget 14 / 600 / 20, intitulé dominant 24 / 650 / 30, mois ou montant dominant 36 / 700 / 40, données alignées sur des chiffres tabulaires, métadonnée 13 / 400 / 18, action 14 / 600 / 20. Icônes de 18 px, écart de 8 px avec le libellé. Groupe nom / valeur / détail avec des écarts de 6 à 12 px, puis 16 px avant la zone d’action. Réduis le nombre d’informations visibles en petit format selon le comportement existant du widget. Laisse les titres longs revenir à la ligne.

### Traduction par famille de widgets

- **Calendrier et Agenda**. Garde le mois immédiatement visible, les dates alignées et le rose réservé à la date active. Utilise le contrôle segmenté Semaine/Mois lorsque le widget offre ces deux vues. Les jours hors période sont plus discrets et restent lisibles. Garde les événements et les actions existantes.
- **Cahier, Étude, Révisions, Notes et Lecture**. Mets le cours, le document ou le livre au premier plan. Place le chapitre ou la progression juste dessous, puis « Reprendre » quand cette action existe. Les feuilles de lecture longues utilisent une surface dédiée suffisamment opaque. Garde la liste, l’édition et les contenus dans les vues actuelles.
- **Tâches, Habitudes, Aujourd’hui et listes**. Aligne case ou icône, intitulé et échéance. Utilise un filet léger entre lignes et des échéances lisibles, avec pastille sombre si utile. « Historique » appartient aux widgets qui disposent réellement d’un historique. Garde l’ordre, les filtres et les gestes actuels.
- **Vol de focus**. Donne le verre à la coque du widget. Utilise le billet réel, son talon, son trajet, la durée et « Déchirer et décoller ». Le billet peut utiliser une surface légèrement plus opaque à l’intérieur. La géométrie du billet et le parcours de vol actuels servent de référence pour leurs fonctions.
- **Temps de focus, Minuteur, Heure, Comptes à rebours et chiffres**. Une valeur tabulaire forte, un libellé court, un graphe discret lorsqu’il existe. Rends l’accès à l’historique identifiable. Pour les widgets financiers existants, le montant de référence domine et la période ou l’unité reste proche. Les montants, l’itinéraire et les dates du PNG sont des exemples.
- **Ambiance, Respiration, Playlist, Raccourcis, Inspiration et autres**. Applique la coque commune, les filets et la palette. Mets en avant une commande ou une information utile. Les images et médias gardent leur propre rôle. Les états et actions disponibles suivent le même langage visuel.

### Contrôle propre à V1

Place Calendrier, Cahier, Tâches, Vol de focus, Temps de focus et un widget chiffré existant côte à côte. Vérifie que le même fond transparaît dans les six coques, sans ruptures entre variantes de widget. Compare au PNG joint à 100 %, sur un fond photographique similaire puis sur le fond choisi par l’utilisateur.

Référence secondaire. [Glass Calendar sur 21st.dev](https://21st.dev/@ravikatiyar162/components/glass-calendar)

## Réglages, préférences et périmètre

Dans **Personnaliser → Apparence**, ajoute une section **Modèle** à sélection unique, avec **Classique**, **Verre poli V1** et **Noir mat M4**, dans cet ordre. Chaque choix montre une miniature du même widget de démonstration, à taille égale, avec les styles réellement utilisés par le modèle. Réutilise les boutons de personnalisation existants et leur état actif (`aria-pressed`, bordure renforcée et repère de 6 px). Permets de changer de modèle au clavier et de voir le résultat immédiatement.

Ajoute un choix de modèle aux préférences existantes de `screen.look` avec des identifiants stables, par exemple `classique`, `verre-poli-v1` et `noir-mat-m4`. Branche-le à la normalisation, au cache de premier rendu, à `applyLook`, à la sauvegarde et au rétablissement de l'apparence. Un écran existant sans valeur de modèle conserve son rendu via **Classique**, y compris son éventuel réglage de finition `fini: 'poli'`. Garde l'ancien réglage **Finition des widgets** dans la présentation de Classique pour éviter deux commandes concurrentes. Si V1 expose des curseurs de flou ou d’opacité, protège les réglages enregistrés sous Classique. M4 est opaque.

Applique le modèle à l’ensemble des widgets actuellement enregistrés et aux futurs widgets via un contrat CSS commun. Pars de `site/dashboard.html`, de son registre de widgets, de `site/dash/dash.css` et des feuilles dédiées par famille. Inspecte les variantes compactes, étendues, modules chargés à la demande et couleurs codées en dur. Une carte classique, une liste ou un widget tiers qui s'inscrit au registre doit recevoir au minimum la coque et les styles communs. Emploie des variables CSS limitées à la zone des widgets, pour la surface, le texte principal et secondaire, le rayon, le filet, l’espacement, les actions et les états. Réutilise les rendus et gestionnaires existants. Un changement de modèle conserve la grille, l’ordre et la taille des widgets, le fond d’écran, les données, les brouillons, les compteurs en cours et toutes les actions. Les vues ouvertes gardent leur flux et reçoivent des styles cohérents là où elles partagent les mêmes primitives de widget.

Utilise la pile typographique hébergée de Flowzvi et ses préférences explicites. Donne aux erreurs, notifications et confirmations une pile d’interface fixe `"Hanken Grotesk", system-ui, sans-serif`, à 14 px / 500 / 20 px, avec une couleur sémantique et un état annoncé. Les couleurs d’état conservent leur sens en clair et en sombre. Transitions courtes de 150 ms sur couleur ou opacité et respect de `prefers-reduced-motion`.

## Validation commune

1. Vérifie le panneau **Modèle** et ses trois choix. Compare Classique à un écran existant, y compris avec l’ancienne finition Verre poli déjà enregistrée. Change de modèle, recharge, change de mode ou de page puis reviens au dashboard. Vérifie la persistance selon le mécanisme de préférences existant et le rétablissement de l’apparence.
2. Passe en revue chaque widget du registre en V1 et M4, avec ses tailles réellement disponibles et les états vide, chargé, erreur, survol, actif et focus applicables. Vérifie à zoom 100 % et à 320 px. Teste un intitulé de 80 caractères et un total avec unité. Une interaction active, une minuterie ou un brouillon reste en cours lors du changement de modèle.
3. Vérifie le contraste d’au moins 4,5:1 pour les textes utiles, le focus visible et la lisibilité sur fond clair, sombre ou chargé. Exécute les vérifications existantes de personnalisation et de dashboard mobile.
