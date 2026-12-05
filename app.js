"use strict";

const app = document.querySelector("#app");
const storageKey = "fe-practice-2026-mock-02-v1";
const labels = ["ア", "イ", "ウ", "エ"];
const categories = [...new Set(questions.map(question => question.category))];
const modeNames = { exam: "模擬試験", practice: "1問ずつ練習", retry: "復習問題に再挑戦" };
let storageFailed = false;
let records = {};
try {
  records = JSON.parse(localStorage.getItem(storageKey)) ?? {};
} catch {
  storageFailed = true;
}
// Preserve the first completed exam even if the learner starts another one.
let examCompleted = Boolean(records.examCompleted || records.exam?.finished);
let mode;
let session;
let showingResult = false;
let reviewOnly = false;
const allIds = questions.map(question => question.id);
const getQuestion = id => questions[id - 1];
const selected = id => session.answers[id];
const isCorrect = id => selected(id) === getQuestion(id).answer;
const answeredCount = () => session.ids.filter(id => selected(id)).length;

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(records));
  } catch {
    storageFailed = true;
  }
}

function goHome() {
  mode = null;
  session = null;
  render();
}

function openMode(nextMode, ids = allIds, replace = false) {
  if (nextMode !== "exam" && !examCompleted) return;
  if (nextMode === "exam" && examCompleted) records.examCompleted = true;
  mode = nextMode;
  if (replace || !records[mode]) {
    records[mode] = {
      ids, current: ids[0], answers: {}, checked: {},
      end: mode === "exam" ? Date.now() + 90 * 60_000 : null,
      finished: false, expired: false
    };
    save();
  }
  session = records[mode];
  if (!session.finished && session.end && session.end <= Date.now()) finish(true);
  else {
    showingResult = session.finished;
    reviewOnly = false;
    render();
  }
}

function finish(expired = false) {
  if (mode === "exam") {
    examCompleted = true;
    records.examCompleted = true;
  }
  session.finished = true;
  session.expired = expired;
  showingResult = true;
  reviewOnly = false;
  save();
  render();
}

function dialog(title, message, confirmLabel, onConfirm) {
  const box = document.createElement("dialog");
  box.className = "dialog";
  box.setAttribute("aria-labelledby", "dialog-title");
  box.innerHTML = '<h2 id="dialog-title">' + title + '</h2><p>' + message
    + '</p><div class="actions"><button data-cancel autofocus>戻る</button><button class="primary" data-confirm>'
    + confirmLabel + '</button></div>';
  document.body.append(box);
  box.addEventListener("close", () => box.remove(), { once: true });
  box.querySelector("[data-cancel]").onclick = () => box.close();
  box.querySelector("[data-confirm]").onclick = () => {
    box.close();
    onConfirm();
  };
  box.showModal();
}

function renderHome() {
  const available = examCompleted ? ["exam", "practice"] : ["exam"];
  const cards = available.map(key => {
    const record = records[key];
    const description = {
      exam: "全60問を90分で解きます。採点後に正答と解説を確認できます。",
      practice: "時間制限なしで、答え合わせのたびに解説を確認できます。"
    }[key];
    const label = record?.finished ? "結果を見る" : record ? "続きから" : key === "exam" ? "模擬試験を始める" : "練習を始める";
    const retry = key === "practice" && records.retry
      ? '<button data-mode="retry">復習問題の' + (records.retry.finished ? '結果を見る' : '続きから') + '</button>'
      : "";
    const unlockNote = !examCompleted ? '<p class="muted">初回の採点が終わると「1問ずつ練習」が使えます。</p>' : "";
    return '<section class="panel"><h2>' + modeNames[key] + '</h2><p class="muted">' + description
      + '</p>' + unlockNote + '<div class="actions"><button class="primary" data-mode="' + key + '">' + label
      + '</button>' + retry + '</div></section>';
  }).join("");
  return '<section class="hero"><p class="tag">予想模擬問題集 第2回</p><h1 tabindex="-1">FE修了試験 問題演習</h1>'
    + '<p>テクノロジ・マネジメント・ストラテジの3分野を演習できます。</p>'
    + '<div class="stats"><div><b>60 問</b>全問題</div><div><b>90 分</b>模擬試験</div><div><b>36 問</b>正答の目安</div></div></section>'
    + '<div class="cards">' + cards + '</div>';
}

