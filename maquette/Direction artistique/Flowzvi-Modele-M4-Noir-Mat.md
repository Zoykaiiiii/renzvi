# Flowzvi — Modèle Noir mat M4 · Vue synthèse

![Canevas Flowzvi — Modèle Noir mat M4 · Vue synthèse](Flowzvi-Modele-M4-Noir-Mat.png)

## Prompt à copier dans Codex

Lis impérativement le PNG `maquette/Direction artistique/Flowzvi-Modele-M4-Noir-Mat.png` avant d’implémenter le modèle. C’est la référence visuelle retenue pour le rendu de tous les widgets Flowzvi. Les valeurs ci-dessous précisent comment la rendre dans l’interface réelle.

## Direction artistique

Reprends la composition utile de M4 : des chiffres lisibles dans les cartes de synthèse, un agenda en lignes régulières, un cours qui se reprend d’un coup d’œil et un calendrier discret. Le modèle prend sa matière et sa hiérarchie dans le PNG. Les widgets restent disposés par l’utilisateur. La barre latérale, les modules et les données de l’image situent la maquette.

| Élément | Valeur de référence à implémenter |
|---|---|
| Surface de widget | `#111112` opaque, sans flou |
| Surface secondaire | `#171719`, contrôles survolés `#202022` |
| Bordure de coque | `1px solid #29292B` |
| Filet interne | `1px solid #2E2E31` |
| Géométrie standard | Rayon 16 px, marge interne 20 px, écart de grille 16 px par défaut |
| Texte principal / secondaire | `#F2F2F0` / `#A3A4A8` |
| Action dominante / sélection | `#F2F2F0` sur texte `#141414` |
| Contrôle secondaire | Transparent, bordure `1px solid #454548`, texte `#F2F2F0` |
| Contrôles | Rayon 8 à 10 px, hauteur min. 36 px ; date active en disque de 32 px |

Conserve le Noir mat autour des widgets même si le fond d’écran est clair. Adoucis la séparation par le filet et les niveaux de gris. La référence utilise une ombre très discrète ; garde les coques sans ombre portée décorative. Respecte les préférences explicites de coins et de densité quand elles sont personnalisées. Réserve les aplats blancs aux actions utiles et aux sélections. L’accent et les couleurs gardent un rôle ponctuel pour les états et alertes nécessaires.

Repères typographiques en taille / graisse / interligne : nom du widget 14 / 600 / 20, titre de liste 20 / 650 / 24, valeur 32 / 650 / 36, texte de ligne 14 / 500 / 20, métadonnée 13 / 400 / 18. Chiffres tabulaires pour les temps, les dates et les montants. Icônes au trait de 16 px. Aligne les montants et horaires sur une colonne stable. Sépare les lignes par des filets fins. Écart de 4 px entre une valeur et sa métadonnée, 8 px entre éléments proches, 12 à 16 px entre groupes. Utilise des blocs courts et une hauteur de ligne adaptée au toucher.

### Traduction par famille de widgets

- **Heure, Temps de focus, Minuteur, Compte à rebours et finance existante**. Mets l’étiquette au-dessus et le total immédiatement visible. Lorsque la carte est large, garde la période à côté de la donnée avec un filet vertical. En format compact, place la période sous la donnée. « Historique » est un contrôle secondaire lorsque le widget le propose. Le PNG utilise un exemple baptisé Plan budget.
- **Agenda et Calendrier**. Dans l’agenda, réserve une colonne aux horaires et une colonne aux intitulés. Dans le calendrier, centre mois et année entre les flèches. Garde le rythme régulier des sept colonnes et une date sélectionnée claire, avec texte noir. Marque séparément aujourd’hui, les jours hors mois et le focus clavier.
- **Cahier, Étude, Révisions, Notes et Lecture**. Hiérarchie courte : objet actuel, détail de progression, action existante. Pour Cahier, mets le nom du cours puis le chapitre et « Reprendre ». Garde le sommaire, l’édition et les textes longs dans leurs vues dédiées. Toute tâche affichée dans le PNG illustre le motif de ligne ; les données et le widget réellement propriétaires de la tâche restent les mêmes.
- **Tâches, Habitudes, Aujourd’hui et autres listes**. Aligne cases, titres et échéances. Utilise les échéances en seconde ligne lorsque la largeur manque. Sépare les entrées par un filet. Conserve les commandes existantes et la priorité réelle.
- **Vol de focus**. Applique le noir, le filet et le bouton clair à la coque et à l’action. Garde le billet réel, sa géométrie, le trajet, le talon, la durée et « Déchirer et décoller ». Le billet du PNG indique comment la matière mate accompagne ce widget.
- **Ambiance, Respiration, Playlist, Raccourcis, Inspiration et autres**. Utilise la même coque, des icônes au trait et un seul point d’entrée visuel. Les éléments photo et audio gardent leurs propres commandes. Les formats grands ou ouverts restent fonctionnels et bénéficient des mêmes styles lorsque c’est pertinent.

