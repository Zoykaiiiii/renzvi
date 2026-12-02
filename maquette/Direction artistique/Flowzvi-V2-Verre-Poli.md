# Flowzvi V2 Verre poli

![Canevas Flowzvi V2 Verre poli](Flowzvi-V2-Verre-Poli.png)

## Prompt à copier dans Codex

Fais évoluer la finition **Verre poli** existante dans Personnaliser vers le rendu V2. Réutilise son identifiant et la préférence déjà enregistrée. Prends pour référence la carte « Octobre » en haut à gauche du PNG. Applique sa matière à toutes les cartes du dashboard, notamment aux coins, au panneau, aux contrôles et aux séparateurs. Le canevas illustre des compositions, et chaque widget garde sa structure réelle, ses dimensions et ses actions. Le billet illustré de Vol de focus sert à montrer le verre autour du contenu. Conserve le billet, le talon et le parcours de décollage actuels.

### Matière commune

| Élément | Valeur |
|---|---|
| Panneau de référence | `rgb(0 0 0 / .20)` |
| Flou de fond | `blur(24px)`, une couche sur la coque |
| Bordure extérieure | `1px solid rgb(255 255 255 / .10)` |
| Rayon de carte | `24px` |
| Ombre de référence | `0 25px 50px -12px rgb(0 0 0 / .25)` |
| Texte fort | `#FFFFFF` |
| Texte secondaire | `rgb(255 255 255 / .82)` comme point de départ |
| Séparateur | `1px`, `rgb(255 255 255 / .20)` |
| Piste du contrôle segmenté | noir à 20 %, rayon `8px`, marge interne `4px`, écart `4px` |
| Segment actif | `#FFFFFF`, texte `#141414`, rayon `6px`, marge interne `4px 16px` |
| Action de pied de carte | `#29252F`, texte `#FFFFFF`, rayon `8px`, hauteur minimale `36px` |

Le traitement du verre s’applique aux coques de toute la grille. Les pastilles blanches de la planche traduisent le contraste du segment actif de la référence. Dans les widgets réels, utilise ce traitement pour les sélecteurs existants et, si la composition le prévoit, les en-têtes compacts. Le dégradé rose-orange reste associé à la sélection d’une date du calendrier de référence. Les actions communes utilisent le bouton sombre. La photo du canevas sert de démonstration. Applique le flou au fond réellement choisi dans Flowzvi.

La planche utilise des cartes de 360 × 304 px, 20 px de marge et 16 px de gouttière. Garde la grille et ses tailles existantes. Utilise les valeurs V2 avec les réglages de densité et de coins par défaut, puis respecte les préférences explicites. Pile sans-serif de Flowzvi, réglable par l’utilisateur. Repères en taille / graisse / interligne : pastille et action 12 / 700 / 16, valeur ou titre dominant court 36 / 700 / 40, nom long 25 / 700 / 30 si la largeur le demande, détail 13 / 400 / 18. Chiffres tabulaires pour les durées et montants. Laisse respirer les blocs avec 24 px autour du contenu principal lorsque la carte le permet et 16 px entre séparateur et actions.

### Intégration dans Personnaliser

Réutilise `--poli-*` et le branchement existant de la finition. Génère l’aperçu avec les mêmes variables que les widgets. Garde le repère actif de 6 px, le contour renforcé et `aria-pressed`. En présence d’un fond clair ou chargé, augmente l’opacité derrière la zone de lecture jusqu’à obtenir un contraste de texte d’au moins 4,5:1. Quand le flou est indisponible ou que la transparence est réduite, utilise une surface à 96 % d’opacité. Garde un focus de 2 px avec un décalage de 2 px et des transitions de couleur courtes, 150 ms.

### Vérification visuelle

À 100 %, compare le calendrier, Plan budget et quatre autres cartes sur une même photo. Les coques laissent passer les mêmes variations du fond, avec le même rayon et le même contour. Sur une zone claire et une zone sombre, vérifie les petits libellés, les boutons et le focus. À la largeur minimale, contrôle un titre long et confirme que les actions restent visibles. Recharge le dashboard pour vérifier la persistance du choix.