function renderResult() {
  const correct = session.ids.filter(isCorrect).length;
  const total = session.ids.length;
  const unanswered = total - answeredCount();
  const rows = categories.map(category => {
    const ids = session.ids.filter(id => getQuestion(id).category === category);
    return ids.length ? '<li>' + category + ' ' + ids.filter(isCorrect).length + ' / ' + ids.length + ' 問</li>' : "";
  }).join("");
  return '<section class="panel summary"><h1 tabindex="-1">採点結果</h1>'
    + (session.expired ? '<p>制限時間に達したため、自動で採点しました。</p>' : "")
    + '<p class="result">' + correct + ' <small>/ ' + total + ' 問正解</small></p>'
    + '<p>正答率 ' + Math.round(correct / total * 100) + '%　未回答 ' + unanswered + ' 問</p>'
    + (mode === "exam" ? '<p>この模擬試験の目安（36問正解）' + (correct >= 36 ? 'を達成しました。' : 'まであと ' + (36 - correct) + ' 問です。') + '</p>' : "")
    + '<ul class="breakdown">' + rows + '</ul><div class="actions">'
    + (mode === "exam" ? '<button class="primary" data-mode="practice">1問ずつ練習へ</button>' : "")
    + '<button data-action="review">全問の解説を見る</button>'
    + (correct < total ? '<button data-action="review-missed">誤答・未回答を見る</button><button data-action="retry">誤答・未回答を解き直す</button>' : "")
    + '<button data-action="restart">もう一度解く</button></div></section>';
}

function visibleIds() {
  return reviewOnly ? session.ids.filter(id => !isCorrect(id)) : session.ids;
}

function renderMap() {
  const ids = visibleIds();
  return '<aside class="panel pin" aria-label="問題一覧"><h2>問題一覧</h2>'
    + categories.map(category => {
      const categoryIds = ids.filter(id => getQuestion(id).category === category);
      if (!categoryIds.length) return "";
      return '<div class="group"><h3>' + category + '</h3><div class="grid">'
        + categoryIds.map(id => {
          const status = session.finished || session.checked[id]
            ? isCorrect(id) ? "正解" : selected(id) ? "不正解" : "未回答"
            : selected(id) ? "回答済み" : "未回答";
          const tone = status === "不正解" ? "wrong" : selected(id) ? "done" : "";
          return '<button class="' + tone + '" data-id="' + id + '" aria-label="問' + id + ' ' + status
            + '" aria-current="' + (id === session.current) + '">' + id + '</button>';
        }).join("") + '</div></div>';
    }).join("")
    + '<div class="actions">' + (session.finished
      ? '<button data-action="results">結果に戻る</button>'
      : '<button data-action="unanswered"' + (answeredCount() === session.ids.length ? " disabled" : "")
        + '>未回答へ移動</button><button data-action="finish" class="primary">採点する</button>') + '</div></aside>';
}

function escapeText(text) {
  return text.replace(/[&<>]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]);
}

