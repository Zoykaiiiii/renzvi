# Flowzvi — Refonte des widgets Noir mat

## Prompt détaillé pour Codex

### Références à ouvrir

1. Ouvre **`maquette/Direction artistique/Flowzvi-Noir-Mat-Canevas-Widgets.html`** dans un navigateur. Parcours les six canevas via le sélecteur. Ils montrent la déclinaison visuelle sur 38 cartes, y compris les familles Focus, Study, Organisation, Quotidien, Détente et Atelier.
2. Ouvre **`maquette/Direction artistique/Flowzvi-Noir-Mat-Reference-Wensity.png`**. Compare son calendrier à taille réelle au premier canevas. Ce PNG fait foi pour la silhouette, la typographie, la densité et les états. Le HTML fait foi pour la manière de transposer ces détails aux widgets. Consulte en complément le [calendrier Wensity sur 21st.dev](https://21st.dev/@wensity/components/calendar).

Cette version enrichie fixe la DA du modèle **Noir mat**. Les exemples dessinés et les données de démonstration illustrent la composition des widgets. L’apparence reste proche du calendrier Wensity même après ajout de visuels.

### Périmètre du travail

Applique cette refonte à l’intérieur des widgets réels du dashboard Flowzvi lorsque **Noir mat** est actif. Commence par **Tâches**, **Temps de focus** et **Minuteur focus**. Étends les mêmes primitives à l’ensemble du registre, y compris les variantes grandes, compactes et les modules chargés à la demande. Garde des dispositions adaptées aux différents types de données. Le canevas montre six regroupements pour comparer les rendus.

Travaille dans l’architecture actuelle de `site/`. Pars du registre et de la personnalisation dans `site/dashboard.html`, puis de `site/dash/modeles.css` et des feuilles propres aux widgets. Pour le minuteur, lis `site/dash/minuteur.js` et `site/dash/comet-dial.js`. Pour Temps de focus, réutilise `site/dash/focus-history.js` et son calcul existant. Réutilise les icônes de Flowzvi et les composants déjà présents.

Dans **Personnaliser → Modèle**, branche le rendu sur le choix existant `noir-mat-m4`. Conserve son identifiant et la persistance actuelle. Présente **Classique**, **Verre poli** et **Noir mat** comme les trois choix de modèle. Garde les anciennes préférences lisibles, notamment les comptes qui ont déjà enregistré une finition. La refonte concerne la coque et la composition des cartes sous Noir mat. La grille personnalisée, les positions, les données, les brouillons et les actions viennent du dashboard réel.

### Tokens et densité

Dérive les couleurs d’interaction des tokens de premier plan et de fond. Les hexadécimaux ci-dessous sont les repères mesurés dans le PNG de référence. Les dimensions viennent du code du calendrier et de son échelle standard.

| Rôle | Valeur |
|---|---|
| Surface de widget | `#0A0A0A`, opaque, sans flou et sans ombre |
| Bordure de coque et séparations | `1px solid #222323` pour la coque, filet fin dérivé du premier plan pour les lignes |
| Texte principal et secondaire | `#FAFAFA` et `#A1A1A1` |
| Contenu hors contexte | Texte secondaire à 40 % d’opacité |
| Sélection pleine | `#E5E5E5` sur texte `#0A0A0A` |
| Survol | 4 % de la couleur du premier plan sur fond transparent |
| Sélection douce | 6 % de la couleur du premier plan sur fond transparent |
| Survol d’une sélection pleine | 90 % de la couleur de sélection, mélangée au fond |
| Focus clavier | Anneau de 2 px, premier plan à 45 % |
| Accent d’information | `#0EA5E9` pour un point d’événement de 4 px lorsque cet état existe |
| Rayon de coque | `1rem` (16 px à la taille de référence) |
| Rayon des contrôles | `.625rem` (10 px), avec forme circulaire pour les dates et autres éléments ronds |
| Espacement | 12 px de marge intérieure, échelle interne de 2, 4 et 8 px |
| En-tête | Hauteur de référence 28 px, écart de 4 px, marge de 8 px sous l’en-tête |
| Icônes de navigation | Zone de 28 × 28 px, pictogramme de 16 px au trait proche de 1,9 px |
| Date active | Disque de 32 × 32 px |
| Transition de couleur | 150 ms |

Utilise la sans-serif d’interface Flowzvi. La source Wensity hérite de son thème. La maquette HTML utilise une sans-serif système. Titres, libellés, commandes, données chiffrées et valeurs restent à **13 px**. Le titre prend la graisse 500 et une approche de `-.01em`. Une valeur importante prend la graisse 600 et des chiffres tabulaires. Les métadonnées sont à **11 px** avec un contraste suffisant. Garde une graisse normale pour le texte courant. La hiérarchie vient du poids, du contraste, du placement et du visuel utile.

La largeur de 300 px appartient au calendrier de référence. Les autres widgets gardent les formats de grille Flowzvi. Le padding et le rayon restent cohérents. Pour les contrôles à date, conserve le disque de sélection et une cible utilisable au toucher. Garde les libellés entiers ou fais-les revenir à la ligne.

### Refonte visuelle des widgets

Les visuels complètent la donnée réelle. Utilise des formes au trait, des graphiques lisibles et des miniatures en niveaux de gris issues du contenu. Réserve illustrations et médias aux widgets qui en bénéficient. Garde des filets fins, une surface mate, une seule action visuellement dominante et des repères doux pour les commandes secondaires. Les croquis, photos et chiffres du HTML servent d’exemples de rendu. Branche les cartes sur les données du produit.

- **Tâches**. Lignes régulières avec case, intitulé et colonne d’échéance. Mets les titres au premier plan. Une tâche terminée se lit par la coche et le texte barré. Une échéance dépassée reste claire par son libellé. Sur les cartes étroites, fais revenir l’échéance sous l’intitulé. Garde l’ajout, la modification de date, la suppression, la provenance Gmail et les autres actions existantes.
- **Temps de focus**. Présente le total réel avec la période et un petit graphique de sept jours quand la largeur le permet. Les barres ont une base commune, les jours se lisent à 11 px et le jour inspecté ressort en aplat. « Historique » ouvre le panneau existant avec les périodes et le détail. Les valeurs sont calculées depuis les journaux Flowzvi, y compris les sessions de Vol de focus et de Minuteur.
- **Minuteur focus**. Garde le cadran du moteur actuel, avec un anneau mince, un repère de position et le temps centré. Aligne les préréglages 15, 25 et 50 min dans une piste discrète. Le préréglage actif reprend le contraste de la date sélectionnée. L’action Démarrer, Pause ou Reprendre ressort. Garde la remise à zéro, la saisie minutes/secondes et l’état d’une session en cours.
- **Calendrier et Agenda**. Calque l’en-tête du calendrier, les sept colonnes et le disque de sélection. Dans Agenda, la petite bande de jours situe la période et les horaires s’alignent dans une colonne stable. Respecte les événements, les périodes et la date réelle du widget.
- **Vol de focus**. Garde le vrai billet, son trajet, sa durée, son talon et le geste « Déchirer et décoller ». Un aperçu monochrome du hublot peut accompagner un format assez large. Les données du billet et le départ restent au premier plan.
- **Cahier, Étude, Révisions, Notes et Lecture**. Utilise une miniature de couverture ou de document pour identifier le contenu actif, un schéma réduit pour les légendes, un arbre léger pour les cours et une barre de progression quand elle correspond à des données existantes. Montre le cours, le chapitre et « Reprendre ». Les notes gardent une surface de lecture sobre. La vue ouverte donne accès au document et à la navigation réelle.
- **Quotidien**. Les courses reprennent les cases et les intitulés du registre. Les dépenses utilisent une synthèse chiffrée et un graphique monochrome si les données l’alimentent. Les abonnements alignent le montant et la prochaine date. Garde les widgets de repas et de journée reliés à leurs fonctions existantes.
- **Détente et Atelier**. Utilise un anneau fin pour la respiration, une forme d’onde ou un niveau utile pour l’audio et des aperçus monochromes lorsque le média appartient au widget. Un puzzle présente une partie de sa grille, un tangram ses pièces et les autres cartes une miniature ou un pictogramme discret qui explique le contenu. Sépare la teinte du thème des données et des médias d’origine.

### Mise en œuvre partagée et contrôle final

Expose les styles de coque, titre, valeur, libellé, filet, sélection, focus et action par des variables ou primitives partagées. Les futurs widgets doivent pouvoir les réutiliser. Utilise les contrôles natifs et les interactions existantes du projet. Les messages système héritent de la sans-serif d’interface fixe. Garde les états vides et d’erreur lisibles. En cas de changement de vue directionnel, utilise un glissement de 12 px et un fondu de 180 ms avec `cubic-bezier(.23,1,.32,1)`. En mouvement réduit, utilise un simple fondu de 120 ms.

Valide d’abord les trois widgets prioritaires côte à côte avec le calendrier, à **zoom 100 %**. Compare le poids du titre, la bordure, la taille des commandes et le rythme des lignes. Teste ensuite tous les widgets du registre dans leurs formats disponibles, dont une grille mobile de 320 px et un titre long. Vérifie la sélection, la lisibilité et le focus clavier avec un contraste d’au moins 4,5:1 pour les textes utiles. Confirme que le changement de modèle et le rechargement préservent les données, les brouillons et les séances en cours. Exécute les vérifications existantes de personnalisation, de dashboard mobile et de focus.
