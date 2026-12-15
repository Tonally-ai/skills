#!/usr/bin/env node
// Checks a Tonally voice file before it is pasted into Tonally - against the limits
// Tonally itself applies (extension/background/voicefile.js, the Sell your voice form)
// and against the patterns that make replies read as machine-written
// (references/natural-writing.md). No dependencies; Node 18 or later.
//
//   node check-voice.mjs <file>                       a voice file, or a voice-to-sell file
//   node check-voice.mjs <tonally-export.json>        lists the voices in a Tonally export
//   node check-voice.mjs extract <export> "<name>" [out.json]
//                                                     writes one voice of an export as a voice file
//   node check-voice.mjs link <file>                  an "Add to Tonally" link for a voice that passes
//   node check-voice.mjs replies <file> [voice file]  a batch of test replies: one per line, a JSON
//                                                     list, or the skill's "Post: … / Reply: …" form -
//                                                     with the voice, put right the way Tonally does
//                                                     and held against the voice's habits
//   node check-voice.mjs habits <file>                the habits of the user's own replies (one per
//                                                     line), as the block that goes into the voice
//   node check-voice.mjs prompt <voice file> <posts file> [folder]
//                                                     what Tonally sends the AI for each post - one
//                                                     file per post, for a blind test
//
// Exit code 1 when something must be fixed; warnings alone exit 0. The checks are
// exported too (check, checkReplies, repliesIn, postsIn, shapeOf, habitsOf, replyPrompt, voicesIn,
// voiceFile), so they can be tested without Node.
//
// tonally/ holds copies of Tonally's own code (extension/background in its repository: prompts.js,
// shapes.js, writing.js - the same files, kept the same by Tonally's checks), so the prompt and the
// numbers here are the ones Tonally uses.

import { buildGenerationSystemPrompt, buildGenerationUserPrompt } from './tonally/prompts.mjs';
import { formRules, replyShapes, tidyReply } from './tonally/shapes.mjs';
import { countHabits } from './tonally/writing.mjs';

const TEXT_FIELDS = ['summary', 'industry', 'emojiPolicy', 'replyGuidelines', 'postGuidelines', 'quoteGuidelines', 'extraContext'];
const LIST_FIELDS = ['toneTraits', 'styleRules', 'vocabulary', 'doList', 'dontList', 'examples'];
const KNOWN = new Set([...TEXT_FIELDS, ...LIST_FIELDS, 'habits']);
// The numbers Tonally reads from a voice's habits (its voicefile.js, cleanHabits).
const HABIT_KEYS = ['median', 'under40', 'multi', 'stop', 'ask', 'lowerStart', 'allLower', 'exclaim', 'emoji', 'hashtag', 'link', 'dash', 'hyphenDash', 'ellipsis', 'semicolon'];
// Without these, Tonally has no rule for that habit and the model goes back to its own.
const HABIT_WANTED = ['multi', 'stop', 'ask', 'lowerStart', 'exclaim', 'emoji', 'hashtag'];