function renderDiagram({ title, kind, cells }) {
  let content;
  if (kind === "truth") {
    const [headers, ...rows] = cells;
    content = '<table class="diagram-table"><thead><tr>'
      + headers.map(text => '<th scope="col">' + escapeText(text) + '</th>').join("")
      + '</tr></thead><tbody>' + rows.map(row => '<tr>'
        + row.map(text => '<td>' + escapeText(text) + '</td>').join("") + '</tr>').join("")
      + '</tbody></table>';
  } else if (kind === "bar") {
    content = '<div class="diagram-stack" aria-hidden="true">'
      + cells.map(([, width]) => '<span style="flex-basis:' + Number(width) + '%"></span>').join("")
      + '</div><ul class="diagram-key">'
      + cells.map(([label, width]) => '<li>' + escapeText(label) + '（' + Number(width) + '%）</li>').join("") + '</ul>';
  } else if (kind === "pareto") {
    content = '<ul class="diagram-bars">' + cells.map(([label, count, cumulative]) =>
      '<li><div><b>' + escapeText(label) + '</b><span>' + Number(count) + '件 · 累積 '
      + escapeText(cumulative) + '</span></div><div class="diagram-track" aria-hidden="true">'
      + '<span style="width:' + Number(count) + '%"></span></div></li>').join("") + '</ul>';
  } else if (kind === "gantt") {
    content = '<table class="diagram-gantt"><thead><tr><th scope="col">日</th>'
      + [1, 2, 3, 4, 5].map(day => '<th scope="col">' + day + '</th>').join("")
      + '</tr></thead><tbody>' + cells.map(([label, start, end]) => '<tr><th scope="row">' + escapeText(label) + '</th>'
        + [1, 2, 3, 4, 5].map(day => {
          if (day < Number(start) || day > Number(end)) return '<td></td>';
          if (start === end) return '<td class="milestone"><span aria-hidden="true">◆</span><span class="sr-only">節目</span></td>';
          return '<td class="scheduled"><span class="sr-only">実施</span></td>';
        }).join("") + '</tr>').join("") + '</tbody></table>';
  } else {
    const tag = kind === "flow" || kind === "range" ? "ol" : "ul";
    content = '<' + tag + ' class="diagram-nodes">'
      + cells.map(([label, text]) => '<li><b>' + escapeText(label)
        + '</b><span>' + escapeText(text) + '</span></li>').join("") + '</' + tag + '>';
  }
  return '<figure class="explanation-diagram diagram-' + kind + '"><figcaption>'
    + escapeText(title) + '</figcaption>' + content + '</figure>';
}

function renderQuestion() {
  const q = getQuestion(session.current);
  const reveal = session.finished || session.checked[q.id];
  const picked = selected(q.id);
  const ids = visibleIds();
  const index = ids.indexOf(q.id);
  const choices = q.choices.map((choice, i) => {
    const letter = labels[i];
    const style = reveal && letter === q.answer ? " correct" : reveal && picked === letter ? " incorrect" : "";
    return '<label class="choice' + style + '"><input type="radio" name="choice" value="' + letter + '"'
      + (picked === letter ? " checked" : "") + (reveal ? " disabled" : "")
      + '><b>' + letter + '</b><span>' + escapeText(choice) + '</span></label>';
  }).join("");
  const status = isCorrect(q.id) ? "正解" : picked ? "不正解" : "未回答";
  const feedback = reveal ? '<section class="feedback" id="feedback" tabindex="-1"><h2>' + status
    + '　正答 ' + q.answer + '</h2><p class="answer-text">'
    + escapeText(q.choices[labels.indexOf(q.answer)]) + '</p><h3>' + escapeText(q.title) + '</h3>'
    + renderDiagram(q.diagram)
    + '<p class="guide">' + escapeText(q.guide) + '</p>'
    + (q.id === 60 ? '<p class="note"><a href="https://www.jftc.go.jp/toriteki/toriteki_ryuijiko/">公正取引委員会の取適法の案内</a></p>' : "")
    + '<details><summary>' + (q.id === 60 ? '原本の詳細解説（旧下請法）' : '詳しい解説・選択肢の考察') + '</summary>'
    + q.explanation.map(p => '<p>' + escapeText(p) + '</p>').join("") + '</details></section>' : "";
  const next = index === ids.length - 1 ? "" : '<button data-id="' + ids[index + 1] + '">次の問題</button>';
  return '<div class="layout"><article class="panel"><div class="topline"><small>' + q.category + '</small><small>'
    + (index + 1) + ' / ' + ids.length + '</small></div><h1 id="question-title" tabindex="-1">問 ' + q.id + '</h1>'
    + '<p class="prompt">' + escapeText(q.prompt) + '</p><fieldset class="choices"><legend>選択肢</legend>'
    + choices + '</fieldset>' + (mode !== "exam" && !reveal ? '<div class="actions"><button class="primary" data-action="check"'
    + (picked ? "" : " disabled") + '>答え合わせ</button></div>' : "") + feedback
    + '<nav class="actions" aria-label="前後の問題"><button data-id="' + (ids[index - 1] ?? q.id) + '"'
    + (index ? "" : " disabled") + '>前の問題</button>' + next + '</nav></article>' + renderMap() + '</div>';
}

