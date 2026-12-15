---
name: tonally-voice
description: Create, improve or prepare for sale a writing voice for Tonally, the Chrome add-on that suggests replies on X in a voice the user picks. Use when the user wants a Tonally voice or voice file, wants to turn how they (or a persona) write into a voice for replies on X, wants to improve a voice they exported from Tonally, or wants to make a voice to sell in Tonally's voice marketplace. Interviews the user, studies writing samples they point to, tests the voice on sample posts, checks it with a script, and saves a file they paste into Tonally.
---

# Make a Tonally voice

Tonally writes reply suggestions on X in a *voice*: a description of how someone writes, which
an AI model follows for every reply. You help the user make one, save it as a file and hand it
to Tonally with a one-click link - or they paste the file in under **Settings → Voice Profile →
+ New voice → Generate Voice**. Everything in the file is what Tonally reads; it takes nothing else.

## 0. Which kind of voice

Ask first, in one question, unless the user already said:

- **For themselves** - a voice that writes like them, or like a persona, for their own replies.
- **To sell** - a voice for Tonally's voice marketplace, where creators keep 80% of every sale.
  Read `references/selling.md` before going on: it has the creator rules and the listing.
- **Improve an existing voice** - they have a voice in Tonally already. Ask them to copy it:
  **Settings → Voice Profile →** the pencil on that voice **→ Rework it with an AI → Copy as voice
  file**, and paste it here. Save it as a file, keep its name - the link then updates that voice
  in Tonally, its lessons and reply memory kept - and continue at step 3 with it as the starting
  point, keeping what already works. If it says `"fromPosts": true`, it was built from posts
  imported from X: keep that line; it can be improved for their own use, but never sold.

## 1. Interview

Ask these one or two at a time and wait for the answers. Skip what the user already told you.

1. Who is the voice - what does this person or persona do, and who are they talking to?
2. Which topics do they post and reply about?
3. How do they sound? (for example dry, warm, punchy, nerdy, playful, blunt)
4. How long are their replies - mostly a few words, or fuller answers - and does that change by
   situation (a big account's post, a friend's, a question)? How do they use capital letters,
   punctuation, emojis and hashtags?
