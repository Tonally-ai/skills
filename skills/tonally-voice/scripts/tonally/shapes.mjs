// The rules and the shapes of one round of suggestions, from a voice's habits - its
// replies counted as shares in % (writing.js, countHabits) - and the habits put right after
// the model wrote: natural.js uses them for every round. This file imports nothing: the agent
// skill carries a copy (agent-skill/skills/tonally-voice/scripts/tonally/shapes.mjs, kept the
// same by tools/check) to test a voice the way Tonally uses it.

// The rules for every suggestion of this voice, from its numbers: only the clear ones.
export function formRules(h) {
  if (!h) return [];
  const rules = [];
  if (h.lowerStart >= 70) rules.push('start with a lowercase letter');
  else if (h.lowerStart <= 10) rules.push('start with a capital letter');
  if (h.stop <= 15) rules.push('no full stop at the end');
  if (h.exclaim <= 3) rules.push('no exclamation marks');
  if (h.emoji <= 3) rules.push('no emoji');
  if (h.hashtag <= 2) rules.push('no hashtags');
  return rules;
}

// One shape per suggestion, drawn from the voice's mix and shuffled, so the short one is not
// always first. A voice that writes long gets long shapes; one with no questions gets none.
export function replyShapes(h, n, rand = Math.random) {
  if (!h || n < 1) return [];
  const shapes = [];
  const short = Math.min(n - 1, Math.round((n * h.under40) / 100));
  for (let i = 0; i < short; i++) shapes.push('a few words on one detail, under 40 characters');
  if (h.ask >= 15 && shapes.length < n - 1) shapes.push(`a real question you would want answered, ${h.median < 60 ? 'short' : 'one sentence'}`);
  const len = Math.max(60, Math.min(220, Math.round(((h.median || 50) * 1.8) / 10) * 10));
  while (shapes.length < n) shapes.push(h.multi >= 35 ? `two short sentences, about ${len} characters` : `one sentence, about ${len} characters`);
  for (let i = shapes.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shapes[i], shapes[j]] = [shapes[j], shapes[i]];
  }
  return shapes;
}

// ---- After the model wrote ---------------------------------------------------------------

const ENDS_ON_ABBREVIATION = /(?:\b[A-Z]|\betc|\bvs|\be\.g|\bi\.e)\.$/i;

export function tidyReply(text, h) {
  let t = String(text || '').trim();
  if (!h || !t) return t;
  if (h.stop <= 15 && /[^.]\.$/.test(t) && !ENDS_ON_ABBREVIATION.test(t)) t = t.slice(0, -1).trimEnd();
  if (h.exclaim <= 3) t = t.replace(/\s*!+$/, '');
  if (h.lowerStart >= 85) {
    const first = t.match(/^[A-Z][a-z']*/)?.[0] || '';
    // "I", "I'm" stay unless the voice writes all in lowercase; "AI", "NYC" always stay.
    const pronoun = /^I(?:'|$)/.test(first);
    if (first && /^[A-Z][a-z]/.test(t) && (!pronoun || h.allLower >= 60)) t = t[0].toLowerCase() + t.slice(1);
    else if (pronoun && h.allLower >= 60) t = 'i' + t.slice(1);
  }
  return t || String(text || '').trim();
}
