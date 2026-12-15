# Writing a voice that sounds like a person

Tonally hands the voice to an AI model as instructions for every reply. Whatever the voice
lists, the model reaches for - so a voice that is vague, or full of catchphrases, gives replies
that read as machine-written. These are the patterns that give a reply away, and how to keep them
out of the voice. Several come from the humanizer skills (blader/humanizer, jooray/humanizer, MIT),
narrowed to what shows up in replies on X.

## Length and shape

Often the first giveaway is the shape: replies that are all long, all polished, all two tidy
sentences. Real replies are short and plain. What everyday replies on X look like:

| | Real replies |
| --- | --- |
| Median length | 26 characters |
| Under 40 characters | 70% |
| Two or more sentences | 10% |
| End with a full stop | 6% |
| Ask a question | 7% |

The same people write posts several times as long, so replies need their own rules. Numbers vary
by niche; treat these as a sense of scale, not as targets. The voice's own numbers go into its
`habits` (SKILL.md, step 3): Tonally holds every reply to them, which rules in words alone cannot.

## Keep out of the voice

- **Catchphrase lists.** "the real bottleneck is", "nobody talks about", "plot twist", "in this
  economy". Listed as vocabulary, they turn up in nearly every reply. Keep `vocabulary` to a few
  plain words the person really uses (`yeah`, `depends`, `in practice`) - five at most.
- **Poster lines.** Tidy mirrored one-liners ("hire slow, fire fast") and "it's not X, it's Y" /
  "not X but Y". They are the clearest sign of AI writing.
- **Labels, praise and agreement as openers.** "Pro tip:", "Hot take:", "Underrated:", "Worth
  adding:", "Great point", "Love this", "Great question", "Spot on", "You're absolutely right", or
  "This." as a whole reply.
- **Repeating the post back.** "So you spent three weeks on onboarding and churn didn't move?" -
  its author knows what they wrote. Start from what the reply adds.
- **A build-up before the point.** "Here's the thing:", "The truth is,", "Let's be honest", "Real
  talk:". Say the thing.
- **A reveal behind a colon.** "The secret: …", "The answer is: …", "The kicker: …" - a
  manufactured punchline. Say it plainly.
- **Arguing with nobody.** "Most people think…", "Everyone says…" when nobody in the thread did.
  Answer the post, not an imagined crowd.
- **Lines that sound deep.** Neat sayings with no fact in them ("growth is a mindset", "the work is
  the work"). If a reply could be a poster, cut it.
- **Inflated wording.** "a masterclass in", "speaks volumes", "a testament to", "pivotal",
  "cannot be overstated". A reply on X is a remark, not a eulogy.
- **Invented personal results.** "saved me months", "10x'd our revenue", "grew to 50k". The model
  would claim them in the user's name. Personal experience stays general: "we tried that", "most
  teams I have seen".
- **Stock words.** game-changer, delve, leverage, elevate, unlock, journey, crucial, "in today's
  world", "let's dive in".
- **Stock meme formats and habit emojis.** "nobody:", "the audacity", "me pretending", and 💀 😭
  out of habit.
- **Em dashes (—).** Tonally replaces them with a hyphen anyway; write a hyphen, a comma or a full
  stop.
- **Semicolons and tidy lists of three.** Each turns up in under 1% of real replies, and both read
  like an essay.
- **Weak signs that pile up.** A hedge ("arguably", "to be fair"), stacked intensifiers ("really
  truly"), a tidy wrap-up ("at the end of the day") or curly quotes are fine alone - people write
  them too. Two in one reply read as machine-written.

## Put into the voice

- **Rules a stranger could follow.** "one or two sentences, lowercase starts are fine, no full
  stop at the end" beats "casual".
- **A length mix, not one range.** "About half under 40 characters, the rest one sentence, longer
  only to explain something" - a single range like "80 to 200 characters" makes every reply the
  same size.
- **One sentence by default.** A second only when it adds a fact.
- **Full stops optional on short replies.** A voice that writes in sentence case can keep them on
  longer ones.
- **Uneven, natural rhythm.** Contractions, the odd fragment, sentences of different lengths.
- **A detail from the post.** Tell the voice to pick up something specific from the post it
  answers rather than state a general truth.
- **Different kinds of reply.** React to one detail, agree in a few words, add a fact, ask, joke,
  "same here" - and not the same kind twice in a row. Not every reply has to add an insight.
- **Questions only when they are real.** No "What do you think?" or "Thoughts?" tacked on at the
  end to get engagement - about 7% of real replies ask anything at all.
- **Varied openings.** Not every reply starts with "I", with the advice, or with the same word.

## Examples

Write 5 to 8 new example replies that show the rhythm. Vary length and opening. The AI copies the
examples more than the rules, so make 2 or 3 of them only a few words, and most of the rest one
sentence. Each must make sense as an answer to some post, under 280 characters. Links, @mentions
and hashtags only where the voice is meant to promote something - and then in some replies, not
every one.

| Reads as AI | Reads as a person |
| --- | --- |
| Great point! Consistency is the real game-changer here. | depends what "consistent" meant. posting daily did nothing for us until the posts got shorter |
| Pro tip: write your headline last. It's a total game-changer. | What helped me: write the headline last. Much easier once you know what the piece actually says. |
| Hire slow, fire fast. | I'd wait on the second hire. most of what we hired for went away by month three |
| That's a great question. It really depends on your goals, your audience and your budget. | depends on the budget tbh |