### Contrôle propre à M4

Teste les cartes d’Heure, Temps de focus, Agenda et Calendrier dans des tailles différentes. Les valeurs d’un même rôle ont le même poids visuel et les horaires se lisent par balayage vertical, comme dans le PNG. Avec un fond clair, la coque demeure opaque et le focus visible.

Référence secondaire. [Calendar de Wensity sur 21st.dev](https://21st.dev/@wensity/components/calendar)

## Réglages, préférences et périmètre

Dans **Personnaliser → Apparence**, ajoute une section **Modèle** à sélection unique, avec **Classique**, **Verre poli V1** et **Noir mat M4**, dans cet ordre. Chaque choix montre une miniature du même widget de démonstration, à taille égale, avec les styles réellement utilisés par le modèle. Réutilise les boutons de personnalisation existants et leur état actif (`aria-pressed`, bordure renforcée et repère de 6 px). Permets de changer de modèle au clavier et de voir le résultat immédiatement.

Ajoute un choix de modèle aux préférences existantes de `screen.look` avec des identifiants stables, par exemple `classique`, `verre-poli-v1` et `noir-mat-m4`. Branche-le à la normalisation, au cache de premier rendu, à `applyLook`, à la sauvegarde et au rétablissement de l'apparence. Un écran existant sans valeur de modèle conserve son rendu via **Classique**, y compris son éventuel réglage de finition `fini: 'poli'`. Garde l'ancien réglage **Finition des widgets** dans la présentation de Classique pour éviter deux commandes concurrentes. Si V1 expose des curseurs de flou ou d’opacité, protège les réglages enregistrés sous Classique. M4 est opaque.

Applique le modèle à l’ensemble des widgets actuellement enregistrés et aux futurs widgets via un contrat CSS commun. Pars de `site/dashboard.html`, de son registre de widgets, de `site/dash/dash.css` et des feuilles dédiées par famille. Inspecte les variantes compactes, étendues, modules chargés à la demande et couleurs codées en dur. Une carte classique, une liste ou un widget tiers qui s'inscrit au registre doit recevoir au minimum la coque et les styles communs. Emploie des variables CSS limitées à la zone des widgets, pour la surface, le texte principal et secondaire, le rayon, le filet, l’espacement, les actions et les états. Réutilise les rendus et gestionnaires existants. Un changement de modèle conserve la grille, l’ordre et la taille des widgets, le fond d’écran, les données, les brouillons, les compteurs en cours et toutes les actions. Les vues ouvertes gardent leur flux et reçoivent des styles cohérents là où elles partagent les mêmes primitives de widget.

Utilise la pile typographique hébergée de Flowzvi et ses préférences explicites. Donne aux erreurs, notifications et confirmations une pile d’interface fixe `"Hanken Grotesk", system-ui, sans-serif`, à 14 px / 500 / 20 px, avec une couleur sémantique et un état annoncé. Les couleurs d’état conservent leur sens en clair et en sombre. Transitions courtes de 150 ms sur couleur ou opacité et respect de `prefers-reduced-motion`.

## Validation commune

1. Vérifie le panneau **Modèle** et ses trois choix. Compare Classique à un écran existant, y compris avec l’ancienne finition Verre poli déjà enregistrée. Change de modèle, recharge, change de mode ou de page puis reviens au dashboard. Vérifie la persistance selon le mécanisme de préférences existant et le rétablissement de l’apparence.
2. Passe en revue chaque widget du registre en V1 et M4, avec ses tailles réellement disponibles et les états vide, chargé, erreur, survol, actif et focus applicables. Vérifie à zoom 100 % et à 320 px. Teste un intitulé de 80 caractères et un total avec unité. Une interaction active, une minuterie ou un brouillon reste en cours lors du changement de modèle.
3. Vérifie le contraste d’au moins 4,5:1 pour les textes utiles, le focus visible et la lisibilité sur fond clair, sombre ou chargé. Exécute les vérifications existantes de personnalisation et de dashboard mobile.
