# Flowzvi — Modèles par widget

## Prompt détaillé pour Codex

### Références

1. Ouvre **`maquette/Direction artistique/Flowzvi-Noir-Mat-Canevas-Widgets.html`** dans un navigateur. Choisis un widget dans la liste et compare ses variantes côte à côte. Le canevas propose trois variantes pour Tâches, Temps de focus et Minuteur focus, et deux pour les autres widgets présentés.
2. Ouvre **`maquette/Direction artistique/Flowzvi-Noir-Mat-Reference-Wensity.png`** à taille réelle. Le calendrier Wensity fixe la densité, la typographie, la géométrie et les états de Noir mat. La capture sert uniquement de référence visuelle.

### Deux réglages indépendants

| Réglage | Portée | Effet |
|---|---|---|
| **Finition** | Dashboard | Classique, Verre poli ou Noir mat. Pilote la matière, les couleurs, la bordure et les états. |
| **Modèle** | Instance de widget | Composition du contenu de cette carte. Chaque widget expose ses variantes compatibles dans sa propre personnalisation. |

Dans les réglages globaux, présente les trois finitions existantes avec leurs libellés actuels. Réutilise les clés enregistrées et la normalisation actuelle pour préserver l’apparence des écrans existants. Si l’interface globale appelle actuellement ce choix « Modèle », renomme son libellé en « Finition » sans imposer de migration de données.

Dans le menu ou les réglages d’un widget, ajoute **Modèle** avec les variantes propres à son type. Affiche le nom et un aperçu du même contenu dans chaque variante. L’utilisateur peut choisir **Cadran** pour son minuteur, **Liste** pour une instance de Tâches et **Échéances** pour une autre. Le changement de finition laisse chaque modèle sélectionné. Chaque variante hérite des tokens de la finition active.

### Catalogue et première tranche

Prends les widgets disponibles dans le catalogue réel. Vérifie le registre dans `site/dashboard.html` et ses filtres d’accès. Les widgets réservés au labo restent hors du catalogue public. Respecte les accès Pro. Exclue **Calendrier**, **Dépenses**, **Mes dépenses** et **Mes abonnements** de cette refonte. Les dates présentes dans les vrais widgets continuent d’utiliser leurs contrôles existants.

Développe en premier les trois widgets validés ci-dessous. Le canevas montre des pistes pour les autres widgets du catalogue. Étends leur prise en charge à partir du même mécanisme, en retenant les variantes qui correspondent aux données et aux actions réellement disponibles. Toute carte garde sa source de données et son moteur actuel.

| Widget | Variantes à livrer |
|---|---|
| **Tâches** | **Liste** affiche case, intitulé et échéance alignés. **Échéances** organise la lecture en groupes selon les dates réelles, avec une place pour les tâches sans échéance. **Vue rapide** montre les compteurs et les premières tâches, avec accès à la liste complète. Garde l’ajout, la modification de date, la suppression, la provenance Gmail et les autres actions existantes. |
| **Temps de focus** | **Essentiel** met le total hebdomadaire et la période au premier plan. **Semaine** ajoute les sept barres, à données réelles et base commune, avec le jour inspecté en clair. **Détail** montre le total et le jour le plus actif, lorsque l’historique le permet. Toutes les variantes donnent accès à l’historique existant. |
| **Minuteur focus** | **Cadran** centre le compte à rebours dans l’anneau et place les préréglages au-dessus. **Horizontal** place le cadran à gauche et les réglages et actions à droite, avec repli vertical si nécessaire. **Compact** montre le temps et les préréglages sur un bloc court. Les trois variantes gardent le même moteur de minuteur, ses préréglages de 15, 25 et 50 min, sa saisie minutes/secondes et ses contrôles de session. |

### Primitives de finition Noir mat

Les couleurs sont mesurées dans la capture Wensity. Les dimensions viennent du composant et de son échelle standard. Utilise des variables sémantiques pour fournir l’équivalent dans les autres finitions.

| Rôle | Noir mat |
|---|---|
| Surface et bordure | Fond opaque `#0A0A0A`, bordure `1px solid #222323`, sans flou ni ombre |
| Texte | Principal `#FAFAFA`, secondaire `#A1A1A1`, hors contexte à 40 % du secondaire |
| Sélection pleine | `#E5E5E5` sur texte `#0A0A0A` |
| Survol et sélection douce | 4 % et 6 % de la couleur du premier plan sur fond transparent |
| Focus clavier | Anneau de 2 px, premier plan à 45 % |
| Accent d’information | Point de 4 px en `#0EA5E9` lorsqu’un vrai indicateur est nécessaire |
| Géométrie | Coque 16 px, contrôles 10 px, 12 px de marge intérieure, échelle interne de 2, 4 et 8 px |
| En-tête | Hauteur de référence 28 px, écart de 4 px, marge de 8 px en dessous |
| Typographie | 13 px pour les titres, libellés et valeurs, 11 px pour les détails. Titres graisse 500, approche de `-.01em`. Valeurs importantes graisse 600 et chiffres tabulaires. |
| Mouvement | Couleur 150 ms. Bascule directionnelle de 12 px et 180 ms avec `cubic-bezier(.23,1,.32,1)`. Fondu seul de 120 ms avec mouvement réduit. |

Garde la sans-serif d’interface Flowzvi. La maquette utilise une sans-serif système. Les messages d’erreur et de statut utilisent la police d’interface fixe. Les graphiques compacts, cadrans, miniatures et couvertures servent à reconnaître une donnée ou un contenu. Branchement sur les vrais contenus et médias. Les chiffres, horaires et intitulés du canevas sont des exemples.

### Intégration dans le code

- Déclare les modèles autorisés par type de widget. Utilise des identifiants stables, par exemple `liste`, `echeances` et `rapide` pour Tâches. Pour une instance existante ou un identifiant inconnu, utilise la composition actuelle comme choix de repli.
- Enregistre le modèle dans les préférences d’apparence existantes, à la granularité de l’instance. Les widgets qui acceptent plusieurs exemplaires gardent des choix indépendants. Sauvegarde le modèle via le flux actuel de persistance du dashboard. L’état métier d’une carte reste dans sa source normale.
- Réutilise la même coque de widget, les mêmes données et les mêmes gestionnaires. Change la disposition et la densité par des compositions partagées quand c’est possible. La sélection d’un modèle préserve les positions, tailles, données, brouillons, échéances et sessions en cours.
- Utilise la grille et les attributs existants dans `site/dashboard.html` et `site/dash/modeles.css`. Le moteur du minuteur vit dans `site/dash/minuteur.js`. Les données et périodes de l’historique vivent dans `site/dash/focus-history.js`. Étends la couche de présentation sans dupliquer ces moteurs.

### Validation

1. Affiche deux instances de Tâches avec deux modèles différents. Change la finition globale et vérifie que les deux compositions restent sélectionnées. Recharge l’écran et vérifie la persistance.
2. Bascule entre les trois modèles de Minuteur pendant une session et vérifie le temps restant, la pause et la remise à zéro. Compare les trois rendus de Temps de focus aux mêmes données d’historique.
3. Vérifie la liste de modèles disponible par widget, le repli pour une préférence ancienne et le respect du catalogue public. Contrôle les formats étroits, un titre de 80 caractères, les états vides, le focus clavier et les contrastes. Lance les vérifications existantes de personnalisation, de dashboard mobile et de focus.
