# Flowzvi — Connexion Gmail

![Canevas Gmail avec les logos centrés, en Noir mat](Flowzvi-Connexion-Gmail-Logos-Centres.png)

## Prompt à copier dans Codex

### Référence à ouvrir avant de travailler

Ouvre impérativement le PNG `maquette/Direction artistique/Flowzvi-Connexion-Gmail-Logos-Centres.png` dans le dépôt. Utilise cette image de 1 672 × 941 px comme référence principale pour la composition, l’axe des logos, l’échelle et la hiérarchie. Observe la boîte centrale à taille réelle. La façade, les widgets et les données de démonstration autour de la boîte situent le canevas.

Référence secondaire pour la structure d’une carte d’intégration et de sa boîte de connexion. [Connect Integration Cards sur 21st.dev](https://21st.dev/@olewandowski1/components/integrations-1)

### Périmètre

Dans le dashboard Flowzvi, revois l’état initial de **Courrier** lorsqu’aucun compte Gmail n’est connecté. Depuis l’entrée Mail existante, présente la boîte compacte du PNG au-dessus du dashboard. L’action **« Continuer avec Google »** appelle le parcours Gmail existant. Repère le point de montage de Courrier dans `site/dashboard.html` et les sources éditables de son rendu. `site/dash/courrier.js` et `site/dash/courrier.css` sont les points de départ pour retrouver le rendu servi. Si le JavaScript est généré, remonte à sa source avant de le modifier.

Garde le parcours Google, les autorisations demandées, la gestion du retour et la boîte de réception existants. La tâche porte sur la présentation de l’entrée Gmail et ses états visuels. Utilise les composants, les marques et les variables déjà présents dans Flowzvi.

### Composition et dimensions proposées

- Centre la boîte horizontalement et verticalement dans la fenêtre. Vise `width: min(440px, calc(100vw - 32px))` avec `box-sizing: border-box`. Laisse la hauteur suivre le contenu. Utilise 28 px de marge intérieure sur ordinateur et 20 px en format étroit. Place une croix de fermeture dans l’angle supérieur droit, avec un pictogramme de 18 px et une cible cliquable d’au moins 40 × 40 px.
- Centre **le groupe vertical des logos** sur l’axe horizontal de la boîte. Empile dans cet ordre le pictogramme Flowzvi à quatre carrés, une flèche fine qui pointe vers le bas et le logo multicolore Gmail. Donne aux deux tuiles la même taille de 48 × 48 px, un rayon de 10 px et un pictogramme d’environ 24 px. Flèche de 20 × 20 px, trait de 1,5 px, écart de 6 px de chaque côté. Le centre des deux logos et celui de la flèche sont alignés. Garde la rangée de logos dans l’axe quand le texte se replie.
- Laisse 20 px entre le bas de la tuile Gmail et le titre. Aligne le titre et la description à gauche. Titre **« Connecter Gmail »** à 22 px, graisse 650, interligne 28 px. Description **« Consulte tes mails et transforme un message en tâche. »** à 14 px, graisse 400, interligne 20 px, avec un écart de 6 px sous le titre. La pile sans-serif Flowzvi sert de base et suit le réglage de police de l’utilisateur.
- Place les actions en bas à droite, avec 24 px au-dessus et 12 px entre elles. **« Annuler »** est l’action secondaire. **« Continuer avec Google »** est l’action principale, avec le G multicolore fourni par l’interface actuelle, un libellé de 14 px et une hauteur minimale de 42 px. À faible largeur, autorise le retour à la ligne du groupe pour garder le libellé entier et les deux actions accessibles.

### Finition et intégration au thème

- Le PNG montre la finition Noir mat. Repères proposés dans ce thème : surface opaque `#111112`, bordure `1px solid #29292B`, rayon `16px`, texte principal `#F2F2F0`, texte secondaire `#A3A4A8`. Tuile Flowzvi sombre avec un contour discret. Tuile Gmail claire pour le logo. Bouton Google clair avec texte `#141414`.
- Fais hériter la boîte de la finition, des couleurs et de la typographie choisies dans Personnaliser. En Verre poli, réutilise la surface et les variables de cette finition. Garde le même axe des logos et les mêmes rôles de texte. Le dashboard et le fond de l’utilisateur restent visibles derrière un voile suffisant pour distinguer la boîte. Sur une photo chargée, assure un contraste d’au moins 4,5:1 pour les textes utiles.
- Réutilise les états de chargement, de refus et d’erreur existants. Rends le focus clavier visible avec un contour de 2 px et un décalage de 2 px. « Annuler », la croix et Échap ferment la boîte et rendent le focus à l’entrée Mail. Lors d’une connexion en cours, conserve la place du bouton et empêche les doubles déclenchements.

### Validation

1. Sur ordinateur à zoom 100 %, compare le rendu au PNG. La pile **Flowzvi ↓ Gmail** est centrée au pixel près sur la boîte. Le titre reste aligné à gauche et le bouton Google ressort en premier parmi les actions.
2. À 320 px de largeur et en présence d’un libellé plus long, vérifie que le dialogue tient dans la fenêtre et que les actions restent lisibles. Teste le clavier de l’ouverture au retour du focus.
3. Vérifie le rendu en Mat, en Verre poli et sur un fond clair chargé. Contrôle le parcours depuis l’entrée Mail, l’annulation et le lancement du flux Google existant.
