// Decides in which order the four answer options (A to D) are shown to a student.
//
// The order is a 4-letter string such as 'CADB': "show the original option C first, then A, ...".
// The database always stores the ORIGINAL letter of the option a student picked, so scoring
// (selected_option = correct_option) does not care about the display order.

class OptionShuffler {
  static DEFAULT_ORDER = 'ABCD';

  // random is a function that returns a number from 0 up to (not including) 1.
  // Tests pass their own, so the result can be predicted.
  constructor(random = Math.random) {
    this.random = random;
  }

  // Fisher-Yates shuffle: walk from the end and swap each letter with a random earlier one.
  shuffledOrder() {
    const letters = OptionShuffler.DEFAULT_ORDER.split('');
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    return letters.join('');
  }

  // Turns a question row (option_a ... option_d) and an order into [{ key, text }, ...]
  static toOptions(row, order) {
    return order.split('').map((key) => ({ key, text: row[`option_${key.toLowerCase()}`] }));
  }
}

module.exports = OptionShuffler;