5. Words or phrases they use a lot - and ones they would never use.
6. How do they reply to others: agree and add, challenge, joke, ask a question?
7. Optional: things they wrote - pasted into the chat, or files and folders they point you to
   (notes, blog posts, newsletters). Read only the files they point you to. Three or more pieces
   work best. If they include replies, save them to a file, one per line, and run
   `node scripts/check-voice.mjs habits <that file>`: it counts how their replies run - length,
   full stops, capitals, questions - and prints the `habits` block for the file (step 3). Ten or
   more replies make good numbers. Keep reply habits apart from post habits - posts usually run
   several times longer; only replies go into `habits`.

   **Reading the samples.** Take the manner, never the content: how long, how they open and
   close, punctuation, capitals, vocabulary, rhythm - but no facts, names, numbers or stories from
   the samples go into the voice or its examples. Note:
   - **What they do**, with counts where you can ("lowercase starts in 4 of 5").
   - **What they never do** ("no dashes in 0 of 5", "never a question"). With only a few samples
     these are provisional - write them as "rarely" rather than "never" unless the user confirms.
   - **Where samples disagree** (short and lowercase in one, long and formal in another): ask
     which is the voice, or keep both with when each applies - don't average them.
   - **What came from the interview and what came from the samples.** If they clash ("I'm
     blunt" but the samples are gentle), ask - the samples are usually right about style.

For a voice **to sell**, also ask: who would buy it, and in which situations would they use it?

## 2. Rules

- Describe how the voice writes, not private facts about a person: nothing about health,
  political or religious beliefs, ethnic origin, sexual orientation, union membership or crimes.
- Write 5 to 8 NEW example replies. Never copy or lightly reword the samples, posts on X or
  anything else.
- Promoting is the user's call: a voice may mention their product, newsletter or account, with
  links, @mentions or hashtags, if they want it to. Say in the rules when it should - "only when
  someone asks for a tool" reads far better than every reply. Of eight founders whose replies we
  looked at, the typical one mentioned their own company in about one reply in four.
- If asked for the voice of a real, named person other than the user, say no - Tonally does not
  allow that. A made-up persona, or a style described in general terms, is fine.
- For a voice to sell, the creator rules in `references/selling.md` apply on top - above all: no
  real brands or people, original lines only, and never a voice built from imported posts.

## 3. Write it so it sounds like a person

Read `references/natural-writing.md` and follow it. In short: rules concrete enough that a
stranger could imitate the voice from them alone; a short, plain vocabulary (no catchphrases);
no poster lines like "hire slow, fire fast" or "it's not X, it's Y"; no "Pro tip:" labels,
"Great point!" or "You're absolutely right" openers; no build-up before the point ("Here's the
thing:"), no reveal behind a colon ("The secret: …"); no repeating the post back to its author;
no invented personal results like "saved me months"; examples that vary in length and opening
and pick up a detail from the post they answer. And the shape of real
replies: a length mix rather than one range, 2 or 3 examples of only a few words, one sentence
by default, and different kinds of reply rather than the same move every time.

Then read `references/what-x-rewards.md`: what X's own code does with a reply. It comes down to
replies that only make sense under the post they answer, wording that never repeats from reply to
reply, no dunking, and no links or @mentions by default.

### The numbers: `habits`

Words alone do not hold a model to a length or a habit - it drifts back to one tidy sentence of
about 90 characters with a full stop. So the voice also carries numbers about how its replies
run. From them Tonally gives each suggestion its own shape (one a few words, one a sentence,
sometimes a question), adds rules every reply keeps ("start with a lowercase letter", "no full
stop at the end"), puts right what the model gets wrong anyway, and leaves out the suggestion
that runs far longer than the voice ever does. A voice without them gets none of this until 15
replies were posted in it.

- **From their replies** (best): `node scripts/check-voice.mjs habits <file>` (step 1) prints the
  block. Use it as it is.
- **From the interview**, when there are no replies: set the numbers from what the user said,
  with everyday replies on X as the scale (median 26 characters, 70% under 40):

  | They say | median | under40 | multi |
  | --- | --- | --- | --- |
  | mostly a few words | 25-35 | 60-75 | 5 |
  | a sentence or so | 45-70 | 30-45 | 10-20 |
  | fuller answers | 90-140 | 10-20 | 30-50 |

  - `lowerStart` (% starting lowercase): 90 for "lowercase", 5 for sentence case, 40 for both.
    `allLower`: 70 when they never use capitals, else 0-10.
  - `stop` (% ending on a full stop): 5 for "rarely", 30 for "on longer replies", 80 for "always".
  - `ask` (% with a question): 5 for "rarely asks", 20-30 for "often asks".
  - `exclaim`, `emoji`, `hashtag` (% with one): 0 for never, 10-20 for sometimes.

All shares are 0 to 100; `median` is in characters. Leave out `n` unless you counted replies.
**The examples are a sample of these numbers**: with `under40` at 60 and 8 examples, about 5 are
under 40 characters; with `stop` at 5, none ends on a full stop. The checker holds them against
each other (step 6).

## 4. Test it before saving - blind

You know what the voice is meant to sound like, so replies you write in it will sound right. The
model in Tonally - often a small, fast one - only has the file. Test what *it* makes of the file:

1. Save the voice (step 5) and write 8 to 10 made-up posts in the user's niche to a file, each
   starting with `Post: ` - posts you invent, not real ones from X. Mix the situations: a
   question, a take to agree with, one to push back on, a frustrated post, something light, and a
   couple where a few words is the right reply.
2. `node scripts/check-voice.mjs prompt <voice file> <posts file>` writes, for each post, exactly
   what Tonally sends the AI (`tonally-test/prompt-01.txt`, …) - the voice, Tonally's rules and a
   shape for each reply drawn from the habits.
3. Give each prompt file to a **fresh subagent** with nothing else - not the interview, not this
   skill, not what you intend (in Claude Code: the Agent tool, with the file's text as the whole
   task; use a small, fast model if you can choose). Several prompts may go to one fresh subagent,
   told to answer each on its own. Without subagents, ask the user to paste one or two prompt files
   into a new chat with the model they use in Tonally and send you the answers - or, if neither
   works, write the replies yourself from the prompt files alone and tell the user the test was
   not blind.
4. Put every reply that comes back into a file as `Post: …` followed by its `Reply: …` lines, and
   run `node scripts/check-voice.mjs replies <that file> <voice file>`. It puts the replies right the
   way Tonally does, holds them against the voice's habits, and flags a batch that is all long, all
   one shape or keeps opening the same way - patterns no single reply shows - and a reply that
   repeats its post back. Delete `tonally-test/` when done.

Fix the **rules, examples or habits** behind anything it flags - never just the replies - and test
again.

Then read each reply once more as the post's author would: does it start from something new,
or from what they just wrote? Does it argue with something nobody said? Would it still make
sense under a different post? Fix the rules behind any yes.

Ask the user to point at anything that does not sound like them (or, for a voice to sell, like
the voice they want). Fix the **rules** that caused it, not just that one reply, and test again.
At most two rounds - then save; Tonally keeps learning from the suggestions they edit.

## 5. The file

For a voice **for themselves** (or one improved for their own use):

```json
{
  "format": "tonally-voice",
  "version": 1,
  "name": "the voice's name, up to 24 characters",
  "voice": {
    "summary": "2-4 sentences: how this voice writes",
    "industry": "the niche and topics",
    "toneTraits": ["short tone words"],
    "styleRules": ["concrete habits: a length mix, punctuation, capitalisation, slang"],
    "vocabulary": ["a few plain words it uses"],
    "emojiPolicy": "how emojis, hashtags and links are used",
    "replyGuidelines": "how it replies to others: angle, humour, how pointed",
    "postGuidelines": "how it writes its own posts",
    "quoteGuidelines": "how it writes quote posts",
    "doList": ["things to do"],
    "dontList": ["things never to do"],
    "examples": ["5 to 8 new example replies, each under 280 characters - 2 or 3 of only a few words"],
    "habits": { "reply": { "median": 32, "under40": 60, "multi": 10, "stop": 5, "ask": 10, "lowerStart": 90, "allLower": 70, "exclaim": 0, "emoji": 0, "hashtag": 0 } }
  }
}
```

`habits` holds the numbers from step 3 - those above are only an example of the form. Counted from
the user's replies, keep the `n` the checker printed.

For a voice **to sell**, the same with `"format": "tonally-voice-submission"` and the listing
added next to `voice`:

```json
  "listing": {
    "name": "name in the marketplace, up to 40 characters",
    "description": "one or two sentences, up to 300: who it sounds like and when it fits",
    "tags": ["up to 6 lowercase tags"],
    "samples": [{ "post": "a post (optional)", "reply": "the voice's reply - new, not one of its examples" }]
  }
```

Save it as `<name-in-lowercase-with-hyphens>.tonally-voice.json` in the current folder. Ask
before overwriting a file that exists.

## 6. Check it

Run the checker that comes with this skill (Node, which `npx skills` already needs):

```
node scripts/check-voice.mjs <the file>
```

It checks the file against the limits Tonally applies, and flags what reads as machine-written
or breaks the creator rules - including examples that are all long, all two sentences or all
ending in a full stop, and examples that do not match the voice's habits. Fix every `✗`. Look at each `!` and fix it unless there is a good
reason (for example, the user really does say that phrase). Run it again until it ends with `✓`.
If Node is not available, go through the same points by hand: `references/natural-writing.md`,
and the limits in the template above.

## 7. Hand it over

The quickest way is a one-click link. Once the check passes, run:

```
node scripts/check-voice.mjs link <the file>
```

It prints a `https://tonal.ly/add-voice#…` link with the voice inside it (after the `#`, which
browsers never send to a server). Give the user the link, and offer to open it in their browser
(`open` on macOS, `start` on Windows, `xdg-open` on Linux). The page shows the voice; **Add to
Tonally** hands it to Tonally in Chrome, which shows it once more and adds it when they agree.
For a voice to sell, the listing comes along and fills in the Sell your voice form.

Without the link (no Node, or another browser), they paste the file instead:

1. Open Tonally's settings → **Voice Profile** → **+ New voice** → **Generate Voice** →
   **Chat with an AI**.
2. Paste the whole file, from `{` to `}`, in the last step, and click **Add voice**.
3. Pick the voice, or give it to one of their accounts under **Accounts**.

For a voice to sell, after adding it: try it on x.com, then **Marketplace → Sell your voice**
(set up payouts once). With the link, the form is already filled in from the listing; without
it, copy the listing's name, description, tags and sample replies into the form. Tonally reviews
the voice; approved, it is on sale at once.

Offer to copy the file to the clipboard (`pbcopy` on macOS, `clip` on Windows, `xclip` or
`wl-copy` on Linux) - only if they say yes. They can edit the voice in Tonally at any time.

## Good to know

- The voice stays in the user's browser, like every voice in Tonally.
- A few good replies a day do more than many fast ones: X reads how many replies an account sends
  and at what pace (`references/what-x-rewards.md`).
- Creator rules: https://tonal.ly/creators
