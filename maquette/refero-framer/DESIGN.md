# Référence Framer (Refero) : extraction pour la landing Flowzvi

Source : fiche Refero « Framer design system » (https://styles.refero.design/style/242db326-a6f3-482a-b12e-5e7f8af94981), qui mesure le site framer.com (extraction Refero du 3 juin 2026, version « extended »). Relevée le 10 décembre 2026.

Fichiers voisins :
- `variables.css` : toutes les variables CSS mesurées (couleurs, typo, espacements, rayons, ombres).
- `tokens.json` : les mêmes valeurs au format Design Tokens (W3C), avec les 55 styles de texte détaillés.

Ce fichier résume la fiche avec nos mots et dit comment l'appliquer à Flowzvi. Les valeurs chiffrées sont celles de la fiche ; les descriptions sont reformulées.

## 1. L'idée en une phrase

Fond noir pur, texte blanc, un seul bleu (#0099ff) qui ne sert qu'aux contours et aux petits états (focus, lien actif, sélection), jamais à remplir un bouton. Des titres énormes et serrés, des captures en grille, beaucoup de vide entre les sections, presque pas d'ombre.

## 2. Couleurs

| Nom | Valeur | Rôle |
|---|---|---|
| Void | `#000000` | Fond de page, barre, bordures |
| Carbon | `#080808` | Cartes, panneaux, fond secondaire |
| Obsidian | `#111111` | Cartes plus hautes, fenêtres |
| Graphite | `#171717` | Menus flottants, panneaux imbriqués |
| Slate | `#242424` | Survol, remplissages, bordure des cadres d'image |
| Fog | `#333333` | Bouton survolé ou pressé |
| Ash | `#666666` | Texte atténué, libellés secondaires, désactivé |
| Smoke | `#8c8c8c` | Texte d'aide, métadonnées, filets |
| Silver | `#999999` | Texte secondaire, sous-titres |
| Bone | `#cccccc` | Bordures claires sur fond sombre |
| Paper | `#ffffff` | Texte principal, titres, bouton plein |
| Deep Harbor | `#021f33` | Teinte bleutée des ombres |
| Electric Cyan | `#0099ff` | Accent : contours, soulignés, focus, état actif, sélection |

Surfaces, du fond vers le haut : Void → Carbon → Obsidian → Graphite → Slate. La profondeur vient de ces paliers de gris, pas des ombres.

Texte : seulement `#ffffff`, `#999999` ou `#666666`.

## 3. Typographie

**Polices mesurées :**
- **GT Walsheim Medium** (payante) : titres. Chez nous : **Mona Sans 500** (déjà en place sur le premier écran).
- **Inter / Inter Variable** : tout le reste (texte, boutons, navigation). Variantes de glyphes `cv01 cv05 cv09 cv11` (déjà en place).
- **Mona Sans** : titres de section secondaires à 62px.
- **Open Runde** 600 en 9px : micro-libellés. Remplaçable par Inter 600.

**Échelle principale :**

| Rôle | Taille | Graisse | Interligne | Approche |
|---|---|---|---|---|
| display-xl (héros) | 110px | 500 | 0.85 | -5.5px (-0.05em) |
| display | 85px | 500 | 0.95 | -4.25px (-0.05em) |
| heading-lg (titre de section) | 62px | 500 | 0.95 à 1 | -3.1px (-0.05em) |
| heading | 32px | 500 | 1 à 1.13 | -1.6px (-0.031 à -0.05em) |
| heading-sm | 24px | 400 | 1.2 | -0.48px |
| subheading (phrase sous un titre) | 18px | 400 | 1.3 à 1.4 | -0.18px |
| body | 14px | 400 | 1.3 | -0.14px (-0.01em) |
| texte courant large | 15px | 400 | 1.3 | -0.01em |
| libellé, lien de navigation | 13 à 14px | 500 | 1.2 à 1.6 | 0 à -0.02em |
| annonce, petite légende | 12px | 500 | 1.2 à 1.4 | 0 |
| micro | 10px | 500 | 1.2 | 0 |

Échelle « tierce mineure » (×1.2) partant de 18px. Les 15 paliers observés : 110, 85, 62 (graisse 100), 32, 18, 15, 13 (500 et 600), 12 (cinq variantes), 10.

Règles : jamais de graisse au-dessus de 500 pour les titres. Plus c'est gros, plus l'approche est serrée. Les petits libellés en capitales prennent +0.03em.

## 4. Espacements et mise en page

- **Densité** : compacte.
- **Écart standard entre éléments** : 10px.
- **Marge intérieure des cartes** : 20 à 24px.
- **Écart entre sections** : 60 à 80px.
- **Largeur max du contenu** : 1200px.
- **Échelle d'espacement** : 4, 5, 6, 7, 8, 10, 12, 14, 15, 20, 30, 40, 47, 60, 80, 160px.

## 5. Rayons

| Élément | Rayon |
|---|---|
| Boutons, étiquettes | 100px (pilule, toujours) |
| Cartes | 15px |
| Images, captures | 8 à 12px |
| Champs, icônes | 8px |
| Grands panneaux | 20 à 30px |

Jamais moins de 8px sur un conteneur.

## 6. Ombres et élévation

- Carte : `rgba(0,0,0,.25) 0 1px 2px`
- Panneau surélevé : `rgba(0,0,0,.25) 0 10px 30px` + filet `rgba(255,255,255,.1) 0 .5px 0 .5px`
- Fenêtre : `rgba(0,0,0,.6) -10px 10px 20px 10px`
- Filet clair autour d'un élément : `rgba(255,255,255,.1) 0 0 0 1px`

Règle : à plat par défaut, pas d'ombre décalée de plus de 10px sur une carte.

## 7. Composants

- **Bouton plein** : fond blanc, texte noir, pilule, `10px 20px`, Inter 14px 500, sans ombre ni bordure. Le seul bouton plein de la page.
- **Bouton fantôme** : fond transparent, bordure 1px blanche à 10–20 %, texte blanc, pilule, `10px 20px`.
- **Bouton bleu** : bordure et texte `#0099ff`, transparent. Rare, pour un état actif.
- **Barre du haut** : fond noir, collante, sans bordure. Logo à gauche, liens au centre (Inter 14px 500, écart 24px), « Connexion » gris et bouton plein à droite (`8px 16px`).
- **Annonce** : Inter 12px 500 blanc, centrée, sans fond ni pilule.
- **Titre héros** : 85 à 110px, 500, blanc, centré, approche -0.05em, interligne 0.85 à 0.95.
- **Grille de captures** : 5 colonnes, écart 10px, pleine largeur (sort du conteneur), rayon 8 à 12px, sans bordure. Au survol : bordure 1px `#0099ff` ou `#333`.
- **Mur de logos** : 3 à 4 colonnes, logos monochromes `#999999` ou blancs, écart 40 à 60px, sans carte.
- **Titre de section** : 62px (Mona Sans ou GT Walsheim 500) ou Inter 32 à 40px, blanc, aligné à gauche, approche -0.03 à -0.05em.
- **Bloc témoignage** : 2 colonnes. À gauche une citation 24 à 32px blanche et une signature 12 à 14px `#999999`. À droite une capture produit dans un cadre.
- **Cadre d'image** : rayon 12 ou 15px, fond `#000` ou `#080808`, bordure 1px `#242424` ou `#333`, marge intérieure 0 à 8px.
- **Fondu entre sections** : dégradé presque invisible (6 % de noir vers le bas) au lieu d'un trait.

## 8. Imagerie

Les captures et les images portent la page, pas le texte. Photos très contrastées, sur fond sombre. Icônes au trait de 1px, blanches ou bleues. Aucun personnage illustré, aucune mascotte 3D, aucune forme décorative.

## 9. Ordre de la page Framer

1. Barre collante.
2. Héros centré : annonce → titre 110px → phrase de 3 lignes → deux boutons (plein + fantôme).
3. Grille de captures pleine largeur, 5 colonnes.
4. Mur de logos clients.
5. Puis, dans un conteneur de 1200px aligné à gauche : un titre de section 62px, suivi de blocs en 2 colonnes (texte à gauche, capture à droite).
6. 60 à 80px de vide noir entre chaque section, 10px dans les cartes.

## 10. Ce qu'on a déjà (premier écran, `prototype/app/accueil.css`) et les écarts

| Point | Référence | Flowzvi aujourd'hui | Verdict |
|---|---|---|---|
| Fond / texte | `#000` / `#fff` | idem, plus une version claire selon le navigateur | Version claire = décision de Damien, à garder |
| Titre héros | 85–110px, -0.05em, 0.85–0.95 | jusqu'à ~85px (5.3rem), -0.05em, 0.9 | OK |
| Phrase | 18px `#999` | 17–20px `#999` | OK |
| Annonce | 12px 500 | 13px 500 | Écart mineur |
| Bouton second | fantôme (bordure 1px blanche 10–20 %) | plein gris `#242424` | **Écart** : à trancher |
| Boutons | `10px 20px`, 14px 500 | 40px de haut, `0 18px`, 14px 500 | OK |
| Largeur barre | 1200px | 1100px | Écart mineur |
| Grille de captures | 5 colonnes, écart 10px, rayon 8–12px | 7 vignettes, écart 10px, rayon 10px | OK (choix de composition) |
| Texte courant | 14px | 15px | Écart mineur |
| Bleu | contours et focus seulement | focus et sélection seulement | OK |

## 11. La deuxième partie à construire (après le premier écran)

D'après la fiche, ce qui suit le héros chez Framer : **mur de logos**, puis **titre de section à 62px aligné à gauche**, puis **blocs en 2 colonnes** (texte à gauche, capture à droite), séparés par 60 à 80px de noir.

Deux limites pour Flowzvi (`CLAUDE.md` §4, `memoire.md` §52) :
- **Pas de faux témoignages ni de faux logos clients.** On n'a pas encore de clients. Les blocs « témoignage » deviennent des blocs **fonctionnalité** : une phrase forte à gauche, une vraie capture du tableau à droite.
- **Logos seulement pour ce qui marche vraiment**, sans laisser croire à un partenariat : Google Drive, l'envoi Gmail, l'import d'emploi du temps .ics. Sinon, on saute le mur de logos.

Valeurs à reprendre pour cette partie :
- Conteneur 1200px, aligné à gauche, marges latérales comme la barre.
- Titre de section : Mona Sans 500, 62px, interligne 0.95, approche -0.05em, blanc.
- Bloc : 2 colonnes, écart 10px à l'intérieur des cartes, 60 à 80px entre blocs.
- Texte du bloc : 24 à 32px (Mona Sans 500) pour la phrase forte, 12 à 14px `#999` pour la précision.
- Capture : cadre rayon 12px, fond `#080808`, bordure 1px `#242424`, marge intérieure 0 à 8px.
- Fondu de 6 % de noir en bas de section au lieu d'un trait.
- Version claire : mêmes règles avec `#fff`, `#f2f2f2` pour les cadres, `#ebebeb` pour la bordure (à valider sur maquette).

Pas encore tranché avec Damien : quelles fonctionnalités dans les blocs, combien de blocs, et si on garde le mur de logos.
