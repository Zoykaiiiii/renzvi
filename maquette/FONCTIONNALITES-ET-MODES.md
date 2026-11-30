# Renzvi / Flowzvi — fonctionnalités et parcours à maqueter

Brief du 30 novembre 2026 pour dessiner ce qui se passe quand une personne change de mode. « Flowzvi » est le nom affiché dans l’interface actuelle. Les propositions de ce document peuvent être dessinées avant toute décision de développement.

## Ce que le changement de mode doit permettre

Dans les **Constellations** existantes, une région correspond à une matière, une constellation à un cours et une étoile à un chapitre. Si je touche une étoile, je peux ouvrir ce chapitre dans le Cahier. Au retour je retrouve l’étoile et le cadrage. C’est le principe à reprendre ailleurs. Ce que je vois représente mon activité réelle, ce que je touche me permet d’agir et je retrouve mon travail après une interruption.

| Espace | Ce que je vois en entrant | Action et résultat à dessiner | Premier usage ou retour |
|---|---|---|---|
| **Study** · mode existant | Mes matières et mes chapitres. Exemple proposé pour la maquette, la dernière étoile visitée porte « Reprendre la figure 2 ». | J’ouvre le chapitre sur la figure, je consulte sa légende, puis je masque deux noms pour me tester. Au retour, je retrouve le chapitre sélectionné. | Sans cours, une action « Importer mon premier cours ». Avec un cours, accès direct au dernier passage. Sur téléphone, le chapitre sélectionné reste visible au-dessus de sa fiche. |
| **Chill** · mode existant | Une pièce calme avec le temps dont je dispose et ma dernière activité. | Je choisis cinq minutes de dessin. Mon dessin occupe l’espace, le son se règle à portée de main. En terminant, je retrouve mon dessin et peux reprendre la prochaine fois. | Au premier passage, choisir entre respirer, écouter et créer. Au retour, proposer mon activité récente. Le son démarre à ma demande. |
| **Quotidien** · catégorie existante, vue proposée | Le fil de ma journée, avec l’heure actuelle, le prochain engagement et ce que je dois préparer. | Mon horaire de travail change. Je vérifie la consigne, vois la révision touchée, choisis un créneau libre et confirme. La révision déplacée pointe vers le même cours dans Study. | Sans rendez-vous, proposer de saisir le prochain. Si aucun créneau ne suffit, montrer le temps manquant et me laisser choisir quoi décaler. |
| **Travail & projets** · proposé | Le livrable en cours, son document et la décision dont j’ai besoin. | Sur mon devis, « En attente de Léa » garde le message et la date de relance. Quand je marque sa réponse reçue, « Corriger la ligne 3 » ouvre le devis. | Premier projet avec un livrable et une prochaine action. Une demande en attente, une réponse reçue et un projet terminé ont trois états distincts. |
| **Nutrition** · proposé | Les soirs où je mange chez moi, les portions à prévoir, les ingrédients que j’ai déjà. | Je prévois deux dîners et une portion pour le déjeuner du lendemain. Je vérifie ce qui manque, puis je l’ajoute une seule fois à la liste de courses. | Frigo vide, quantité inconnue à confirmer, semaine planifiée, puis liste à cocher en magasin. |
| **Sport** · proposé | Ma prochaine séance, le temps disponible et les séries de mon dernier entraînement. | J’ai 20 minutes. Je lance ma version courte, vois ma charge précédente et coche chaque série. À la fin, la séance est enregistrée. | Au départ, enregistrer une routine personnelle. Au retour, pouvoir reprendre une séance interrompue ou en démarrer une nouvelle. |

**Premier parcours à dessiner.** Quatre écrans Study suffisent pour tester l’idée avec la personne qui a essayé l’import. Dessiner le choix du chapitre dans le ciel, la lecture à la figure demandée, la figure agrandie avec sa légende, puis le retour au même passage. Si la personne retrouve et explique le schéma sans chercher dans ses fichiers, le changement de vue lui a servi.

## Inventaire des 37 widgets du dépôt

Le catalogue code **18 widgets de base**, **12 affichés avec un cadenas Pro** et **7 supplémentaires en labo général**. Worker inclut les widgets Pro. Les intitulés ci-dessous sont ceux du catalogue français. Les accès décrivent le code du dépôt au 30 novembre. Les écrans immersifs du tableau précédent sont des propositions de maquette.

