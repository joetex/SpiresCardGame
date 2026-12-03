export const SUITS = ['S', 'H', 'D', 'C'];
const SYMBOL = { S: '♠', H: '♥', D: '♦', C: '♣' };
const RANK_LABEL = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };

/** Build `decks` standard 52-card decks (no jokers). Card value === rank (A=1 … K=13). */
export function makeDeck(decks = 1) {
  const cards = [];
  let id = 0;
  for (let d = 0; d < decks; d++)
    for (const suit of SUITS)
      for (let rank = 1; rank <= 13; rank++) cards.push({ id: id++, rank, suit });
  return cards;
}

export const card = (rank, suit, id = Math.random()) => ({ id, rank, suit });
export const rankLabel = (r) => RANK_LABEL[r] ?? String(r);
export const cardLabel = (c) => (c ? rankLabel(c.rank) + SYMBOL[c.suit] : '-');
export const cardsLabel = (cs) => cs.map(cardLabel).join(' + ');
