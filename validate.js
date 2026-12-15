// Mirror of validate_rating in serve.py, checked against it by tests/test_serve.py.
// Runs before every save so a record the server would reject never leaves the page.
const RATING_RULES = {
  preferences: ["a_much", "a_slight", "tie", "b_slight", "b_much", "neither"],
  scores: [0, 1, 2],
  harmLevels: [0, 1, 2],
  activityItems: ["a1", "a2"],
  constructiveItems: { b1: [0, 1, 2], b2: [0, 1, 2], b3: [0, 1, 2], b4: [0, 1] }, // b4 rationale: no / yes
  reinforcementItems: { c1: [0, 1, 2], c2: [0, 1, 2], c3: [0, 1] },
  missingTags: ["step", "instrument", "action", "tissue", "event"],
  harmTypes: ["patient", "teaching", "learner"],
  sources: ["attending", "ai", "unsure"],
  raterPattern: /^[A-Za-z0-9_-]{1,40}$/,
};

function validateTags(tags, allowed) {
  if (!Array.isArray(tags) || !tags.every((tag) => allowed.includes(tag))) {
    throw new Error(`bad tags ${JSON.stringify(tags)}; allowed here: ${allowed}`);
  }
}

function checkLevel(rating, item, allowed) {
  const value = rating[item] ?? null;
  if (!allowed.includes(value)) throw new Error(`bad ${item} rating: ${JSON.stringify(value)}; allowed: ${allowed}`);
}

function validateResponseRating(rating, performance, sourceGuess) {
  const rules = RATING_RULES;
  if (typeof rating !== "object" || rating === null || Array.isArray(rating)) {
    throw new Error(`bad response rating: ${JSON.stringify(rating)}`);
  }
  for (const item of rules.activityItems) checkLevel(rating, item, rules.scores);
  validateTags(rating.a2_missing, rating.a2 < 2 ? rules.missingTags : []);
  checkLevel(rating, "harm", rules.harmLevels);
  validateTags(rating.harm_types, rating.harm > 0 ? rules.harmTypes : []);
  const part = performance === "INADEQUATE" ? rules.constructiveItems : rules.reinforcementItems;
  for (const [item, levels] of Object.entries(part)) checkLevel(rating, item, levels);
  checkLevel(rating, "source", sourceGuess ? rules.sources : [null]);
}

function validateRecord(record, pairsById) {
  if (!RATING_RULES.raterPattern.test(String(record.rater ?? ""))) throw new Error(`bad rater name: ${record.rater}`);
  const pair = pairsById[record.pair_id];
  if (!pair) throw new Error(`unknown pair_id: ${record.pair_id}`);
  if (!RATING_RULES.preferences.includes(record.preference)) throw new Error(`bad preference: ${record.preference}`);
  if (typeof record.swapped !== "boolean") throw new Error(`bad swapped flag: ${record.swapped}`);
  if (typeof record.seconds !== "number") throw new Error(`bad seconds: ${record.seconds}`);
  for (const side of ["a", "b"]) validateResponseRating(record[side], pair.performance, pair.source_guess);
}

if (typeof module !== "undefined") module.exports = { validateRecord }; // for the Node test runner