| Catégorie du catalogue | Widget | Accès | Ce que la personne peut faire |
|---|---|---|---|
| Study | Cahier | Base | Importer et classer des cours, lire par chapitre, chercher un passage et retrouver l’original. Le Carnet agrandi réunit signets, annotations, surlignages et notes. |
| Study | Flashcards | Base | Créer une question ou un texte à trous depuis un passage, importer un CSV et revenir à la source. |
| Study | Révisions du jour | Base | Revoir les cartes dues et programmer leur prochaine révision selon la réponse. |
| Study | Vol de focus | Base | Régler la durée, déchirer le billet, suivre le vol en plein écran et retrouver les minutes effectuées. |
| Study | Minuteur focus | Base | Régler un temps, lancer une session, la mettre en pause et la reprendre. |
| Study | Temps de focus | Base | Voir les minutes de la semaine en réunissant vols et minuteur. |
| Study | Tâches | Base | Ajouter et cocher une tâche, lui donner une échéance facultative. |
| Study | Notes | Base | Écrire et retrouver une note rapide sur son tableau. |
| Study | Compte à rebours | Base | Garder une date d’examen ou d’événement et voir le temps restant. |
| Study | Quiz | Pro | Répondre à des QCM sur le cours et retravailler ses erreurs. |
| Study | Schémas | Pro | Ajouter une image ou utiliser une page du cours, masquer des légendes et s’interroger dessus. |
| Study | Mon espace Study | Pro | Explorer ses matières, cours et chapitres en Arbre ou en Constellations. Ouvrir le Cahier, les notes ou les cartes associées au chapitre. |
| Chill | Respiration guidée | Base | Suivre le rythme visuel d’une respiration. |
| Chill | Ambiance sonore | Base | Mélanger pluie, vent, feu de bois, cabine d’avion et bruit blanc. |
| Chill | Suivi de lecture | Base | Garder son livre en cours, sa progression et ses citations. |
| Chill | Playlist | Base | Retrouver une playlist Spotify ou YouTube et ouvrir son lecteur. |
| Chill | Pause détente | Base | Choisir une courte pause guidée, par exemple regarder au loin ou marcher. |
| Chill | Tableau d’inspiration | Base | Épingler des photos personnelles accompagnées d’une légende. |
| Chill | Mon petit jardin | Pro | Planter, arroser et retrouver ses plantes. |
| Chill | Atelier de dessin | Pro | Dessiner au doigt, à la souris ou au stylet et retrouver sa création. |
| Chill | Coloriage | Pro | Remplir un dessin zone par zone. |
| Chill | Puzzle photo | Pro | Recomposer une image en taquin, éventuellement avec sa propre photo. |
| Chill | Tangram | Pro | Déplacer les sept pièces pour recomposer une silhouette. |
| Chill | Fenêtre d’ambiance | Pro | Ouvrir une scène animée de pluie, de forêt ou de cheminée. |
| Chill | Mes ambiances | Pro | Retrouver un fond, une scène et un mélange sonore, régler l’arrêt progressif du son. |
| Chill | J’ai cinq minutes | Pro | Choisir ou tirer au sort une activité courte. |
| Quotidien | Heure | Base | Lire l’heure et la date locales. |
| Quotidien | Habitudes | Base | Cocher les habitudes du jour et retrouver les jours suivis. |
| Quotidien | Mes raccourcis | Base | Épingler des liens vers des outils, des documents ou des cours. |
| Quotidien | Dictée | Pro | Dicter du texte au micro pour l’ajouter à une note, selon le navigateur. |
| Quotidien | Aujourd’hui | Labo | Regrouper tâches, habitudes, rendez-vous et échéances. Ouvrir leur outil d’origine. Pro ajoute notamment la préparation de demain. |
| Quotidien | Agenda | Labo | Planifier et consulter les rendez-vous du jour ou de la semaine. Pro ajoute répétitions et modèles. |
| Quotidien | Liste de courses | Labo | Ranger par rayon, préciser quantités et unités, cocher les achats et recevoir les ingrédients manquants. Pro garde des listes réutilisables. |
| Quotidien | Mes dépenses | Labo | Saisir les dépenses et voir leurs totaux mensuels. Pro ajoute budgets, répartitions et comparaisons. |
| Quotidien | Mes abonnements | Labo | Suivre les échéances et confirmer un paiement pour créer la dépense liée une seule fois. Pro ajoute des prévisions et des filtres. |
| En préparation | Guide Study | Labo | Suivre les étapes du premier cours jusqu’à la première séance de révision. |
| En préparation | Qu’est-ce qu’on mange ? | Labo | Chercher ou tirer une recette, cuisiner avec son frigo, garder des recettes et envoyer les ingrédients manquants aux courses. |

