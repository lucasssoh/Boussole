/**
 * The name of a model as the learner reads it under the field of the Aside: without its publisher,
 * its variant after a colon, or the sizes at its end (`nvidia/nemotron-3-ultra-550b-a55b:free`
 * reads `nemotron-3-ultra`). A name that would come out empty stays whole.
 */
export function shortModelName(model: string): string {
  const name = model.slice(model.lastIndexOf('/') + 1).split(':')[0];
  const words = name.split('-');
  while (words.length > 1 && SIZE.test(words.at(-1)!)) {
    words.pop();
  }
  const short = words.join('-');
  return short === '' ? model : short;
}

/** A size of parameters: 70b, a55b (the active ones), 8x7b, 1.5b, 500m. */
const SIZE = /^(a?\d+(\.\d+)?[bm]|\d+x\d+(\.\d+)?b)$/i;
