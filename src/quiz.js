// Contenu et barème. Ordre des sacs : cinq, loulou, kate, jour, icare.
export const IDS = ['cinq', 'loulou', 'kate', 'jour', 'icare'];
export const Q = [
  { h: '19:00', kind: 'fabric', q: 'Que portez-vous\nce soir ?', a: [
    { t: 'Du satin', v: 'satin', r: 'Satin noir.', s: [2, 1, 0, 1, 0] },
    { t: 'Du velours', v: 'velours', r: 'Velours.', s: [0, 2, 0, 2, 0] },
    { t: 'Du vinyle', v: 'vinyle', r: 'Vinyle.', s: [1, 0, 3, 0, 1] },
    { t: 'De l’or', v: 'lame', r: 'Lamé or.', s: [0, 1, 0, 0, 3] } ] },
  { h: '20:30', kind: 'hold', q: 'On vous attend.\nFaites attendre.', a: [
    { max: 8, say: 'Presque à l’heure.', s: [0, 0, 0, 3, 0] },
    { max: 25, say: 'Le quart d’heure parisien.', s: [2, 1, 1, 0, 0] },
    { max: 50, say: 'La table s’est tue.', s: [1, 2, 1, 0, 1] },
    { max: 999, say: 'On ne parle plus que de vous.', s: [0, 0, 1, 0, 3] } ] },
  { h: '22:15', q: 'Où vous\ntrouve-t-on ?', a: [
    { t: 'Au centre de la table', r: 'Au centre de la table.', s: [0, 2, 0, 0, 2] },
    { t: 'Face à la porte', r: 'Face à la porte.', s: [0, 0, 0, 3, 0] },
    { t: 'Près de la sortie', r: 'Près de la sortie.', s: [3, 0, 1, 0, 0] },
    { t: 'Au bar, debout', r: 'Au bar, debout.', s: [0, 1, 3, 0, 0] } ] },
  { h: '00:00', kind: 'light', q: 'Quelle lumière\nvous va ?', a: [
    { t: 'Le flash', v: 'flash', r: 'Au flash.', s: [0, 0, 1, 0, 3] },
    { t: 'La bougie', v: 'bougie', r: 'À la bougie.', s: [1, 3, 0, 0, 0] },
    { t: 'Le néon rouge', v: 'neon', r: 'Sous un néon rouge.', s: [1, 0, 3, 0, 0] },
    { t: 'La lune', v: 'lune', r: 'Sous la lune.', s: [2, 0, 0, 2, 0] } ] },
  { h: '02:40', q: 'On vous demande\nvotre nom.', a: [
    { t: 'Tout le monde le connaît', r: 'Un nom que tout le monde connaît.', s: [0, 0, 0, 2, 2] },
    { t: 'Vous en donnez un faux', r: 'Un faux nom.', s: [3, 0, 1, 0, 0] },
    { t: 'Vous souriez', r: 'Un sourire en guise de nom.', s: [0, 3, 0, 0, 1] },
    { t: 'Vous ne dites rien', r: 'Pas un mot.', s: [1, 0, 2, 1, 0] } ] },
  { h: '05:00', q: 'Que reste-t-il\ndans votre sac ?', a: [
    { t: 'Un rouge à lèvres', r: 'Un rouge à lèvres.', s: [0, 0, 4, 0, 0] },
    { t: 'Un carnet, un stylo', r: 'Un carnet, un stylo.', s: [0, 0, 0, 4, 0] },
    { t: 'Une clé qui n’est pas la vôtre', r: 'Une clé qui n’est pas la vôtre.', s: [4, 0, 0, 0, 0] },
    { t: 'La rose de la table', r: 'La rose de la table.', s: [0, 4, 0, 0, 0] },
    { t: 'Toute votre vie', r: 'Toute votre vie.', s: [0, 0, 0, 0, 4] } ] },
];
export const FINAL = { h: '05:07', q: 'Tirez la soie.' };
export const RESULT = {
  cinq: { name: 'Le 5 à 7', line: 'Vous avez l’art de disparaître sans jamais manquer. On vous cherche encore, vous êtes déjà ailleurs.', fact: 'Petit hobo en cuir lisse, bandoulière réglable, fermoir monogramme.' },
  loulou: { name: 'Loulou', line: 'Vous entrez, la pièce se réchauffe. Vous n’organisez pas la fête : elle vous suit.', fact: 'Rabat en pointe, cuir matelassé en Y, double chaîne. Il porte le nom de Loulou de la Falaise, amie et muse d’Yves Saint Laurent.' },
  kate: { name: 'Kate', line: 'Peu de mots, aucun de trop. La nuit vous va parce que vous ne lui demandez rien.', fact: 'Pochette à rabat en cuir grainé, longue chaîne dorée.' },
  jour: { name: 'Sac de Jour', line: 'Vous saviez déjà comment la soirée finirait. Le pouvoir, chez vous, ne fait pas de bruit.', fact: 'Cabas architecturé en cuir grainé, soufflets accordéon, cadenas argenté.' },
  icare: { name: 'Icare', line: 'Trop près du soleil, et alors. Vous n’avez jamais su faire petit, et personne ne vous le demande.', fact: 'Cabas maxi, agneau matelassé, monogramme démesuré.' },
};
export const holdIndex = m => Q[1].a.findIndex(o => m < o.max);
export function tally(ans) { const s = [0, 0, 0, 0, 0]; ans.forEach((a, i) => Q[i].a[a].s.forEach((v, k) => s[k] += v)); return s; }
export function winner(ans) { // égalité : la dernière réponse tranche
  const s = tally(ans), m = Math.max(...s), c = s.map((v, i) => v === m ? i : -1).filter(i => i >= 0); if (c.length === 1) return c[0];
  for (let q = ans.length - 1; q >= 0; q--) { const w = Q[q].a[ans[q]].s, b = Math.max(...c.map(i => w[i])), r = c.filter(i => w[i] === b); if (r.length === 1) return r[0]; c.splice(0, c.length, ...r); } return c[0];
}
