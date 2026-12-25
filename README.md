# 258 Text Summarizer - AI

An extractive text summarizer that runs fully offline in the browser.
It scores every sentence by word frequency and keeps the highest scoring
original sentences, shown in their original order.

## Honest label
This is a local, classical extractive demo. It is not a cloud LLM, it has
no network access, and it does not rewrite or understand meaning. It only
selects sentences that already exist in your text, so the summary wording
is always the author's own wording. A sentence can score highly because
it repeats key terms, even if a human editor would choose differently.

## Features
- Paste any article, or load one of 3 built-in sample articles
- Summary length control from 1 to 10 sentences
- Keyword extraction: top 10 content words by frequency
- Compression statistics: word and sentence counts, compression percent,
  and estimated reading time before and after
- Full sentence score table showing why each sentence was kept or dropped
- Copy summary button with a manual-copy fallback
- History of past summaries saved in localStorage, click to restore
- Input validation: at least 3 sentences and 40 words
- All user text is escaped before rendering, so pasted HTML stays inert

## How to run
Open index.html in any browser. No server, no network, no build step.
Works from file:// offline.

## Algorithm
1. Split the text into sentences on full stops, question marks and
   exclamation marks.
2. Tokenize words, drop stopwords (the, and, of, ...) and short words.
3. Count term frequency (TF) for every remaining content word and
   normalize each count by the most frequent word's count.
4. Score each sentence as the sum of its words' normalized frequencies
   divided by the square root of its content-word count. The square root
   stops very long sentences from winning just by being long.
5. Keep the top N sentences by score, then restore their original order.
6. Compression percent = (1 - summary words / original words) x 100.

## Honest limits
- Extractive only: it cannot merge ideas, fix grammar, or shorten a
  sentence. Long top-scoring sentences stay long.
- Frequency is a proxy for importance, not understanding. Repetition,
  lists and boilerplate can mislead the score.
- Sentence splitting is punctuation based, so abbreviations such as
  "Dr." or decimals can split a sentence in the wrong place.
- Best on plain English articles. Other languages will tokenize, but the
  stopword list is English, so scores will be weaker.
- History is stored only in this browser and is capped at 20 entries.

Built by MITHAIGHAR TOUFIQ