### Fonctions communes à garder accessibles

| Fonction | Ce qu’il faut retrouver en dessinant un mode |
|---|---|
| Entrée et compte | Connexion Google ou code email, premier lancement avec Study et Chill ou espace vide, sauvegarde du compte, parrainage, choix de langue et installation de l’app web. Verrouillage facultatif par code et délai d’inactivité. |
| Navigation | Menu latéral, roue des modes, modes personnels, favoris qui ouvrent le bon widget sur sa page et catalogue avec recherche et aperçu. La roue change de mode. Les points et les swipes changent de page dans le mode courant. |
| Disposition | Pages par mode, ajout, renommage, retrait, déplacement entre pages, taille des widgets et vue agrandie. Accès clavier et tactile selon l’action. La présentation Pages est celle par défaut. Le sélecteur Grille, Tableau libre ou Pages est en labo. |
| Apparence | Fond par mode, photo personnelle, thème, accent, densité, coins, verre, flou et typographie. Import de polices et fond vidéo dans l’offre Pro. Le Carnet a ses propres réglages de lecture. |
| Aide au travail | Actions IA sur les cours selon l’accès et les crédits, notamment cartes, quiz, résumés et aide sur un passage. Zvi est l’assistant Worker du tableau. Ses actions couvrent notamment les tâches, les notes et l’ouverture d’un cours ou d’un mode. |
| Continuité | Conserver le cours, le chapitre et le passage lors d’un aller-retour. Laisser revenir aux outils personnalisés du tableau. Garder les actions accessibles au clavier, sur téléphone et avec réduction des animations. |

[Catalogue et règles d’accès](../site/dashboard.html) · [Modes](../site/dash/modes.js) · [Constellations](../site/study/constellations.js) · [Carnet](../site/study/carnet.js)

## Images dans un cours importé

**Retour de terrain.** Damien et un ami ont essayé l’import de cours et rapportent que le parcours fonctionne bien. Leur difficulté concerne les images présentes dans le document. Le fichier de leur essai n’a pas été fourni. On peut déjà expliquer le comportement du lecteur à partir du dépôt.

| Source | Ce que fait le Cahier aujourd’hui | Ce qu’on voudrait pouvoir dessiner |
|---|---|---|
| PDF avec du texte et des illustrations | Le lecteur affiche le texte extrait page par page. L’original privé téléchargeable conserve la mise en page, les figures et les légendes. Le widget Schémas sait déjà dessiner une page PDF entière à la demande. | À l’endroit où je lis, « Voir la page originale » ouvre la bonne page, puis « Revenir au texte » me rend exactement mon passage. Je peux grossir une figure avec sa légende. |
| PDF avec une page scannée ou entièrement scanné | L’import évalue la quantité moyenne de texte du fichier. Il conserve l’original d’un scan. Une page sans texte au milieu d’un PDF mixte peut donc passer inaperçue en lecture. | À la place de cette page, afficher son visuel et son numéro, même sans texte reconnu. Prévoir l’état de chargement, une nouvelle tentative en cas d’échec et l’accès à l’original. |
| Document Word | Le sélecteur du Cahier accepte PDF, TXT, MD et texte collé. Un fichier Word DOCX avec ses images demanderait un nouvel import. Pour essayer avec le lecteur actuel, on peut exporter le document en PDF. | Dans un futur import DOCX, montrer l’image à son emplacement de lecture, sous le bon titre et avec sa propre légende. Pour une image insérée deux fois, garder les deux emplacements. |

**Premier essai recommandé.** Maquetter la page originale à côté du texte sur ordinateur et en plein écran sur téléphone. Cela couvre aussi les flèches, tableaux et schémas dessinés directement dans le PDF. Le rendu de page du widget Schémas fournit un point de départ dans le code. On peut tester l’accès visuel sans reconnaissance de texte ni génération d’images. L’OCR garde un objectif distinct, rendre un scan consultable par recherche et sélection de texte.

