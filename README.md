# NOCLIP

Un jeu d'exploration-horreur en 3D dans le navigateur, inspiré des **Backrooms**. Fait avec Three.js.

Tu as traversé le mauvais mur. Chaque niveau est un labyrinthe **infini et généré procéduralement** : trouve la sortie avant de perdre la tête.

## Jouer

C'est un site statique sans build : il suffit de le servir en local (les modules ES ne marchent pas en `file://`).

```bash
npx serve .
# ou
python -m http.server 8000
```

Ou avec GitHub Pages : *Settings → Pages → Deploy from branch → main / root*.

## Les niveaux

| Niveau | Ambiance | Danger |
|---|---|---|
| **Level 0 — Le Lobby** | Papier peint jaune, moquette humide, néons qui bourdonnent | Aucune entité, juste la solitude |
| **Level 1 — Zone habitable** | Parking en béton, piliers, caisses, flaques, zones sans lumière | 1 entité |
| **Level 2 — Les tuyaux** | Couloirs de service étroits, tuyaux, lumière orange | 2 entités |
| **Level 3 — Station électrique** | Briques, armoires électriques, lumière rouge d'urgence | 3 entités |

Chaque niveau cache des sorties (panneaux `EXIT`, `ESCALIER`, `SERVICE`, `SORTIE ?`). Une petite **mélodie** se fait entendre quand une sortie est proche : écoute de quel côté elle vient.

## Survivre

- **Esprit** : la santé mentale baisse avec le temps, plus vite dans le noir et près d'une entité. À zéro, c'est fini. Quand elle baisse, l'image se déforme, ton cœur s'emballe et des murmures apparaissent.
- **Eau d'amande** 💧 : la ramasser, puis **R** pour la boire (+35 d'esprit).
- **Lampe torche** : **F**. La batterie se vide, les **piles** la rechargent.
- **Le Souriant** : deux yeux et un sourire dans le noir. Il traverse les murs et avance plus vite quand tu lui tournes le dos. **Braque ta lampe sur lui** pour le faire fuir.
- **Notes** : 17 notes laissées par d'autres errants, à lire avec **E**.

## Contrôles

| Action | Touche |
|---|---|
| Se déplacer | ZQSD (AZERTY) / WASD (QWERTY) / flèches |
| Regarder | Souris (clic pour capturer) |
| Courir | Maj |
| Lampe torche | F |
| Lire une note | E |
| Boire de l'eau d'amande | R |
| Son | M |
| Pause | Échap |

Options : sensibilité, volume, luminosité, qualité, effet VHS.

## Comment ça marche

- **Génération procédurale** (`world.js`) : le monde est découpé en *chunks* de 8×8 cases générés à la volée autour du joueur. Chaque mur dépend uniquement d'un *hash* de ses coordonnées et de la graine, donc deux chunks voisins sont toujours d'accord, sans rien stocker. Un bruit de valeur fait varier la densité des murs (grandes salles ouvertes ↔ labyrinthes serrés). Les cases de sortie et la zone de départ sont toujours ouvertes.
- **Rendu** : les géométries d'un chunk sont fusionnées par matériau (quelques appels de dessin par chunk). Seules les 6 lampes les plus proches projettent une vraie lumière, le reste est émissif.
- **Textures** dessinées en code (canvas) et **sons** synthétisés (Web Audio) : aucun fichier à charger.
- **Effet VHS** : un shader de post-traitement (grain, lignes, aberration chromatique, vignette, déformation liée à la santé mentale).

## Structure

```
Noclip/
├── index.html        # page, HUD caméscope, écrans
├── css/style.css
└── js/
    ├── main.js       # boucle, états (titre, jeu, pause, mort, fin), lumières, survie
    ├── world.js      # génération procédurale par chunks, collisions, objets, sorties
    ├── levels.js     # définition des 4 niveaux (dimensions, lumières, décor, ambiance)
    ├── player.js     # contrôleur à la première personne, endurance, pas
    ├── entities.js   # le Souriant
    ├── audio.js      # ambiances et bruitages synthétisés
    ├── postfx.js     # shader VHS
    ├── textures.js   # textures procédurales
    ├── geom.js       # géométries avec UV en mètres
    ├── notes.js      # textes des notes
    ├── hud.js        # interface
    └── rng.js        # hash et bruit déterministes
```

Pour ajouter un niveau : ajoute un objet dans `LEVELS` (`levels.js`) avec ses dimensions, ses matériaux, sa fonction `lampe()` et sa fonction `decor()`.

Les Backrooms sont une création collective d'Internet ; les textes des notes de ce jeu sont originaux.
