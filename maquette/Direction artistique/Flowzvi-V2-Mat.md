# Flowzvi V2 Mat

![Canevas Flowzvi V2 Mat](Flowzvi-V2-Mat.png)

## Prompt à copier dans Codex

Ajoute la finition **Mat** au sélecteur de finitions existant dans Personnaliser, à côté de « Verre poli ». Travaille dans le dashboard de `site/` et réutilise le mécanisme de finition globale, son aperçu et sa persistance. Le PNG montre la cible visuelle sombre sur 28 cartes à contenu illustratif. Applique une finition commune aux widgets réels, avec leur structure, leur taille, leurs actions et leur contenu. Le billet montré dans le canevas est une illustration. Pour Vol de focus, prends uniquement la coque commune et conserve le billet, le talon et le parcours de décollage actuels.

### Valeurs de la finition

| Élément | Sombre | Clair proposé |
|---|---|---|
| Fond neutre du dashboard | `#111112` | `#F1F2F4` |
| Surface de widget | `#111112`, opaque | `#FFFFFF`, opaque |
| Bordure de carte | `1px solid #29292B` | `1px solid #E1E2E4` |
| Texte principal | `#F2F2F0` | `#17191C` |
| Texte secondaire | `#A3A4A8` | `#55565C` |
| Filet de séparation | `#2E2E31` | `#E1E2E4` |
| Action principale et sélection pleine | `#F2F2F0` sur texte `#141414` | `#17191C` sur texte `#FFFFFF` |

- Rayon de carte de référence de 16 px. Boutons de référence de 8 px, avec un minimum de 36 px de hauteur et 12 px de marge horizontale. Aucun flou, dégradé ni ombre portée sur la carte.
- La planche utilise des cartes de 360 × 304 px, 20 px de marge intérieure et 16 px de gouttière. Dans le dashboard, applique les marges et rayons de référence à la densité et aux coins par défaut. Respecte les réglages personnalisés de géométrie et les dimensions de chaque instance.
- Garde la pile sans-serif et la police choisie dans Flowzvi. Repères du canevas pour les rôles équivalents, en taille / graisse / interligne : en-tête discret 13 / 500 / 18, valeur 30 / 600 / 34, information dominante en texte 20 / 600 / 24, détail 13 / 400 / 18 et bouton 12 / 600 / 16. Utilise des chiffres tabulaires pour les temps et les montants. Le centrage des titres vient du calendrier de référence et peut s’appliquer aux en-têtes compatibles.
- Attribue la couleur aux états utiles. La sélection reprend l’aplat clair du calendrier noir, avec texte inversé. Préserve les états cochés, désactivés et en erreur. Utilise un contour clavier de 2 px avec un décalage de 2 px.

### Intégration dans Personnaliser

Ajoute « Mat » avec une miniature produite par les mêmes variables que les cartes. Le bouton actif reprend `aria-pressed`, le contour renforcé et le point de 6 px. Scope les variables de surface, de bordure, de rayon et de contrôles au sélecteur de finition. Utilise la configuration enregistrée du dashboard et conserve la valeur de repli des préférences plus anciennes. Après changement de finition, réutilise les mêmes composants, données et actions.

### Vérification visuelle

À 100 %, sur six cartes réelles, les bordures restent discrètes mais visibles en sombre et sur une photo. Les actions principales se reconnaissent par l’aplat et le focus reste visible. À la largeur minimale de la grille, vérifie un titre long et une échéance longue. Compare enfin les états avant et après rechargement, y compris une minuterie déjà lancée.