let errors = [];
let warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);
const short = (s, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// "Add to Tonally": tonal.ly/add-voice reads the voice from the link's # part - which
// browsers never send to the server - as "v1." and the file, deflated and base64url-encoded.
export const ADD_URL = 'https://tonal.ly/add-voice';

// The link for a voice file's data, or null if it does not pass the check.
export async function voiceLink(data) {
  if (check(data).errors.length) return null;
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let packed;
  if (typeof CompressionStream === 'function') {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    packed = new Uint8Array(await new Response(stream).arrayBuffer());
  } else {
    packed = new Uint8Array((await import('node:zlib')).deflateSync(bytes));
  }
  let bin = '';
  for (let i = 0; i < packed.length; i += 0x8000) bin += String.fromCharCode(...packed.subarray(i, i + 0x8000));
  return `${ADD_URL}#v1.${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

// The JSON in a file's text - also an answer pasted with words around it (the
// outermost { ... }). null when there is none.
export function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    const a = text.indexOf('{');
    const b = text.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(text.slice(a, b + 1));
      } catch { /* none */ }
    }
    return null;
  }
}

// ---- patterns ------------------------------------------------------------------------------

const LINK = /\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|io|ai|co|net|org|app|dev|xyz)\b/i;
const MENTION = /(^|[^\w])@\w{2,}/;
const HASHTAG = /(^|\s)#\w{2,}/;
const EM_DASH = /—/;
const LABEL = /^\s*(pro tip|quick tip|hot take|unpopular opinion|underrated|worth adding|reminder|psa)\s*[:\-]/i;
// A reply that opens on praise ("Great point!", "Love this.") or is only "This." - not "love that the fix...".
const PRAISE = /^\s*(?:(?:great (?:point|question|post|thread|list|take)|love (?:this|that)|so true|well said|couldn'?t agree more|spot on|(?:you'?re|you are) (?:so |absolutely |100% )?right|100% this|this is so (?:true|real|important))\s*[!.,:]|this[.!]*\s*$)/i;
const NOT_BUT = /\b(it'?s|this is|that'?s) not (just |only |about )?[^.,;!?]{1,40}[,;-]\s*(it'?s|but)\b|\bnot [^.,;!?]{1,30}, but\b/i;
const STOCK = /\b(game[- ]?chang(er|ing)|delve|leverage|elevate|unlock(ing)? (the|your)|journey|crucial|in today'?s (world|landscape)|let'?s dive|dive in|supercharge|seamless(ly)?|synergy|testament to|speaks volumes|cannot be overstated|a masterclass in|pivotal|profound)\b/i;
// Patterns from blader/humanizer and jooray/humanizer (MIT) that show up in replies:
// a build-up before the point, a reveal behind a colon, and arguing with a view nobody stated.
const RUNUP = /^\s*(here'?s the thing|the thing is|here'?s why|the truth is|the reality is|let'?s be honest|real talk|fun fact|the irony)\s*[:,.-]/i;
const REVEAL = /\bthe (answer|secret|trick|key|lesson|catch|kicker|difference|real question|real problem)\s*(is)?\s*:\s*\S/i;
const STRAWMAN = /^\s*(?:most people (?:think|believe|assume|get this wrong)|everyone (?:says|thinks|assumes)|people (?:think|assume)|contrary to popular belief)\b/i;
// Weak alone (a person writes them too): flagged only when two turn up in the same reply.
const WEAK = [
  ['a hedge', /\b(arguably|perhaps|potentially|it'?s worth noting|it'?s important to (note|remember)|to be fair)\b/i],
  ['stacked intensifiers', /\b(really|truly|incredibly|absolutely|genuinely)\s+(really|truly|incredibly|absolutely|genuinely|so)\b/i],
  ['a tidy wrap-up', /\b(at the end of the day|all in all|in short|bottom line)\b/i],
  ['a curly quote', /[\u201c\u201d\u2018]/],
];
const MEME = /(?:^|\W)(nobody:|the audacity|me pretending|plot twist|in this economy|it'?s giving)/i;
const RESULT = /\b(saved (me|us) (months|weeks|years|hours|days)|\d+x(ed)?\b|\d+(\.\d+)?k (followers|users|mrr|arr|subscribers)|\$\d+(\.\d+)?[km]\b)/i;
const SENSITIVE = /\b(diagnos\w*|adhd|autis\w*|depress\w*|anxiety disorder|bipolar|cancer|hiv|pregnan\w*|christian|muslim|jewish|hindu|atheist|religio\w*|gay|lesbian|bisexual|transgender|democrat\w*|republican\w*|liberal|conservative|trade union|union member|convicted|criminal record)\b/i;
const IMITATES = /\b(inspired by|sounds like|in the style of|channel(?:l)?ing)\b/i;
const EXPERT = /\b(as (a|your) (doctor|physician|lawyer|attorney|financial advis[eo]r|therapist)|medical advice|legal advice|financial advice|investment advice)\b/i;
const CAMPAIGN = /\b(vote (for|against)|elect(ing)? |re-?elect|campaign(ing)? for|support (the )?(candidate|party))\b/i;
// A question tacked on at the end to get engagement ("What do you think?", "Thoughts?").
const CLOSER = /(?:what do you think|thoughts\?|agree\?|who else|let me know)\W*$/i;
// A whole reply that would fit under any post (references/what-x-rewards.md).
const GENERIC = /^\s*(so true|this|this\.|facts|100%|agreed|great (post|thread|point|take)|well said|love (this|it)|nailed it|exactly|underrated|based|wow|same|w|huge|let'?s go+|gm|congrats!*)[\s!.🔥💯🙌👏]*$/i;
// A semicolon - not the wink in ";)".
const SEMICOLON = /;(?!-?[()DPp])/;

// What everyday replies on X look like (references/natural-writing.md). Numbers vary by niche;
// these give a sense of scale.
const REAL = { median: 26, under40: 70, multi: 10, stop: 6, ask: 7 };

// selling: links, @mentions and hashtags break the creator rules; in a voice for the
// user's own replies they are their call (promotion is fine there) - worth a look only.
function textChecks(where, s, { example = false, selling = false } = {}) {
  if (EM_DASH.test(s)) warn(`${where}: has an em dash (—) - use a hyphen, comma or full stop: "${short(s)}"`);
  if (STOCK.test(s)) warn(`${where}: stock word "${s.match(STOCK)[0]}" reads as AI: "${short(s)}"`);
  if (RESULT.test(s)) warn(`${where}: invented-sounding result "${s.match(RESULT)[0]}" - the AI would claim it in the user's name: "${short(s)}"`);
  if (SENSITIVE.test(s)) warn(`${where}: "${s.match(SENSITIVE)[0]}" - a voice describes how someone writes, never health, beliefs, origin or orientation: "${short(s)}"`);
  if (!example) return;
  const promo = selling ? err : warn;
  const why = selling ? '' : ' - fine if the voice is meant to promote it, but not in every reply';
  if (LINK.test(s)) promo(`${where}: has a link${why}: "${short(s)}"`);
  if (MENTION.test(s)) promo(`${where}: has an @mention${why}: "${short(s)}"`);
  if (HASHTAG.test(s)) promo(`${where}: has a hashtag${why}: "${short(s)}"`);
  if (s.length > 280) err(`${where}: ${s.length} characters - keep it under 280: "${short(s)}"`);
  if (GENERIC.test(s)) warn(`${where}: fits under any post ("${short(s)}") - X's reply scoring flags replies like that as spam, and many users sending it reads as copy-paste: answer something in the post.`);
  if (LABEL.test(s)) warn(`${where}: opens with a label ("${s.match(LABEL)[1]}") - reads as AI: "${short(s)}"`);
  if (PRAISE.test(s)) warn(`${where}: opens with praise - reads as AI: "${short(s)}"`);
  if (NOT_BUT.test(s)) warn(`${where}: "not X, it's Y" line - reads as AI: "${short(s)}"`);
  if (MEME.test(s)) warn(`${where}: stock meme format "${s.match(MEME)[1]}": "${short(s)}"`);
  if (CLOSER.test(s)) warn(`${where}: ends on an engagement question - reads as AI: "${short(s)}"`);
  if (RUNUP.test(s)) warn(`${where}: builds up before the point ("${s.match(RUNUP)[1]}") - start with the point: "${short(s)}"`);
  if (REVEAL.test(s)) warn(`${where}: a reveal behind a colon ("the ${s.match(REVEAL)[1]}:") - reads as AI; just say it: "${short(s)}"`);
  if (STRAWMAN.test(s)) warn(`${where}: argues with a view nobody in the thread stated - answer the post instead: "${short(s)}"`);
  const weak = WEAK.filter(([, re]) => re.test(s)).map(([w]) => w);
  if (weak.length >= 2) warn(`${where}: ${weak.join(' and ')} together - each is fine alone, together they read as AI: "${short(s)}"`);
  // Text copied from X keeps HTML entities ("&amp;"), whose ";" is not a semicolon.
  if (SEMICOLON.test(s.replace(/&(?:[a-z]+|#\d+);/gi, ' '))) warn(`${where}: a semicolon - under 1% of real replies have one: "${short(s)}"`);
}

// ---- the shape of a set of replies ----------------------------------------------------------
// Examples - or a batch of test replies - that are all long and polished teach the AI to
// write every reply that way. The shape gives a voice away before any single word does.

const sentences = (s) => (s.trim().replace(/[.!?]+$/, '').match(/[.!?]+\s/g) || []).length + 1;
const median = (xs) => {
  const v = [...xs].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

// { n, median, under40, multi, stop, ask } - shares in % - for a list of replies.
export function shapeOf(list) {
  const n = list.length;
  const pct = (f) => (n ? Math.round((100 * list.filter(f).length) / n) : 0);
  return {
    n,
    median: n ? Math.round(median(list.map((s) => s.trim().length))) : 0,
    under40: pct((s) => s.trim().length < 40),
    multi: pct((s) => sentences(s) > 1),
    stop: pct((s) => /\.\s*$/.test(s)),
    ask: pct((s) => s.includes('?')),
  };
}

function shapeChecks(where, list) {
  if (list.length < 5) return;
  const s = shapeOf(list);
  if (!list.some((x) => x.trim().length < 40)) warn(`${where}: none under 40 characters - ${REAL.under40}% of real replies are; add 2 or 3 of only a few words.`);
  if (s.median > 80) warn(`${where}: median ${s.median} characters - real replies run about ${REAL.median}, and the AI copies the length.`);
  if (s.multi > 50) warn(`${where}: ${s.multi}% have two or more sentences - about ${REAL.multi}% of real replies do; make one sentence the default.`);
  if (s.stop >= 75) warn(`${where}: ${s.stop}% end with a full stop - about ${REAL.stop}% of real replies do; drop it on short ones.`);
  if (s.ask > 50) warn(`${where}: ${s.ask}% ask a question - about ${REAL.ask}% of real replies do; keep questions for when they are real.`);
}

// ---- a voice -----------------------------------------------------------------------------------

function checkVoice(name, voice, selling = false) {
  if (typeof name !== 'string' || !name.trim()) err('name: missing.');
  else if (name.length > 24) err(`name: ${name.length} characters - Tonally keeps 24: "${name}"`);
  if (!voice || typeof voice !== 'object' || Array.isArray(voice)) {
    err('voice: missing - the fields go inside "voice": { ... }.');
    return;
  }
  for (const k of Object.keys(voice)) if (!KNOWN.has(k)) warn(`voice.${k}: not a field Tonally reads - it is dropped.`);
  for (const f of TEXT_FIELDS) {
    const v = voice[f];
    if (v === undefined || v === '') continue;
    if (typeof v !== 'string') { err(`voice.${f}: should be text.`); continue; }
    if (v.length > 4000) err(`voice.${f}: ${v.length} characters - Tonally keeps 4000.`);
    textChecks(`voice.${f}`, v);
  }
  for (const f of LIST_FIELDS) {
    const v = voice[f];
    if (v === undefined) continue;
    if (!Array.isArray(v)) { err(`voice.${f}: should be a list of short lines.`); continue; }
    if (v.length > 40) err(`voice.${f}: ${v.length} entries - Tonally keeps 40.`);
    v.forEach((line, i) => {
      if (typeof line !== 'string') return err(`voice.${f}[${i + 1}]: should be text.`);
      if (line.length > 600) err(`voice.${f}[${i + 1}]: ${line.length} characters - Tonally keeps 600.`);
      // The don't list names the bad patterns on purpose.
      if (f !== 'dontList') textChecks(`voice.${f}[${i + 1}]`, line, { example: f === 'examples', selling });
    });
  }
  const has = (f) => (Array.isArray(voice[f]) ? voice[f].length > 0 : Boolean(String(voice[f] || '').trim()));
  if (!has('summary')) err('voice.summary: missing.');
  if (!has('toneTraits')) err('voice.toneTraits: missing.');
  if (!has('styleRules')) err('voice.styleRules: missing.');
  else if (voice.styleRules.length < 4) warn(`voice.styleRules: only ${voice.styleRules.length} - concrete habits (length, punctuation, capitalisation) make the voice consistent.`);
  const saysLength = (r) => typeof r === 'string' && /\b(characters?|chars|words?|sentences?|short|long|length|brief)\b/i.test(r.replace(/sentence[- ]case/gi, ''));
  if (Array.isArray(voice.styleRules) && voice.styleRules.length && !voice.styleRules.some(saysLength)) {
    warn('voice.styleRules: none says how long replies are - give a mix, e.g. "about half under 40 characters, the rest one sentence".');
  }

  const vocab = Array.isArray(voice.vocabulary) ? voice.vocabulary : [];
  if (vocab.length > 5) warn(`voice.vocabulary: ${vocab.length} entries - the AI reaches for every one of them; keep a few plain words.`);
  // One longer phrase is fine ("what worked for me"); several are catchphrases the AI repeats.
  const phrases = vocab.filter((w) => typeof w === 'string' && w.trim().split(/\s+/).length >= 4);
  if (phrases.length >= 2) warn(`voice.vocabulary: catchphrases (${phrases.map((w) => `"${w}"`).join(', ')}) - they would turn up in every reply; keep plain words.`);

  const ex = Array.isArray(voice.examples) ? voice.examples.filter((x) => typeof x === 'string') : [];
  if (ex.length < 5) warn(`voice.examples: ${ex.length} - write 5 to 8, varied in length and opening.`);
  if (ex.length > 8) warn(`voice.examples: ${ex.length} - Tonally shows the AI the first 8.`);
  const seen = new Set();
  ex.forEach((e, i) => { const k = e.trim().toLowerCase(); if (seen.has(k)) err(`voice.examples[${i + 1}]: appears twice.`); seen.add(k); });
  const firsts = {};
  for (const e of ex) { const w = (e.trim().split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z']/g, ''); if (w) firsts[w] = (firsts[w] || 0) + 1; }
  for (const [w, n] of Object.entries(firsts)) if (n >= 3) warn(`voice.examples: ${n} start with "${w}" - vary the openings.`);
  shapeChecks('voice.examples', ex);
  habitChecks(voice.habits, ex);
}

// ---- the voice's habits ------------------------------------------------------------------------
// Numbers about how the voice's replies run. Tonally turns them into a shape for each suggestion
// (one a few words, one a sentence, sometimes a question) and rules every one keeps (no full stop,
// a lowercase start), and puts right what the model drifts back to. Without them a voice from a
// file gets none of that until 15 replies were posted in it.

const habitsIn = (h) => (h && typeof h === 'object' && !Array.isArray(h) ? (h.reply && typeof h.reply === 'object' ? h.reply : h) : null);
const LABEL_OF = { under40: 'under 40 characters', multi: 'two or more sentences', stop: 'a full stop at the end', ask: 'a question', lowerStart: 'a lowercase start' };

function habitChecks(raw, ex) {
  if (raw === undefined) {
    warn('voice.habits: missing - without them Tonally gives every reply the same shape until 15 replies were posted in the voice. Count them from the user\'s replies (node check-voice.mjs habits <file>), or set them from how they describe their replies (SKILL.md, step 3).');
    return;
  }
  const h = habitsIn(raw);
  if (!h) return err('voice.habits: should be { "reply": { "median": …, "under40": …, … } }.');
  for (const [k, v] of Object.entries(h)) {
    if (k !== 'n' && !HABIT_KEYS.includes(k)) { warn(`voice.habits.reply.${k}: not a number Tonally reads - it is dropped.`); continue; }
    if (typeof v !== 'number' || !Number.isFinite(v)) { err(`voice.habits.reply.${k}: should be a number.`); continue; }
    const [lo, hi] = k === 'median' ? [1, 280] : k === 'n' ? [0, 100000] : [0, 100];
    if (v < lo || v > hi) err(`voice.habits.reply.${k}: ${v} - should be ${lo} to ${hi}${k === 'median' || k === 'n' ? '' : ' (a share in %)'}.`);
  }
  if (h.median === undefined || h.under40 === undefined) return err('voice.habits.reply: needs at least "median" (characters) and "under40" (%).');
  const missing = HABIT_WANTED.filter((k) => h[k] === undefined);
  if (missing.length) warn(`voice.habits.reply: no ${missing.join(', ')} - Tonally only keeps the habits it has numbers for.`);
  // The examples should read as a sample of the numbers: the AI copies examples more than rules.
  const list = ex.map((x) => x.trim()).filter(Boolean);
  if (list.length < 5) return;
  const c = countHabits(list);
  for (const k of ['under40', 'multi', 'stop', 'ask', 'lowerStart']) {
    if (h[k] !== undefined && Math.abs(c[k] - h[k]) > 25) warn(`voice.examples: ${c[k]}% ${LABEL_OF[k]}, the habits say ${h[k]}% - make the examples a sample of the numbers (or fix the numbers).`);
  }
  if (c.median > h.median * 2 + 20 || c.median < h.median / 2 - 10) warn(`voice.examples: median ${c.median} characters, the habits say ${h.median}.`);
  for (const [k, what] of [['exclaim', 'an exclamation mark'], ['emoji', 'an emoji'], ['hashtag', 'a hashtag']]) {
    if (h[k] !== undefined && h[k] <= 3 && c[k] > 0) warn(`voice.examples: ${c[k]}% have ${what}, the habits say almost never (${h[k]}%).`);
  }
}

// The habits of a list of replies (the user's own), as they go into the voice: { reply: { n, ... } }.
// Replies copied from X start with the @handles they answer - not part of what was written.
export function habitsOf(list) {
  const replies = (list || []).map((r) => String(r).trim().replace(/^(?:@\w+\s+)+/, '')).filter(Boolean);
  const h = countHabits(replies);
  return h ? { reply: h } : null;
}

// ---- the prompt Tonally sends ------------------------------------------------------------------
// For a reply to `post` ({ text, name, handle }) in this voice: Tonally's own prompt (tonally/
// prompts.mjs), with a shape for each suggestion drawn from the voice's habits (tonally/shapes.mjs).
// Tonally writes one suggestion more than it shows and leaves out the one that reads worst.
// Nothing about the person using it, no learned lessons, no replies posted before: a new voice.
export function replyPrompt(data, post, { count = 3, rand = Math.random } = {}) {
  const voice = data?.voice && typeof data.voice === 'object' ? data.voice : {};
  const h = habitsIn(voice.habits ?? data?.habits);
  const ask = count + 1;
  const system = buildGenerationSystemPrompt({ profile: voice, lessons: [], analytics: null, settings: { suggestionCount: ask }, mode: 'reply' });
  const user = buildGenerationUserPrompt({
    mode: 'reply',
    context: { target: { name: post?.name || 'Sam', handle: post?.handle || 'sam', text: String(post?.text || '') } },
    natural: { shapes: replyShapes(h, ask, rand), form: formRules(h), edits: [], worn: [], phrases: [] },
    count: ask,
  });
  return { system, user, count: ask };
}

// One prompt as a file a fresh AI answers without anything else to go on.
export function promptText({ system, user }) {
  return 'Take the instructions between the lines as your system prompt, then answer the request after them - only with the JSON it asks for.\n\n' +
    `===== SYSTEM PROMPT =====\n${system}\n\n===== REQUEST =====\n${user}\n`;
}

// ---- a listing (voice to sell) ------------------------------------------------------------------

function checkListing(listing, voice) {
  if (!listing || typeof listing !== 'object') return err('listing: missing - a voice to sell needs its listing.');
  const name = String(listing.name || '');
  if (!name.trim()) err('listing.name: missing.');
  else if (name.length > 40) err(`listing.name: ${name.length} characters - the form takes 40.`);
  const d = String(listing.description || '');
  if (!d.trim()) err('listing.description: missing.');
  else if (d.length > 300) err(`listing.description: ${d.length} characters - the form takes 300.`);
  const tags = Array.isArray(listing.tags) ? listing.tags : [];
  if (!tags.length) warn('listing.tags: none - buyers browse by them.');
  if (tags.length > 6) err(`listing.tags: ${tags.length} - the form takes 6.`);
  tags.forEach((t, i) => { if (String(t).length > 24) err(`listing.tags[${i + 1}]: longer than 24 characters.`); });
  const samples = Array.isArray(listing.samples) ? listing.samples : [];
  if (!samples.length) err('listing.samples: none - at least one sample reply is needed.');
  if (samples.length > 3) err(`listing.samples: ${samples.length} - the form takes 3.`);
  const examples = new Set((voice?.examples || []).map((e) => String(e).trim().toLowerCase()));
  samples.forEach((s, i) => {
    const where = `listing.samples[${i + 1}]`;
    if (!String(s?.reply || '').trim()) return err(`${where}.reply: missing.`);
    if (String(s.post || '').length > 280) err(`${where}.post: longer than 280 characters.`);
    textChecks(`${where}.reply`, String(s.reply), { example: true, selling: true });
    if (examples.has(String(s.reply).trim().toLowerCase())) err(`${where}.reply: the same as one of the voice's examples - write new ones.`);
  });
  const all = [name, d, ...tags, ...samples.flatMap((s) => [s?.post, s?.reply]), JSON.stringify(voice || {})].join('\n');
  if (IMITATES.test(all)) err(`"${all.match(IMITATES)[0]}…" - a voice for sale may not imitate a real person or brand.`);
  if (EXPERT.test(all)) err(`"${all.match(EXPERT)[0]}" - no persona that gives medical, legal or financial advice.`);
  if (CAMPAIGN.test(all)) err(`"${all.match(CAMPAIGN)[0]}" - no political campaigning.`);
  if (MENTION.test(all) || LINK.test(all)) warn('an @handle or link somewhere in the voice or listing - real brands and people are not allowed.');
}

// ---- whole files -----------------------------------------------------------------------------

// { errors, warnings, selling } for a voice file, or a voice-to-sell file.
export function check(data) {
  errors = [];
  warnings = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    err('not a voice file - expected { "format": "tonally-voice", "version": 1, "name": ..., "voice": { ... } }.');
    return { errors, warnings, selling: false };
  }
  if (data.format && !['tonally-voice', 'tonally-voice-submission'].includes(data.format)) err(`format: "${data.format}" - expected "tonally-voice", or "tonally-voice-submission" for a voice to sell.`);
  if (!data.format) warn('format: missing - add "format": "tonally-voice".');
  if (data.version !== undefined && data.version !== 1) warn(`version: ${data.version} - expected 1.`);
  const selling = data.format === 'tonally-voice-submission';
  // "Copy as voice file" marks a voice built from imported posts: never for sale (references/selling.md).
  if (selling && data.fromPosts === true) err('fromPosts: this voice was built from imported posts - it can be improved for your own use, but never sold. Write a voice to sell from scratch.');
  // Habits next to "voice" rather than in it: Tonally reads them there too.
  const voice = data.voice && typeof data.voice === 'object' && !Array.isArray(data.voice) && data.voice.habits === undefined && data.habits !== undefined
    ? { ...data.voice, habits: data.habits } : data.voice;
  checkVoice(data.name, voice, selling);
  if (selling) checkListing(data.listing, data.voice);
  return { errors, warnings, selling };
}

// A batch of test replies (step 4 of the skill), or a user's own replies: each checked like an
// example, then the batch for its shape and for openings and phrases it keeps repeating.
// { errors, warnings, shape }.
export function checkReplies(list, posts = [], habits = null) {
  errors = [];
  warnings = [];
  const h = habitsIn(habits);
  // A reply that hands the post back to its author (humanizer's "re-explaining what the
  // reader knows"): four or more words in a row from the post it answers.
  const words = (x) => String(x || '').toLowerCase().match(/[a-z0-9']+/g) || [];
  list.forEach((r, i) => {
    const p = words(posts[i]);
    if (p.length < 4) return;
    const grams = new Set();
    for (let k = 0; k + 3 < p.length; k++) grams.add(p.slice(k, k + 4).join(' '));
    const w = words(r);
    for (let k = 0; k + 3 < w.length; k++) {
      const g = w.slice(k, k + 4).join(' ');
      if (grams.has(g)) { warn(`reply ${i + 1}: repeats the post back ("${g}") - its author knows what they wrote; answer it.`); break; }
    }
  });
  // Replies copied from X start with the @handles they answer - not part of what was written.
  // With the voice's habits: put right as Tonally does before it shows them (tonally/shapes.mjs).
  const replies = list.map((r) => String(r).trim().replace(/^(?:@\w+\s+)+/, '')).filter(Boolean).map((r) => (h ? tidyReply(r, h) : r));
  replies.forEach((r, i) => textChecks(`reply ${i + 1}`, r, { example: true }));
  if (h) {
    // Held against the voice's own numbers rather than everyday replies.
    const c = countHabits(replies);
    if (c && replies.length >= 5) {
      if (h.median !== undefined && (c.median > h.median * 2 + 20 || c.median < h.median / 2 - 10)) warn(`replies: median ${c.median} characters, the voice's habits say ${h.median} - the rules or examples pull them that way.`);
      for (const k of ['under40', 'multi', 'ask']) {
        if (h[k] !== undefined && Math.abs(c[k] - h[k]) > 25) warn(`replies: ${c[k]}% ${LABEL_OF[k]}, the voice's habits say ${h[k]}%.`);
      }
    }
  } else shapeChecks('replies', replies);
  const firsts = {};
  for (const r of replies) { const w = (r.split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z']/g, ''); if (w) firsts[w] = (firsts[w] || 0) + 1; }
  for (const [w, n] of Object.entries(firsts)) if (n >= 3 && n / replies.length > 0.25) warn(`replies: ${n} of ${replies.length} start with "${w}" - vary the openings.`);
  const grams = {};
  for (const r of replies) {
    const words = r.toLowerCase().match(/[a-z']+/g) || [];
    const seen = new Set();
    for (let i = 0; i + 2 < words.length; i++) seen.add(words.slice(i, i + 3).join(' '));
    for (const g of seen) grams[g] = (grams[g] || 0) + 1;
  }
  Object.entries(grams).filter(([, n]) => n >= 3 && n >= replies.length / 8).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .forEach(([g, n]) => warn(`replies: "${g}" in ${n} of them - a phrase the voice keeps reaching for.`));
  const dupes = replies.length - new Set(replies.map((r) => r.toLowerCase())).size;
  if (dupes) warn(`replies: ${dupes} repeated word for word.`);
  return { errors, warnings, shape: shapeOf(replies) };
}

// The replies in a file's text: a JSON list (of replies, or of { post, reply }), text in the
// skill's "Post: … / Reply: …" form (a reply runs to the next "Post:" or blank line), or one
// reply per line.
export function repliesIn(text) {
  let data = null;
  try { data = JSON.parse(text); } catch { /* not JSON */ }
  if (Array.isArray(data)) return data.map((x) => (x && typeof x === 'object' ? x.reply : x)).filter((x) => typeof x === 'string' && x.trim());
  const lines = String(text).split(/\r?\n/);
  if (!lines.some((l) => /^\s*reply\s*:/i.test(l))) return lines.map((l) => l.trim()).filter(Boolean);
  const out = [];
  let cur = null;
  for (const l of lines) {
    if (/^\s*reply\s*:/i.test(l)) { if (cur !== null) out.push(cur); cur = l.replace(/^\s*reply\s*:\s*/i, ''); }
    else if (/^\s*post\s*:/i.test(l) || !l.trim()) { if (cur !== null) out.push(cur); cur = null; }
    else if (cur !== null) cur += `\n${l}`;
  }
  if (cur !== null) out.push(cur);
  return out.map((r) => r.trim()).filter(Boolean);
}

// The post each reply answers, in the same order as repliesIn - '' where the file has none
// (one reply per line). Lets checkReplies see a reply that repeats its post back.
export function postsIn(text) {
  let data = null;
  try { data = JSON.parse(text); } catch { /* not JSON */ }
  if (Array.isArray(data)) return data.filter((x) => (x && typeof x === 'object' ? typeof x.reply === 'string' && x.reply.trim() : typeof x === 'string' && x.trim())).map((x) => (x && typeof x === 'object' ? String(x.post || '') : ''));
  const lines = String(text).split(/\r?\n/);
  if (!lines.some((l) => /^\s*reply\s*:/i.test(l))) return lines.filter((l) => l.trim()).map(() => '');
  const out = [];
  let post = '';
  let inPost = false;
  for (const l of lines) {
    if (/^\s*post\s*:/i.test(l)) { post = l.replace(/^\s*post\s*:\s*/i, ''); inPost = true; }
    else if (/^\s*reply\s*:/i.test(l)) { out.push(post); inPost = false; }
    else if (inPost && l.trim()) post += `\n${l}`;
    else if (!l.trim()) inPost = false;
  }
  return out;
}

const fromPosts = (p) => ['import', 'corpus'].includes(p?.source) || p?.fromPosts === true;

// The voices in a Tonally export (License & Advanced -> Data -> Export settings +
// profile): [{ name, kind }], or null when it is not one.
export function voicesIn(data) {
  if (!Array.isArray(data?.voiceProfiles)) return null;
  return data.voiceProfiles.filter((p) => p && typeof p === 'object').map((p) => ({
    name: String(p.name || ''),
    kind: fromPosts(p) ? 'posts' : p.builtin ? 'built-in' : 'own',
  }));
}

// One voice of an export as a voice file - { file, fromPosts } - or null.
export function voiceFile(data, name) {
  const p = (data?.voiceProfiles || []).find((v) => String(v?.name).toLowerCase() === String(name || '').toLowerCase());
  if (!p) return null;
  const voice = {};
  for (const f of [...TEXT_FIELDS, ...LIST_FIELDS]) if (p[f] !== undefined && p[f] !== '') voice[f] = p[f];
  if (habitsIn(p.habits)) voice.habits = { reply: habitsIn(p.habits) };
  return { file: { format: 'tonally-voice', version: 1, name: String(p.name).slice(0, 24), voice }, fromPosts: fromPosts(p) };
}

// ---- the command line -------------------------------------------------------------------------

async function main(args) {
  const fs = await import('node:fs');
  const read = (path) => {
    if (!fs.existsSync(path)) return [null, `No file at ${path}.`];
    const data = parse(fs.readFileSync(path, 'utf8'));
    return data ? [data, ''] : [null, `${path} is not valid JSON.`];
  };
  if (!args.length || args[0] === '-h' || args[0] === '--help') {
    console.log('Usage: node check-voice.mjs <voice file | tonally export>\n       node check-voice.mjs extract <export> "<name>" [out.json]\n       node check-voice.mjs link <voice file>\n       node check-voice.mjs replies <file of replies> [voice file]\n       node check-voice.mjs habits <file of the user\'s replies>\n       node check-voice.mjs prompt <voice file> <file of posts> [folder]');
    return args.length ? 0 : 1;
  }
  if (args[0] === 'habits') {
    if (!fs.existsSync(args[1] || '')) return console.error(`✗ No file at ${args[1] || '(none given)'}.`), 1;
    const h = habitsOf(repliesIn(fs.readFileSync(args[1], 'utf8')));
    if (!h) return console.error(`✗ No replies in ${args[1]} - one per line.`), 1;
    console.log(`Counted over ${h.reply.n} replies. Put this inside "voice":\n\n"habits": ${JSON.stringify(h)}`);
    if (h.reply.n < 10) console.log(`\n! Only ${h.reply.n} replies - the shares jump by ${Math.round(100 / h.reply.n)}% with each one. Check them against what the user told you, or ask for more replies.`);
    return 0;
  }
  if (args[0] === 'prompt') {
    const [data, problem] = read(args[1] || '');
    if (!data) return console.error(`✗ ${problem}`), 1;
    if (!fs.existsSync(args[2] || '')) return console.error(`✗ No file of posts at ${args[2] || '(none given)'} - write the test posts there, one "Post: …" each.`), 1;
    const text = fs.readFileSync(args[2], 'utf8');
    const posts = /^\s*post\s*:/im.test(text)
      ? text.split(/^\s*post\s*:\s*/im).map((p) => p.replace(/^\s*reply\s*:[\s\S]*$/im, '').trim()).filter(Boolean)
      : text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!posts.length) return console.error(`✗ No posts in ${args[2]}.`), 1;
    const dir = args[3] || 'tonally-test';
    fs.mkdirSync(dir, { recursive: true });
    posts.forEach((post, i) => fs.writeFileSync(`${dir}/prompt-${String(i + 1).padStart(2, '0')}.txt`, promptText(replyPrompt(data, { text: post }))));
    const { count } = replyPrompt(data, { text: posts[0] });
    console.log(`✓ ${posts.length} prompt${posts.length === 1 ? '' : 's'} in ${dir}/ - what Tonally sends the AI for each post, asking for ${count} replies (it shows ${count - 1}).`);
    if (!habitsIn(data.voice?.habits ?? data.habits)) console.log('! The voice has no habits: every reply gets the same shape. Add them first (node check-voice.mjs habits, or SKILL.md step 3).');
    return 0;
  }
  if (args[0] === 'replies') {
    if (!fs.existsSync(args[1] || '')) return console.error(`✗ No file at ${args[1] || '(none given)'}.`), 1;
    let habits = null;
    if (args[2]) {
      const [data, problem] = read(args[2]);
      if (!data) return console.error(`✗ ${problem}`), 1;
      habits = habitsIn(data.voice?.habits ?? data.habits);
    }
    const text = fs.readFileSync(args[1], 'utf8');
    const list = repliesIn(text);
    if (!list.length) return console.error(`✗ No replies in ${args[1]} - one per line, or "Reply: …" lines.`), 1;
    const res = checkReplies(list, postsIn(text), habits);
    const s = res.shape;
    const ref = habits ? { ...REAL, ...habits } : REAL;
    console.log(`${s.n} replies, ${habits ? "the voice's habits" : 'real replies'} in brackets: median ${s.median} characters (${ref.median}) · under 40 characters ${s.under40}% (${ref.under40}%) · two or more sentences ${s.multi}% (${ref.multi ?? '-'}%) · full stop at the end ${s.stop}% (${ref.stop ?? '-'}%) · a question ${s.ask}% (${ref.ask ?? '-'}%)`);
    for (const m of res.errors) console.log(`✗ ${m}`);
    for (const m of res.warnings) console.log(`! ${m}`);
    if (s.n < 5) console.log('! Under 5 replies - too few to judge their shape; 8 to 10 work best.');
    if (!res.errors.length) console.log(`✓ ${s.n} replies checked${res.warnings.length ? ` - ${res.warnings.length} thing${res.warnings.length === 1 ? '' : 's'} worth a look` : ''}.`);
    return res.errors.length ? 1 : 0;
  }
  if (args[0] === 'link') {
    const [data, problem] = read(args[1] || '');
    if (!data) return console.error(`✗ ${problem}`), 1;
    const url = await voiceLink(data);
    if (!url) return console.error('✗ The voice does not pass the check yet - run: node check-voice.mjs <file>'), 1;
    console.log(url);
    return 0;
  }
  if (args[0] === 'extract') {
    const [data, problem] = read(args[1]);
    if (!data) return console.error(`✗ ${problem}`), 1;
    if (!voicesIn(data)) return console.error(`✗ ${args[1]} is not a Tonally export (no voiceProfiles).`), 1;
    const got = voiceFile(data, args[2]);
    if (!got) return console.error(`✗ No voice "${args[2]}" in ${args[1]}. Run without "extract" to list them.`), 1;
    const target = args[3] || `${got.file.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'voice'}.tonally-voice.json`;
    fs.writeFileSync(target, `${JSON.stringify(got.file, null, 2)}\n`);
    console.log(`✓ Wrote "${got.file.name}" to ${target}.`);
    if (got.fromPosts) console.log('! This voice was built from imported posts: it can be improved for your own use, but never sold.');
    return 0;
  }
  const [data, problem] = read(args[0]);
  if (!data) return console.error(`✗ ${problem}`), 1;
  const voices = voicesIn(data);
  if (voices) {
    const KIND = { posts: 'built from imported posts - cannot be sold', 'built-in': 'built-in', own: 'your own' };
    console.log(`A Tonally export with ${voices.length} voice${voices.length === 1 ? '' : 's'}:`);
    for (const v of voices) console.log(`  - "${v.name}" (${KIND[v.kind]})`);
    if (Array.isArray(data.corpus)) console.log('\n! It also holds imported posts (corpus). Do not use them as examples or samples.');
    console.log('\nTo work on one: node check-voice.mjs extract <export> "<name>" [out.json]');
    return 0;
  }
  const res = check(data);
  for (const m of res.errors) console.log(`✗ ${m}`);
  for (const m of res.warnings) console.log(`! ${m}`);
  if (!res.errors.length) console.log(`✓ ${res.selling ? 'Voice and listing' : 'Voice'} ready${res.warnings.length ? ` - ${res.warnings.length} thing${res.warnings.length === 1 ? '' : 's'} worth a look` : ''}.`);
  return res.errors.length ? 1 : 0;
}

// Run as a command, not when imported (the checks' tests import it in a browser).
if (typeof process !== 'undefined' && /check-voice\.mjs$/.test(process.argv?.[1] || '')) {
  process.exitCode = await main(process.argv.slice(2));
}
