"use strict";

/* 258 Text Summarizer - extractive, classical TF sentence scoring.
   Local only: no network, no cloud LLM, no rewriting. */

var STOPWORDS = {};
("a an the and or but if then else when while of at by for with about against between into through during before after above below to from up down in out on off over under again further once here there all any both each few more most other some such no nor not only own same so than too very can will just should now i me my we our you your he him his she her it its they them their this that these those am is are was were be been being have has had having do does did doing would could shall may might must as also one two first said says say new many much well back even still way take get make go know see use used using way ways thing things year years people time day days").split(" ").forEach(function (w) { STOPWORDS[w] = true; });

var SAMPLES = [
  "Solar power is changing how small towns get their electricity. Rooftop solar panels now supply homes, schools and shops in many small towns, and solar power has cut monthly electricity bills for families who once depended only on the grid. Town councils say solar power also keeps lights on during grid failures, because solar batteries store energy for the night. Local workers are being trained to install and repair solar panels, so solar power is creating jobs inside the towns themselves. Critics note that solar panels still cost money upfront, and cloudy weeks reduce solar generation. Even so, banks now offer small loans for solar systems, and most families recover the cost through lower electricity bills within a few years. Engineers expect solar power to supply half of small town electricity within a decade.",
  "Sleep is not wasted time, because the brain uses sleep to repair the body and organise memory. During deep sleep, the brain strengthens memories formed during the day, which is why students remember lessons better after proper sleep. Poor sleep harms concentration, mood and reaction speed, and long term poor sleep is linked with heart disease and diabetes. Doctors recommend seven to nine hours of sleep for most adults, with a regular sleep schedule even on weekends. Bright screens before bed delay sleep, because screen light confuses the body clock that controls sleep. A cool, dark and quiet bedroom improves sleep quality more than expensive gadgets. In short, protecting sleep protects memory, health and daily performance.",
  "The town library reopened on Monday after six months of repairs, and hundreds of residents visited the library on the first day. The renovated library now has a reading hall for students, a computer room and a separate section for children. Library staff said membership is free for residents, and students can borrow up to four books at a time from the library. The library will stay open until nine in the evening so that working people can also use the library after their jobs. A local trust donated new books, and the library plans weekly reading sessions for school children. Residents said the reopened library gives students a quiet place to study that the town badly needed."
];

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function tokenizeWords(text) {
  var m = String(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g);
  return m || [];
}

function contentWords(text) {
  return tokenizeWords(text).filter(function (w) { return !STOPWORDS[w] && w.length > 2; });
}

function splitSentences(text) {
  var cleaned = String(text).replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  var parts = cleaned.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [];
  return parts.map(function (p) { return p.trim(); }).filter(function (p) { return tokenizeWords(p).length > 0; });
}

function wordFrequencies(text) {
  var freq = {};
  var words = contentWords(text);
  words.forEach(function (w) { freq[w] = (freq[w] || 0) + 1; });
  return freq;
}

function scoreSentences(text) {
  var sentences = splitSentences(text);
  var freq = wordFrequencies(text);
  var maxFreq = 0;
  Object.keys(freq).forEach(function (w) { if (freq[w] > maxFreq) maxFreq = freq[w]; });
  return sentences.map(function (sentence, index) {
    var words = contentWords(sentence);
    var sum = 0;
    words.forEach(function (w) { sum += maxFreq ? (freq[w] / maxFreq) : 0; });
    var score = words.length ? sum / Math.sqrt(words.length) : 0;
    return { index: index, sentence: sentence, score: score, contentWordCount: words.length };
  });
}

function extractKeywords(text, limit) {
  var freq = wordFrequencies(text);
  return Object.keys(freq).map(function (w) { return { word: w, count: freq[w] }; })
    .sort(function (a, b) { return b.count - a.count || (a.word < b.word ? -1 : 1); })
    .slice(0, limit || 10);
}

function summarize(text, requestedCount) {
  var sentences = splitSentences(text);
  var words = tokenizeWords(text);
  if (sentences.length < 3) throw new Error("Please enter at least 3 sentences.");
  if (words.length < 40) throw new Error("Please enter at least 40 words so sentence scoring has enough signal.");
  var count = Math.max(1, Math.min(Math.floor(requestedCount) || 1, sentences.length));
  var scored = scoreSentences(text);
  var ranked = scored.slice().sort(function (a, b) { return b.score - a.score || a.index - b.index; });
  var chosen = ranked.slice(0, count);
  var chosenIdx = {};
  chosen.forEach(function (c) { chosenIdx[c.index] = true; });
  var inOrder = scored.filter(function (s) { return chosenIdx[s.index]; });
  var summary = inOrder.map(function (s) { return s.sentence; }).join(" ");
  var summaryWords = tokenizeWords(summary).length;
  var compression = words.length ? (1 - summaryWords / words.length) * 100 : 0;
  return {
    summary: summary,
    selectedIndexes: inOrder.map(function (s) { return s.index; }),
    scored: scored,
    keywords: extractKeywords(text, 10),
    stats: {
      originalWords: words.length,
      originalSentences: sentences.length,
      originalChars: String(text).length,
      summaryWords: summaryWords,
      summarySentences: inOrder.length,
      compressionPercent: Math.round(compression * 10) / 10,
      readingMinutesOriginal: Math.round((words.length / 200) * 10) / 10,
      readingMinutesSummary: Math.round((summaryWords / 200) * 10) / 10
    }
  };
}

