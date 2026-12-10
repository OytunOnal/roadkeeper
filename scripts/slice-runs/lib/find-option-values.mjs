// @level domain
// Roadkeeper — the values a shell command line gives an option: after the option alone or joined by `=`, each in
// double quotes, in single quotes, or bare up to a space, a quote or a shell operator.

const VALUE_CAP = 200; // characters of one value read: a label list or a path a command gives is far shorter

// The values `command` gives `option` (such as "--root"), in the order given; none when it gives none. `option` is
// a fixed word of the caller's, never outside text.
export function findOptionValues(command, option) {
  const given = new RegExp(`(?:^|\\s)${option}(?:=|\\s+)(?:"([^"\\n]{0,${VALUE_CAP}})"|'([^'\\n]{0,${VALUE_CAP}})'|` +
    `([^\\s"';&|()]{1,${VALUE_CAP}}))`, "g");
  return [...command.matchAll(given)].map((match) => match[1] ?? match[2] ?? match[3]);
}
