// The signs that give a reply away as machine-written - the same patterns the voice skill's
// checker looks for (agent-skill: references/natural-writing.md, scripts/check-voice.mjs; several
// adapted from the humanizer skills, MIT). Used on a voice Tonally builds itself (distill.js), so
// none of them ends up in its examples or its vocabulary.

const TELLS = [
  ['label opener', /^\s*(pro tip|quick tip|hot take|unpopular opinion|underrated|worth adding|reminder|psa)\s*[:\-]/i],
  ['praise opener', /^\s*(?:(?:great (?:point|question|post|thread|list|take)|love (?:this|that)|so true|well said|couldn'?t agree more|spot on|(?:you'?re|you are) (?:so |absolutely |100% )?right|100% this|this is so (?:true|real|important))\s*[!.,:])/i],
  ['"not X, it\'s Y"', /\b(it'?s|this is|that'?s) not (just |only |about )?[^.,;!?]{1,40}[,;-]\s*(it'?s|but)\b|\bnot [^.,;!?]{1,30}, but\b/i],
  ['stock word', /\b(game[- ]?chang(er|ing)|delve|leverage|elevate|unlock(ing)? (the|your)|journey|crucial|in today'?s (world|landscape)|let'?s dive|dive in|supercharge|seamless(ly)?|synergy|testament to|speaks volumes|cannot be overstated|a masterclass in|pivotal)\b/i],
  ['build-up', /^\s*(here'?s the thing|the thing is|here'?s why|the truth is|the reality is|let'?s be honest|real talk|fun fact)\s*[:,.-]/i],
  ['reveal', /\bthe (answer|secret|trick|key|lesson|catch|kicker|real question|real problem)\s*(is)?\s*:\s*\S/i],
  ['strawman', /^\s*(?:most people (?:think|believe|assume|get this wrong)|everyone (?:says|thinks|assumes)|contrary to popular belief)\b/i],
  ['engagement closer', /(?:what do you think|thoughts\?|agree\?|who else|let me know)\W*$/i],
  ['meme format', /(?:^|\W)(nobody:|the audacity|me pretending|plot twist|in this economy|it'?s giving)/i],
];

// The names of the signs in a line ([] when it reads as a person).
export function tellsIn(text) {
  const s = String(text || '');
  return TELLS.filter(([, re]) => re.test(s)).map(([name]) => name);
}

// Words in a row a line shares with any of `texts` (lower case, letters and digits only) -
// how an example that copies a post, or one that repeats its post back, is told apart.
const words = (s) => String(s || '').toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];
export function sharesRun(line, texts, n = 5) {
  const w = words(line);
  if (w.length < n) return false;
  const runs = new Set();
  for (let i = 0; i + n <= w.length; i++) runs.add(w.slice(i, i + n).join(' '));
  for (const t of texts) {
    const tw = words(t);
    for (let i = 0; i + n <= tw.length; i++) if (runs.has(tw.slice(i, i + n).join(' '))) return true;
  }
  return false;
}

// ---- How someone writes, counted --------------------------------------------------------------
// The habits a model gets wrong when it only reads examples - how long replies really are, how
// often there is a second sentence, a full stop, a capital at the start - as shares (0-100) of
// `texts`. Counted at import from the account's posts (distill.js, kept with the voice as
// habits.reply), and from the replies the user posted since (natural.js).
const EMOJI = /\p{Extended_Pictographic}/u;
const sentences = (s) => (s.trim().replace(/[.!?…]+$/, '').match(/[.!?]+\s/g) || []).length + 1;
const middle = (nums) => {
  const a = [...nums].sort((x, y) => x - y);
  return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : Math.round((a[a.length / 2 - 1] + a[a.length / 2]) / 2)) : 0;
};

export function countHabits(texts) {
  const list = (texts || []).map((t) => String(t || '').trim()).filter(Boolean);
  const n = list.length;
  if (!n) return null;
  const pct = (f) => Math.round((list.filter(f).length / n) * 100);
  return {
    n,
    median: middle(list.map((x) => x.length)),
    under40: pct((x) => x.length < 40),
    multi: pct((x) => sentences(x) > 1),
    stop: pct((x) => /\.$/.test(x) && !/\.\.$/.test(x)),
    ask: pct((x) => x.includes('?')),
    lowerStart: pct((x) => /^[a-z]/.test(x)),
    allLower: pct((x) => /[a-z]/.test(x) && !/[A-Z]/.test(x)),
    exclaim: pct((x) => x.includes('!')),
    emoji: pct((x) => EMOJI.test(x)),
    hashtag: pct((x) => /(^|\s)#\w/.test(x)),
    link: pct((x) => /https?:\/\/|\bt\.co\//.test(x)),
    dash: pct((x) => /[—–]/.test(x)),
    hyphenDash: pct((x) => /\s-\s/.test(x)),
    ellipsis: pct((x) => /\.\.\.|…/.test(x)),
    semicolon: pct((x) => /;/.test(x.replace(/&\w+;/g, ''))),
  };
}