function updateClock() {
  const timer = document.querySelector("#timer");
  if (!timer || !session || session.finished || !session.end) return;
  const seconds = Math.max(0, Math.ceil((session.end - Date.now()) / 1000));
  timer.textContent = '残り ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, "0");
  if (!seconds) finish(true);
}

function render({ focus = true, scroll = true } = {}) {
  if (!mode) {
    app.innerHTML = renderHome() + '<p class="storage muted">回答と結果は、このブラウザーに自動保存されます。</p>';
  } else {
    const count = answeredCount();
    const total = session.ids.length;
    app.innerHTML = '<div class="topline"><button data-action="home">学習メニュー</button><strong>' + modeNames[mode]
      + (session.finished && !showingResult ? ' / 復習' : '') + '</strong>'
      + (session.end && !session.finished ? '<strong id="timer" role="timer"></strong>' : '') + '</div>'
      + '<div class="statusbar"><small>回答済み ' + count + ' / ' + total + ' 問</small><div class="meter" role="progressbar" aria-label="回答済み" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + count + '"><span style="width:'
      + (count / total * 100) + '%"></span></div></div>'
      + (showingResult ? '<div style="margin-top:22px">' + renderResult() + '</div>' : renderQuestion());
  }
  if (storageFailed) app.insertAdjacentHTML("beforeend", '<p class="storage">このブラウザーでは自動保存できません。</p>');
  updateClock();
  if (scroll) window.scrollTo(0, 0);
  if (focus) app.querySelector("h1")?.focus({ preventScroll: true });
}

function navigate(id) {
  session.current = id;
  save();
  render();
}

app.addEventListener("change", event => {
  if (!event.target.matches('input[name="choice"]') || session.finished || session.checked[session.current]) return;
  if (session.end && session.end <= Date.now()) return finish(true);
  const letter = event.target.value;
  session.answers[session.current] = letter;
  save();
  render({focus:false, scroll:false});
  app.querySelector('input:checked')?.focus({preventScroll:true});
});

app.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const { action, id, mode: nextMode } = button.dataset;
  if (nextMode) return openMode(nextMode);
  if (id) return navigate(Number(id));
  if (action === "home") return goHome();
  if (action === "unanswered") return navigate(session.ids.find(item => !selected(item)));
  if (action === "check") {
    session.checked[session.current] = true;
    save();
    render({focus:false, scroll:false});
    document.querySelector("#feedback").focus();
  }
  if (action === "finish") {
    const count = session.ids.length - answeredCount();
    dialog("採点しますか？", count ? '未回答が ' + count + ' 問あります。採点すると解答が確定します。' : "採点すると解答が確定します。", "採点する", () => {
      if (!session.finished) finish();
    });
  }
  if (action === "results") {
    showingResult = true;
    render();
  }
  if (action === "review" || action === "review-missed") {
    showingResult = false;
    reviewOnly = action === "review-missed";
    navigate(visibleIds()[0]);
  }
  if (action === "retry") {
    const ids = session.ids.filter(item => !isCorrect(item));
    if (records.retry) {
      dialog("復習問題を更新しますか？", "前の復習問題への回答と結果が置き換わります。", "解き直す", () => openMode("retry", ids, true));
    } else openMode("retry", ids);
  }
  if (action === "restart") {
    dialog("最初から解きますか？", "このモードの回答と結果が置き換わります。", "最初から解く", () => openMode(mode, session.ids, true));
  }
});

setInterval(updateClock, 500);
render({focus:false, scroll:false});