**Étape suivante si l’aller-retour ralentit la lecture.** Essayer une figure directement dans le chapitre avec sa légende, un bouton « Agrandir » et une référence à la page source. Si le rapprochement entre un visuel et sa légende est incertain, ouvrir la page entière. Pour les cours déjà importés, partir de l’original privé conservé. Les positions de texte utilisées par les annotations et les flashcards doivent rester stables.

**Test à refaire ensemble avec trois fichiers.** Prendre un PDF contenant une photo, un diagramme vectoriel et leurs légendes, un PDF mixte contenant une page entièrement scannée, et un DOCX avec la même figure sous deux titres différents. Demander « Retrouve la figure 2, lis sa légende, puis reviens à ta note ». Observer sur mobile et ordinateur si la personne ouvre la bonne figure, lit la légende au zoom et revient au même passage. Le DOCX sert à tester la future maquette. Le parcours PDF peut partir d’un cours déjà importé.

**Question à transmettre à ChatGPT pour travailler la maquette**

> Mon lecteur de cours conserve le PDF original, affiche le texte par chapitre et permet déjà de transformer une page PDF en schéma de révision. Comment montrer à un étudiant une figure avec sa légende au moment où il la rencontre, puis le ramener exactement à sa note ? Dessine deux variantes sur téléphone et ordinateur. Montre un PDF avec un diagramme vectoriel, une page scannée au milieu d’un chapitre et, pour un futur import Word, une illustration réutilisée avec deux légendes. Indique laquelle tu testerais d’abord et pourquoi.

[Import du Cahier](../site/study/cahier.js) · [Rendu des pages PDF dans Schémas](../site/study/schemas.js) · [Étude prévue sur les scans et photos, section S9](../IDEES.md)

## Pistes produit à placer dans les maquettes

| Besoin | Fonction proposée | Point d’entrée |
|---|---|---|
| Un horaire change | **Ma semaine a changé** propose des créneaux pour les révisions touchées et montre la consigne d’origine. | Quotidien → Agenda ou Aujourd’hui |
| Je reprends après une interruption | **Reprendre ici** conserve le passage, le document et la prochaine action en une phrase. | Study → Cahier, puis Travail & projets |
| Quelqu’un doit me répondre | **En attente de** réunit demande, destinataire, date de relance et réponse qui débloque mon travail. | Travail & projets |
| Une démarche comporte plusieurs justificatifs | **Dossier prêt à envoyer** suit la pièce manquante, l’échéance et la preuve après envoi. | Quotidien → Démarches |
| Je prépare plusieurs repas | **Dîners de la semaine** ajuste les portions, réserve les restes et regroupe ce qui manque. | Nutrition → Repas, relié à Liste de courses |
| J’attends ma prochaine paie | **Avant la prochaine paie** réunit les factures et les abonnements dus avant la date saisie. | Quotidien → Budget |
| J’ai peu de temps pour bouger | **Ma séance de sport** ouvre la version de ma routine qui tient dans le créneau. | Sport |
| J’ai un rendez-vous demain | **Préparer le départ** rattache au rendez-vous le lieu, le document et la liste des affaires à emporter. | Quotidien → Agenda |

Le carnet d’idées détaille aussi les pistes Study (planning de révision, emploi du temps importé, coefficients, oral, frise, vocabulaire, examen blanc, OCR et écoute), Focus (vol de groupe, escale, carnet de vols, suivi par matière), Nutrition et bien-être (journal alimentaire, hydratation), ainsi que la maison, la colocation et les voyages. La comparaison avec Notion et les critères du pilote américain y sont conservés. [Carnet d’idées et historique des propositions](../IDEES.md)

**Références visuelles du dossier.** Pour partir d’un cas concret, comparer l’écran actuel à l’entrée Study sans cours, puis avec un cours. [Study actuel](apercus/study-actuel.jpg) · [Première visite](apercus/study-propose-sans-cours.jpg) · [Avec un cours](apercus/study-propose-avec-cours.jpg)

La vidéo montre l’aller-retour entre deux pages du dashboard. Le classeur réunit les huit usages, la comparaison avec Notion, les sources et les critères du pilote. [Voir le slide](renzvi-slide-widgets.webm) · [Ouvrir la recherche produit](renzvi-recherche-produit.xlsx)
