// Notes laissées par d'autres errants (textes originaux).

export const NOTES = {
  0: [
    { titre: 'Ticket de caisse froissé', texte: 'Au dos, au stylo : « J\'ai trébuché dans le couloir des archives et je suis tombé ICI. Le mur n\'était pas là. Le mur n\'était PAS là. »' },
    { titre: 'Post-it jaune', texte: 'Ne compte pas les néons. J\'en étais à 4112 quand j\'ai compris que je repassais devant le même.' },
    { titre: 'Page de carnet', texte: 'Jour 3 (je crois). La moquette ne sèche jamais. Il n\'y a personne. Le bruit des lampes, on finit par l\'entendre même en fermant les yeux.' },
    { titre: 'Note au marqueur', texte: 'SI TU LIS ÇA : il n\'y a pas de porte ici. Cherche un mur qui tremble, comme une image mal réglée. Et traverse-le.' },
    { titre: 'Morceau de papier peint', texte: 'Quelqu\'un a gratté le papier peint. Dessous, encore du papier peint. Jaune.' },
  ],
  1: [
    { titre: 'Bordereau de livraison', texte: 'Caisse n°27 : « eau d\'amande ×12, piles ×40 ». Signé par personne. Les caisses arrivent toutes seules, la nuit.' },
    { titre: 'Carnet d\'un groupe', texte: 'On était cinq. On a laissé des flèches à la craie. Les flèches ne mènent nulle part, mais au moins on sait qu\'on est passés par là.' },
    { titre: 'Avertissement du M.E.G.', texte: 'SOURIANTS. Ils viennent vers la lumière. Éteins ta lampe, ne les quitte pas des yeux, recule lentement. NE COURS PAS.' },
    { titre: 'Liste griffonnée', texte: '1. Toujours garder de l\'eau d\'amande.\n2. Les caisses ne sont pas toutes sûres.\n3. Les portes « MAINTENANCE » mènent aux tuyaux.' },
  ],
  2: [
    { titre: 'Rapport de maintenance', texte: 'Pression anormale secteur 9. Température : 41 °C. Le technicien affecté n\'a pas rendu son rapport. Ni son badge.' },
    { titre: 'Gravé sur un tuyau', texte: 'ÇA COGNE TOUJOURS TROIS FOIS AVANT D\'ARRIVER' },
    { titre: 'Feuille brûlée', texte: '…il fait de plus en plus chaud. Marche. Économise ton souffle. Les portes « SERVICE » mènent à la station, là où ça grésille.' },
    { titre: 'Dessin d\'enfant', texte: 'Un bonhomme bâton entre deux tuyaux, et au-dessus, deux yeux et un grand sourire. Écrit en dessous : « mon ami ».' },
  ],
  3: [
    { titre: 'Journal du gardien', texte: 'Les armoires bourdonnent plus fort quand quelque chose approche. Écoute-les. Elles préviennent.' },
    { titre: 'Badge plastifié', texte: '« ACCÈS NIVEAU 4 — AUTORISATION RÉVOQUÉE ». La photo a été découpée.' },
    { titre: 'Dernière page', texte: 'J\'ai trouvé un ascenseur qui marche encore. Il paraît qu\'en haut il y a des bureaux, de l\'eau, et le calme.' },
    { titre: 'Message en morse', texte: 'Quelqu\'un a tapé sur un tuyau pendant des heures. Traduit : « C-E-N-E-S-T-P-A-S-L-A-F-I-N ».' },
  ],
  4: [
    { titre: 'Affiche du M.E.G.', texte: 'Zone relativement sûre. Remplissez vos bouteilles. Laissez-en pour les suivants.' },
    { titre: 'Mémo interne', texte: 'La réunion de lundi est maintenue. Personne ne sait qui l\'a convoquée, ni quel lundi.' },
    { titre: 'Mot sur un écran', texte: 'On peut rester ici longtemps. C\'est bien ça le problème.' },
  ],
};

export function noteFor(levelId, index) {
  const list = NOTES[levelId] || NOTES[0];
  return { ...list[index % list.length], id: `${levelId}-${index % list.length}` };
}

export function notesCount() {
  return Object.values(NOTES).reduce((s, l) => s + l.length, 0);
}
