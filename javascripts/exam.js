/* Practice exam (docs/ocp/1z0-829/practice-exams/, built by hooks/ocp.py): timer, one question at a time, score by
   exam section. Everything stays in the reader's browser (localStorage): nothing is sent anywhere. Without
   JavaScript the page is a plain list of questions with folded answers. */
(() => {
  const root = document.querySelector(".exam");
  if (!root) return;
  const info = JSON.parse(root.querySelector("script").textContent);
  const questions = [...root.querySelectorAll(".exam-q")];
  const total = questions.length;
  const needed = Math.ceil((total * info.pass) / 100);
  const KEY = `ocp-1z0-829-exam-${info.id}`;
  let state = null, timer = null;

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window */ } };
  const el = (tag, props = {}, ...children) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...children);
    return e;
  };
  const button = (text, onclick, primary) =>
    el("button", { type: "button", className: "md-button" + (primary ? " md-button--primary" : ""), textContent: text, onclick });
  const isRight = (i) => (state.answers[i] || "") === questions[i].dataset.key;

  /* Options become radio buttons, or checkboxes when several answers are possible */
  questions.forEach((q, i) => {
    const several = "several" in q.dataset;
    q.querySelectorAll(".exam-options li").forEach((li, j) => {
      const input = el("input", { type: several ? "checkbox" : "radio", name: `q${i}`, value: "ABCDEFGH"[j] });
      const text = el("span");
      text.append(...li.childNodes);
      li.append(el("label", {}, input, text));
      input.onchange = () => {
        state.answers[i] = [...q.querySelectorAll("input:checked")].map((x) => x.value).join("");
        save();
        refresh();
      };
    });
  });

  const start = el("div", { className: "exam-start" });
  const bar = el("div", { className: "exam-bar" });
  const clock = el("strong", { className: "exam-clock" });
  const count = el("span");
  const mark = el("input", { type: "checkbox" });
  const nav = el("div", { className: "exam-nav" });
  const grid = el("div", { className: "exam-grid" });
  const confirmBox = el("div", { className: "exam-confirm", hidden: true });
  const result = el("div", { className: "exam-result" });
  const prev = button("← Previous", () => show(state.current - 1));
  const next = button("Next →", () => show(state.current + 1), true);

  bar.append(clock, count, button("Finish the exam", askFinish));
  nav.append(prev, el("label", { className: "exam-mark" }, mark, " Mark for review"), next);
  mark.onchange = () => {
    state.marked = state.marked.filter((x) => x !== state.current);
    if (mark.checked) state.marked.push(state.current);
    save();
    refresh();
  };
  const cells = questions.map((_, i) => {
    const b = el("button", { type: "button", textContent: i + 1, onclick: () => show(i) });
    grid.append(b);
    return b;
  });
  root.prepend(start, bar, confirmBox, result);
  root.append(nav, grid);

  function setMode(mode) { root.dataset.mode = mode; }

  function answered() { return Object.values(state.answers).filter(Boolean).length; }

  function refresh() {
    count.textContent = `${answered()} of ${total} answered`;
    mark.checked = state.marked.includes(state.current);
    prev.disabled = state.current === 0;
    next.disabled = state.current === total - 1;
    cells.forEach((b, i) => {
      b.className = [i === state.current && "is-current", state.answers[i] && "is-answered",
        state.marked.includes(i) && "is-marked"].filter(Boolean).join(" ");
      b.setAttribute("aria-label", `Question ${i + 1}${state.answers[i] ? ", answered" : ""}${state.marked.includes(i) ? ", marked for review" : ""}`);
    });
  }

  function show(i, scroll = true) {
    state.current = i;
    questions.forEach((q, j) => { q.hidden = j !== i; });
    confirmBox.hidden = true;
    save();
    refresh();
    if (scroll) root.scrollIntoView({ block: "start" });
  }

  function tick() {
    const left = Math.max(0, Math.round((state.end - Date.now()) / 1000));
    clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    clock.classList.toggle("is-late", left < 300);
    if (left === 0) finish(true);
  }

  function run() {
    setMode("run");
    questions.forEach((q, i) => {
      q.querySelector("details").open = false;
      q.querySelectorAll("input").forEach((x) => {
        x.checked = (state.answers[i] || "").includes(x.value);
        x.disabled = false;
      });
    });
    show(state.current, false);
    clearInterval(timer);
    timer = setInterval(tick, 1000);
    tick();
  }

  function begin() {
    state = { end: Date.now() + info.minutes * 60000, answers: {}, marked: [], current: 0, done: false };
    save();
    run();
    root.scrollIntoView({ block: "start" });
  }

  function askFinish() {
    const missing = total - answered();
    confirmBox.replaceChildren(
      el("p", { textContent: missing ? `${missing} question${missing > 1 ? "s have" : " has"} no answer yet. Finish anyway?` : "Finish the exam and see your score?" }),
      button("Yes, finish", () => finish(false), true), button("Continue", () => { confirmBox.hidden = true; }));
    confirmBox.hidden = false;
    confirmBox.querySelector("button").focus({ preventScroll: true });
  }

  function finish(late) {
    clearInterval(timer);
    state.done = true;
    state.late = late;
    state.used = Math.min(info.minutes, Math.max(1, Math.round(info.minutes - (state.end - Date.now()) / 60000)));
    save();
    review();
    root.scrollIntoView({ block: "start" });
  }

  function review() {
    setMode("review");
    const right = questions.filter((_, i) => isRight(i)).length;
    const passed = right >= needed;
    questions.forEach((q, i) => {
      const ok = isRight(i), mine = state.answers[i] || "";
      q.classList.toggle("is-right", ok);
      q.classList.toggle("is-wrong", !ok);
      q.querySelector(".exam-verdict")?.remove();
      q.prepend(el("p", { className: "exam-verdict", textContent: ok ? "✓ Correct" : mine ? "✗ Incorrect" : "✗ Not answered" }));
      q.querySelectorAll("input").forEach((x) => {
        x.checked = mine.includes(x.value);
        x.disabled = true;
        x.closest("li").className = q.dataset.key.includes(x.value) ? "is-key" : x.checked ? "is-miss" : "";
      });
      q.querySelector("details").open = !ok;
    });

    const rows = info.sections.map((s, n) => {
      const mine = questions.map((q, i) => i).filter((i) => +questions[i].dataset.section === n + 1);
      const good = mine.filter(isRight).length;
      return el("tr", {}, el("td", {}, el("a", { href: s.url, textContent: s.title })),
        el("td", { textContent: `${good} / ${mine.length}` }));
    });
    const only = el("input", { type: "checkbox" });
    const filter = () => questions.forEach((q, i) => { q.hidden = only.checked && isRight(i); });
    only.checked = right < total;
    only.onchange = filter;
    filter();
    result.replaceChildren(
      el("p", { className: `exam-score ${passed ? "is-pass" : "is-fail"}` },
        el("strong", { textContent: `${Math.round((right / total) * 100)}%` }),
        ` ${passed ? "Passed" : "Not passed yet"}`),
      el("p", { textContent: `${right} correct answer${right === 1 ? "" : "s"} out of ${total} in ${state.used} min. You need ${needed} (${info.pass}%) to pass.${state.late ? " The time was over." : ""}` }),
      el("table", {}, el("thead", {}, el("tr", {}, el("th", { textContent: "Exam section" }), el("th", { textContent: "Score" }))),
        el("tbody", {}, ...rows)),
      el("p", { textContent: "Open a section to practice all its questions." }),
      el("div", { className: "exam-actions" },
        el("label", {}, only, " Show only the questions I missed"), button("Take this exam again", begin)));
  }

  start.append(
    el("ul", {},
      el("li", { textContent: `${total} questions, ${info.minutes} minutes. ${needed} correct answers (${info.pass}%) to pass.` }),
      el("li", { textContent: "When a question has several answers, you need all of them, and no wrong one." }),
      el("li", { textContent: "You can go back, change an answer and mark a question for review." }),
      el("li", { textContent: "The clock keeps running if you close the page. Your answers stay in this browser only." })),
    button("Start the exam", begin, true));

  root.classList.add("is-ready");
  state = load();
  if (!state || !state.answers) setMode("start");
  else if (state.done) review();
  else if (Date.now() >= state.end) finish(true);
  else run();
})();
