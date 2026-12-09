// Notes laissées par d'autres errants (textes originaux).

export const NOTES = {
  0: [
    { titre: 'Ticket de caisse froissé', texte: 'Au dos, au stylo : « J\'ai trébuché dans le couloir des archives et je suis tombé ICI. Le mur n\'était pas là. Le mur n\'était PAS là. »' },
    { titre: 'Post-it jaune', texte: 'Ne compte pas les néons. J\'en étais à 4112 quand j\'ai compris que je repassais devant le même.' },
    { titre: 'Page de carnet', texte: 'Jour 3 (je crois). La moquette ne sèche jamais. Il n\'y a personne. Le bruit des lampes, on finit par l\'entendre même en fermant les yeux.' },
    { titre: 'Note au marqueur', texte: 'SI TU LIS ÇA : cherche une porte qui ne ressemble pas aux autres. Un panneau vert. Ne t\'arrête pas devant les lampes qui clignotent.' },
    { titre: 'Morceau de papier peint', texte: 'Quelqu\'un a gratté le papier peint. Dessous, encore du papier peint. Jaune.' },
  ],
  1: [
    { titre: 'Bordereau de livraison', texte: 'Caisse n°27 : « eau d\'amande ×12, piles ×40 ». Signé par personne. Les caisses arrivent toutes seules, la nuit.' },
    { titre: 'Carnet d\'un groupe', texte: 'On était cinq. On a laissé des flèches à la craie. Les flèches ne mènent nulle part, mais au moins on sait qu\'on est passés par là.' },
    { titre: 'Avertissement', texte: 'Quand les lumières s\'éteignent par zone, NE RESTE PAS DANS LE NOIR. Il y a des yeux. Ils sourient. Braque ta lampe sur eux, ils détestent ça.' },
    { titre: 'Liste griffonnée', texte: '1. Toujours garder une pile de rechange.\n2. L\'eau d\'amande calme la tête.\n3. Les escaliers « B2 » descendent. Personne n\'est jamais remonté.' },
  ],
  2: [
    { titre: 'Rapport de maintenance', texte: 'Pression anormale secteur 9. Température : 41 °C. Le technicien affecté n\'a pas rendu son rapport. Ni son badge.' },
    { titre: 'Gravé sur un tuyau', texte: 'ÇA COGNE TOUJOURS TROIS FOIS AVANT D\'ARRIVER' },
    { titre: 'Feuille brûlée', texte: '…les couloirs se resserrent quand on court. Marche. Économise ton souffle. Les portes « SERVICE » mènent plus bas, là où ça grésille.' },
    { titre: 'Dessin d\'enfant', texte: 'Un bonhomme bâton entre deux tuyaux, et au-dessus, deux yeux et un grand sourire. Écrit en dessous : « mon ami ».' },
  ],
  3: [
    { titre: 'Journal du gardien', texte: 'Les armoires bourdonnent plus fort quand quelque chose approche. Écoute-les. Elles préviennent.' },
    { titre: 'Badge plastifié', texte: '« ACCÈS NIVEAU 4 — AUTORISATION RÉVOQUÉE ». La photo a été découpée.' },
    { titre: 'Dernière page', texte: 'J\'ai vu un panneau « SORTIE ? » avec un point d\'interrogation. Même les panneaux ne savent plus. Je vais quand même essayer.' },
    { titre: 'Message en morse', texte: 'Quelqu\'un a tapé sur un tuyau pendant des heures. Traduit : « C-E-N-E-S-T-P-A-S-L-A-F-I-N ».' },
  ],
};

export function noteFor(levelId, index) {
  const list = NOTES[levelId] || NOTES[0];
  return { ...list[index % list.length], id: `${levelId}-${index % list.length}` };
}

export function notesCount() {
  return Object.values(NOTES).reduce((s, l) => s + l.length, 0);
}
