/** About how wide a text is, in em. Chinese characters are square, other letters take a little more than half of that. */
export const textWidth = text => [...text].reduce((w, x) => w + (x > '\u2e80' ? 1 : .57), 0);

// How wide a name is when it is broken between two words in the best place; one word stays on one line.
const twoLines = name => {
  const words = name.split(' ');
  return Math.min(textWidth(name), ...words.slice(1).map((_, i) => Math.max(...[words.slice(0, i + 1), words.slice(i + 1)].map(l => textWidth(l.join(' '))))));
};
/** What the style sheet needs to give all names of the list one size: the widest name on one line and on two,
 *  and how large two lines can be in the height of a row. The list is 8.4em high; its own text shrinks with more than five rows. */
export const openingSizes = names => {
  const rows = Math.max(1, names.length), dense = rows > 3, own = Math.min(1, 5 / rows);
  const gap = dense ? .19 : .32, padding = dense ? .08 : Math.min(.48, .8 / rows);
  const row = (8.4 / own + gap) / rows - gap - 2 * padding;
  return { rows, dense, one: Math.max(1, ...names.map(textWidth)), two: Math.max(1, ...names.map(twoLines)), tall: row / 2 / 1.16 };
};