var HISTORY_KEY = "t258-history";
var memoryHistory = null;
function loadHistory() {
  try {
    var raw = localStorage.getItem(HISTORY_KEY);
    var parsed = raw ? JSON.parse(raw) : [];
    memoryHistory = Array.isArray(parsed) ? parsed : [];
    return memoryHistory;
  } catch (e) { return memoryHistory || []; }
}
function saveHistory(list) {
  memoryHistory = list.slice(0, 20);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(memoryHistory)); } catch (e) { /* storage unavailable, keep in-memory copy */ }
}

function $(id) { return document.getElementById(id); }
var lastResult = null;

function updateMeta() {
  var text = $("inputText").value;
  $("inputMeta").textContent = tokenizeWords(text).length + " words - " + splitSentences(text).length + " sentences";
}

function renderResult(result) {
  lastResult = result;
  $("resultCard").hidden = false;
  $("summaryOut").textContent = result.summary;
  var s = result.stats;
  var stats = [
    [s.originalWords, "Original words"],
    [s.originalSentences, "Original sentences"],
    [s.summaryWords, "Summary words"],
    [s.summarySentences, "Summary sentences"],
    [s.compressionPercent + "%", "Compression"],
    [s.readingMinutesOriginal + " min", "Original read time"],
    [s.readingMinutesSummary + " min", "Summary read time"]
  ];
  $("statsGrid").innerHTML = stats.map(function (item) {
    return '<div class="stat"><b>' + escapeHtml(item[0]) + "</b><span>" + escapeHtml(item[1]) + "</span></div>";
  }).join("");
  $("keywordOut").innerHTML = result.keywords.length
    ? result.keywords.map(function (k) {
        return '<span class="chip">' + escapeHtml(k.word) + ' <small>x' + k.count + "</small></span>";
      }).join("")
    : '<span class="muted">No keywords found.</span>';
  var selected = {};
  result.selectedIndexes.forEach(function (i) { selected[i] = true; });
  $("scoreBody").innerHTML = result.scored.map(function (row) {
    return '<tr class="' + (selected[row.index] ? "selected" : "") + '"><td>' + (row.index + 1) +
      "</td><td>" + escapeHtml(row.sentence) + "</td><td>" + row.score.toFixed(3) +
      "</td><td>" + (selected[row.index] ? "Yes" : "No") + "</td></tr>";
  }).join("");
}

function renderHistory() {
  var list = loadHistory();
  var box = $("historyList");
  if (!list.length) {
    box.innerHTML = '<p class="muted">No history yet. Summarize an article and it will appear here.</p>';
    return;
  }
  box.innerHTML = "";
  list.forEach(function (entry, i) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "historyItem";
    var title = document.createElement("b");
    title.textContent = entry.when + " - " + entry.stats.summarySentences + " of " +
      entry.stats.originalSentences + " sentences, " + entry.stats.compressionPercent + "% compression";
    btn.appendChild(title);
    btn.appendChild(document.createTextNode(entry.summary));
    btn.addEventListener("click", function () {
      $("inputText").value = entry.source;
      updateMeta();
      renderResult(entry.result);
      $("errorMsg").textContent = "";
    });
    box.appendChild(btn);
    void i;
  });
}

function onSummarize() {
  var text = $("inputText").value;
  $("errorMsg").textContent = "";
  $("copyMsg").textContent = "";
  try {
    var result = summarize(text, Number($("lengthRange").value));
    renderResult(result);
    var history = loadHistory();
    history.unshift({
      when: new Date().toLocaleString(),
      source: text,
      summary: result.summary,
      stats: result.stats,
      result: result
    });
    saveHistory(history);
    renderHistory();
  } catch (err) {
    $("errorMsg").textContent = err.message;
  }
}

function init() {
  $("inputText").addEventListener("input", updateMeta);
  $("lengthRange").addEventListener("input", function () {
    var n = Number($("lengthRange").value);
    $("lengthLabel").textContent = n + (n === 1 ? " sentence" : " sentences");
  });
  $("sampleSelect").addEventListener("change", function () {
    var v = $("sampleSelect").value;
    if (v === "") return;
    $("inputText").value = SAMPLES[Number(v)];
    $("errorMsg").textContent = "";
    updateMeta();
  });
  $("btnSummarize").addEventListener("click", onSummarize);
  $("btnClear").addEventListener("click", function () {
    $("inputText").value = "";
    $("sampleSelect").value = "";
    $("errorMsg").textContent = "";
    $("resultCard").hidden = true;
    lastResult = null;
    updateMeta();
  });
  $("btnCopy").addEventListener("click", function () {
    if (!lastResult) return;
    function done() { $("copyMsg").textContent = "Summary copied."; }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = lastResult.summary;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); }
      catch (e) { $("copyMsg").textContent = "Copy failed. Select the summary text and copy it manually."; }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastResult.summary).then(done, fallback);
    } else { fallback(); }
  });
  $("btnClearHistory").addEventListener("click", function () {
    saveHistory([]);
    renderHistory();
  });
  updateMeta();
  renderHistory();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}

window.TextSummarizer = {
  summarize: summarize,
  scoreSentences: scoreSentences,
  splitSentences: splitSentences,
  extractKeywords: extractKeywords,
  tokenizeWords: tokenizeWords,
  SAMPLES: SAMPLES
};
