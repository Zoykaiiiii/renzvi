# Prompt DA Verre poli — Vol de focus

Applique la finition **Verre poli** au widget **Vol de focus** du dashboard Flowzvi dans `site/`. Réutilise le rendu et les interactions du widget existant.

## Référence visuelle et surface

Inspire-toi du calendrier translucide de la première référence. Son code combine `bg-black/20`, `border-white/10`, `backdrop-blur-xl` et `shadow-2xl`. Son mois utilise `text-4xl font-bold` (36px et graisse 700 sur l’échelle Tailwind standard). La photo appartient à la démo. Pour Flowzvi, applique le verre au fond choisi par l’utilisateur et garde la largeur imposée par la grille.

- Clair. Reprends `rgb(250 251 253 / .78)`, bordure `1px solid rgb(255 255 255 / .58)`, reflet `inset 0 1px 0 rgb(255 255 255 / .92)` et ombre `0 6px 20px rgb(16 23 36 / .12)`.
- Sombre. Reprends `rgb(20 22 27 / .72)`, bordure `1px solid rgb(215 229 247 / .24)`, reflet `inset 0 1px 0 rgb(238 247 255 / .24)` et ombre `0 7px 24px rgb(0 0 0 / .28)`.
- Réutilise les variables `--poli-*` existantes et leur filtre par défaut `blur(12px) saturate(1.12)`. Avec la transparence réduite ou si le filtre est indisponible, reprends le repli existant à .96. Augmente l’opacité si le fond nuit au contraste.
- Reprends les couleurs de texte du dashboard, `#17191C` et `#55565C` en clair, `#F2F2F0` et `#A3A4A8` en sombre. Réserve `--accent` et `--on-accent` à l’action principale ou à un indicateur utile.
- Applique le flou uniquement sur la coque. Donne au billet un fond de lecture opaque, `#FFFFFF` en clair et `#2A2A2D` en sombre. Le talon et les perforations restent visibles sur la photo.

## Typographie et mise en page

Les réglages standard de Flowzvi sont un rayon de carte de 20px, un rayon de contrôle de 12px, un rayon de chip de 9999px, 20px de marge intérieure et 16px de gouttière. Réutilise les variables existantes pour respecter les réglages de coins, de densité et de police. La pile sans-serif du dashboard inclut Hanken Grotesk.

Valeurs proposées pour la composition, en taille / graisse / interligne. Titre du widget 14px / 600 / 20px. Information dominante en texte 20px / 600 / 24px. Total ou durée dominante 32px / 650 / 36px. Ligne de liste 14px / 500 / 20px. Bouton 14px / 600 / 20px. Métadonnée 13px / 400 / 18px. Icône 16px. Utilise des écarts de 4px entre donnée et libellé, de 8px entre éléments proches et de 12px entre groupes.

Place le titre en haut, l’information dominante dans le corps et l’action principale en bas à gauche. Place le trajet au premier plan et la durée en chiffres tabulaires sur le talon. Garde la silhouette du billet, les perforations et la proportion 72/28 existante tant que le texte tient. En format étroit, rapproche la durée du trajet en gardant le talon identifiable. Sous le billet, place « Déchirer et décoller » et branche ce bouton, clavier compris, sur le parcours de déchirement existant. Les réglages et l’expérience de vol restent dans leurs vues dédiées.

## Sélection et personnalisation

Dans la personnalisation par widget, propose la chip « Verre poli » avec un aperçu à la taille du widget et une option « Par défaut » qui suit la finition globale. Pour la chip sélectionnée, reprends `aria-pressed`, la bordure renforcée et le repère d’accent de 6px déjà présent dans Flowzvi. Pour les contrôles sélectionnables du widget, utilise un aplat plein avec texte inversé si nécessaire, `#17191C` et `#FFFFFF` en clair, `#F2F2F0` et `#141414` en sombre. Distingue le focus clavier avec un contour de 2px décalé de 2px. Limite les transitions de couleur à 150ms et respecte la préférence de mouvement réduit.

Persiste la finition dans les préférences existantes de l’instance. Partage les variables de surface, bordure, ombre, rayon, texte, sélection et focus avec les autres widgets. Le changement de chip conserve les données, l’état en cours et les actions.

## Validation visuelle

1. Dans une grille de six widgets à zoom 100 %, l’information dominante se repère en premier et l’action est visible sans survol.
2. À la plus petite largeur prise en charge, teste un trajet long et une durée de 120 min. Le trajet, la durée et le bouton restent visibles sans chevauchement.
3. Sur un fond photographique chargé, contrôle un contraste d’au moins 4,5:1 pour les textes utiles en clair et en sombre. On distingue la sélection et le focus clavier par leur forme.
