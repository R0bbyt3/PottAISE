const $ = (q) => document.querySelector(q);
const panel = location.pathname === "/painel";
const dialog = $("dialog");
const managementDialog = $("#match-management");
const teams = ["Azul", "Vermelho"];
const rounds = ["Descrição", "Uma palavra", "Mímica"];
const rules = [
  "Explique sem dizer a palavra ou sinônimos.",
  "Dê uma só palavra como pista.",
  "Só gestos, sem sons.",
];
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let state,
  snapshot,
  deadline,
  timeAlerted = false,
  statsMode = "teams",
  busy = false,
  sequence = 0,
  network = 0,
  toast,
  editing,
  editingLimit;
function alertUser(msg) {
  const container = dialog.open
    ? dialog
    : managementDialog.open
      ? managementDialog
      : document.body;
  container.append($("aside"));
  $("aside").textContent = msg;
  $("aside").hidden = false;
  clearTimeout(toast);
  toast = setTimeout(() => ($("aside").hidden = true), 4200);
}
async function sync(action, id, value) {
  if (busy) return;
  const seq = ++sequence;
  busy = !!action;
  try {
    const res = await fetch("/api", {
      method: action ? "POST" : "GET",
      headers: {
        "X-Panel": panel ? "1" : "0",
        "Content-Type": "application/json",
      },
      body: action
        ? JSON.stringify({ action, id, value, revision: state?.revision })
        : undefined,
      signal: AbortSignal.timeout(4500),
    });
    const data = await res.json();
    if (seq !== sequence) return;
    if (data.error) {
      alertUser(data.error);
      return;
    }
    if (action) {
      const menu = $('.more[aria-expanded="true"]');
      if (menu) toggleMenu(menu);
      dialog.close();
      $("aside").hidden = true;
    }
    const previousPhase = state?.phase;
    const timeJustEnded =
      previousPhase === "play" && data.phase === "review" && data.timedOut;
    if (previousPhase !== "play" && data.phase === "play") timeAlerted = false;
    if (previousPhase !== data.phase) statsMode = "teams";
    state = data;
    const status = $("#status");
    const showRoomCount = Boolean(state.me && !state.admin && state.phase === "lobby");
    status.classList.toggle("room-count", showRoomCount);
    status.textContent = state.admin
      ? "Painel"
      : showRoomCount
        ? state.players.length + " na sala"
        : "";
    deadline = Date.now() + state.remaining;
    const next = JSON.stringify({ ...data, remaining: 0 });
    if (snapshot !== next) {
      snapshot = next;
      const mode = $("dialog form").dataset.mode;
      if (dialog.open) {
        if (
          mode === "resume"
            ? state.me
            : !state.me ||
              (editing && !state.host) ||
              (mode !== "rename" &&
                (state.phase !== "lobby" || editingLimit !== state.limit))
        )
          dialog.close();
      }
      if (
        state.me ||
        panel ||
        !$("#join") ||
        Boolean($("#join input")) !== (state.phase === "lobby")
      )
        render();
    }
    if (timeJustEnded && state.host && !state.admin) {
      alertTimeUp($(".time-up"), true);
    }
  } catch {
    if (seq === sequence) {
      $("#status").classList.remove("room-count");
      $("#status").textContent = "Reconectando…";
    }
  } finally {
    if (seq === sequence) busy = false;
  }
}
const btn = (a, label, id = "", cls = "") =>
  `<button type="button" data-action="${a}" data-id="${id}" class="${cls}">${label}</button>`;
function qr() {
  const links = state.links;
  if (!links.length)
    return "<section>Conecte o notebook ao Wi-Fi e reinicie o servidor.</section>";
  return `<section class="poster"><h1>Pott<em>AISE!</em></h1><img width="240" height="240" src="/qr/${network}" alt="QR Code da sala"><p>Escaneie no mesmo Wi-Fi.</p>${links.length > 1 ? '<select aria-label="Endereço da rede" id="network">' + links.map((l, i) => `<option ${i === network ? "selected" : ""} value="${i}">${l}</option>`).join("") + "</select>" : esc(links[0])}</section>`;
}
function canSetOrder() {
  return (
    (state.host || state.admin) &&
    typeof state.followTeamOrder === "boolean" &&
    ["lobby", "ready"].includes(state.phase)
  );
}
function orderControl() {
  if (!canSetOrder()) return "";
  return `<label class="order-control"><span>Seguir a ordem do time</span><input type="checkbox" role="switch" id="follow-order" ${state.followTeamOrder ? "checked" : ""}></label>`;
}
function playerRow(p, index, group) {
  const { admin, host, hostId, me, phase, limit } = state;
  const lobby = phase === "lobby";
  const actions = [];
  if (admin && !state.resumeByName) actions.push(btn("issue", "Gerar código", p.id));
  if (host && p.shared) actions.push(btn("rename", "Editar nome", p.id));
  if (host || admin) {
    if (lobby) actions.push(btn("swap", "Trocar time", p.id));
    if (!p.shared && p.id !== hostId)
      actions.push(btn("transfer", "Tornar anfitrião", p.id));
    if (lobby) actions.push(btn("remove", "Remover", p.id, "danger"));
  }
  const reorderable = canSetOrder() && group.length > 1;
  if (reorderable && index > 0)
    actions.push(btn("order-up", "Subir na ordem", p.id));
  if (reorderable && index < group.length - 1)
    actions.push(btn("order-down", "Descer na ordem", p.id));
  const name = esc(p.name);
  return `<article${reorderable ? ` data-order-player="${p.id}"` : ""}><div class="player${me === p.id ? " player-self" : ""}">
 ${reorderable ? '<span class="order-grip" aria-hidden="true" title="Arraste para mudar a ordem">⠿</span>' : ""}
 ${me === p.id ? '<span class="self-label">Você</span>' : ""}
 <div>${p.id === hostId ? '<em aria-label="Anfitrião">★</em> ' : ""}${name}</div>
 ${lobby ? `<span class="${p.count === limit ? "done" : ""}">${p.count === limit ? "✓" : p.count + "/" + limit}</span>` : ""}
 ${host && p.shared && lobby ? btn("write", p.count ? "Editar" : "Escrever", p.id) : ""}
 ${actions.length ? `<button type="button" class="more" aria-label="Opções de ${name}" aria-expanded="false" data-action="more" data-id="${p.id}">•••</button>` : ""}
 </div>${state.recovery?.id === p.id ? `<p role="status">Código de retorno: <b>${state.recovery.code}</b></p>` : ""}${actions.length ? `<div class="actions" hidden>${actions.join("")}</div>` : ""}</article>`;
}
function roster() {
  return teams
    .map((team, i) => {
      const group = state.players.filter((p) => p.team === i);
      return `<section class="team t${i}"><h3>${team} <span>· ${group.length}</span></h3>${group.map(playerRow).join("") || "<p>Aguardando jogadores…</p>"}</section>`;
    })
    .join("");
}
function options(action, label, list) {
  return `<label>${label}<select data-option="${action}">${list.map((n) => `<option ${state[action] === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
}
function lobby() {
  const { admin, host, me, words, limit, players } = state;
  const self = players.find((p) => p.id === me);
  const canManage = admin || host;
  const ready = players.filter((p) => p.count === limit).length;
  const needsPlayers = teams.some(
    (_, i) => players.filter((p) => p.team === i).length < 2,
  );
  const progress = `${ready} de ${players.length} prontos${needsPlayers ? " · Mínimo de 2 por time" : ""}`;
  const wordsComplete = words?.length === limit;
  return `<div class="layout">${admin ? qr() : ""}<div class="column">
 ${admin ? `<h2>${players.length ? players.length + " na sala" : "Monte os times"}</h2>` : ""}
 ${
   !admin && self
     ? `<section class="lobby-profile">
 <div class="lobby-identity">
 <div class="lobby-name-group">
 <p class="lobby-name">${host ? '<em aria-label="Anfitrião">★</em> ' : ""}${esc(self.name)}</p>
 <button type="button" class="rename-icon" data-action="rename" aria-label="Editar nome" title="Editar nome"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5 4 4M4 20l4-1 13-13-4-4L4 15z"/></svg></button>
 </div>
 ${btn("swap", "Trocar de time", self.id)}
 </div>
 ${btn("write", `${wordsComplete ? "Editar palavras" : "Escrever palavras"} · ${words.length}/${limit}`, "", wordsComplete ? "" : "primary")}
 </section>`
     : ""
 }
 ${
   canManage
     ? `<div class="row">${options("limit", "Palavras por pessoa", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])}${options("seconds", "Turno (s)", [15, 30, 45, 60, 90])}</div>
 <div class="row">${btn("shuffle", "Sortear times")}${host ? btn("guest", "+ Sem celular") : ""}</div>`
     : ""
 }
 ${orderControl()}
 ${!players.length ? "<p>O primeiro a entrar pelo celular será o anfitrião.</p>" : ""}
 ${roster()}
 ${players.length ? `<p class="progress">${progress}</p>` : ""}
 ${canManage ? "" : '<p class="progress lobby-waiting">Aguardando o anfitrião.</p>'}
 ${canManage ? (host ? btn("start", "Começar partida →", "", "primary") : "") + btn("reset", "Limpar sala", "", "plain") : ""}</div></div>`;
}
function statsBar(scores) {
  const total = scores[0] + scores[1];
  return `<div class="stats-bar" aria-hidden="true">${scores.map(
    (points, i) => `<span class="t${i}" style="flex: ${total ? points : 1}"></span>`,
  ).join("")}</div>`;
}
function statsContent() {
  const final = state.phase === "end";
  const current = state.stats[state.round];
  const scores = final ? state.score : current.scores;
  if (statsMode === "teams") {
    return `<div class="stats-team-grid">${teams.map((team, i) =>
      `<section class="team t${i}"><h3>${team}</h3><b class="stats-points">${scores[i]}</b><p>${scores[i] === 1 ? "ponto" : "pontos"}</p></section>`,
    ).join("")}</div>
 ${statsBar(scores)}
 ${final ? state.stats.map((round, i) =>
   `<section class="stats-round"><h3>${i + 1}. ${rounds[i]}</h3><p><span>Azul ${round.scores[0]}</span><span>Vermelho ${round.scores[1]}</span></p>${statsBar(round.scores)}</section>`,
 ).join("") : ""}`;
  }

  const players = current.players.map((p, i) => ({
    ...p,
    hits: final ? state.stats.reduce((sum, round) => sum + round.players[i].hits, 0) : p.hits,
    turns: final ? state.stats.reduce((sum, round) => sum + round.players[i].turns, 0) : p.turns,
  }));
  const best = Math.max(0, ...players.map((p) => p.hits));
  const leaders = players
    .filter((p) => p.hits === best)
    .map((p) => `<span aria-hidden="true">🏆</span> ${esc(p.name)}`);
  return `${best ? `<p class="stats-highlight">${leaders.join(", ")} · ${best} ${best === 1 ? "acerto" : "acertos"}${leaders.length > 1 ? " cada" : ""}</p>` : ""}
 ${teams.map((team, i) =>
   `<section class="team t${i}"><h3>${team}</h3>${players
     .filter((p) => p.team === i)
     .sort((a, b) => b.hits - a.hits)
     .map((p) => `<div class="stats-player"><b>${esc(p.name)}</b><span>${p.hits} ${p.hits === 1 ? "acerto" : "acertos"} · ${p.turns} ${p.turns === 1 ? "turno" : "turnos"}</span></div>`)
     .join("")}</section>`,
 ).join("")}`;
}
function matchStats() {
  const final = state.phase === "end";
  const [blue, red] = state.score;
  const winner = blue === red ? "Empate!" : `${teams[Number(red > blue)]} venceu!`;
  return `<div class="column match-stats">
 <div class="stats-heading"><p>${final ? "Fim da partida" : rounds[state.round]}</p><h2>${final ? winner : `Rodada ${state.round + 1} concluída`}</h2></div>
 <div class="stats-tabs" role="group" aria-label="Estatísticas">
 <button type="button" data-action="stats" data-id="teams" aria-pressed="${statsMode === "teams"}">Por time</button>
 <button type="button" data-action="stats" data-id="players" aria-pressed="${statsMode === "players"}">Por jogador</button>
 </div>
 <div id="stats-content">${statsContent()}</div>
 ${
   final && (state.host || state.admin)
     ? btn("back", "Voltar à sala", "", "primary")
     : state.host && !final
       ? btn("next-round", `Próxima rodada: ${rounds[state.round + 1]} →`, "", "primary")
       : ""
 }
 ${state.host || state.admin ? btn("manage", "Gerenciar partida", "", "plain manage-trigger") : ""}
 </div>`;
}
function match() {
  const {
    team,
    round,
    score,
    phase,
    host,
    admin,
    speaker,
    word,
    left,
    seconds,
    hits,
    timedOut,
    players,
    speakerId,
  } = state;
  if (state.stats) return matchStats();
  if (!host && !admin)
    return (
      '<div class="column"><h2>Já começou!</h2><p>Joguem no celular de ' +
      esc(players.find((p) => p.id === state.hostId)?.name) +
      ".</p></div>"
    );
  const end = phase === "end";
  const showRoundDetails = admin || end || phase === "ready";
  const title =
    score[0] === score[1]
      ? "Empate!"
      : teams[Number(score[1] > score[0])] + " venceu!";
  let body = "";
  if (end) body = `<h1>${title}</h1>`;
  else if (admin) body = "<p>Partida no celular do anfitrião.</p>";
  else if (phase === "ready") {
    body = `<h2>${rounds[round]}</h2><p>${rules[round]}</p>
 <section class="team turn-next t${team}"><h3>Time ${teams[team]}</h3>${
   state.followTeamOrder
     ? `<p class="turn-next-speaker"><span>Vez de:</span> <b>${esc(speaker)}</b></p>`
     : `<label class="turn-next-speaker"><span>Vez de:</span><select id="speaker">${players
   .filter((p) => p.team === team)
   .map(
     (p) =>
       `<option value="${p.id}" ${speakerId === p.id ? "selected" : ""}>${esc(p.name)}</option>`,
   )
   .join("")}</select></label>`
 }</section>
 ${btn("go", "Começar · " + seconds + "s", "", "primary")}`;
  } else {
    const review = phase === "review";
    body = `<div class="turn-summary">
 <div class="turn-player t${team}"><b>${esc(speaker)}</b><span>+${hits}</span></div>
 <span class="turn-pot">No pote: <b>${left}</b></span>
 </div>
 ${review ? (timedOut ? '<h2 class="time-up">Tempo!</h2>' : "<h2>Pote vazio!</h2>") : '<div class="timer" role="timer" aria-label="Tempo restante"></div><div class="timer-track" aria-hidden="true"><div class="timer-fill"></div></div>'}
 ${
   word
     ? `<section class="card">${
         review
           ? `<details class="word-spoiler"><summary>Revelar última palavra</summary><h2>${esc(word)}</h2></details>`
           : `<h2>${esc(word)}</h2>`
       }</section>
 ${review ? btn("late", "✓ Contar última palavra") : btn("hit", "✓ Acertou", "", "primary big")}`
     : ""
 }
 ${!review && state.passTurnEnabled ? btn("pass", "Passar turno") : ""}
 ${review ? btn("next", left ? "Próximo jogador →" : round === 2 ? "Ver resultado →" : state.roundStatsEnabled ? "Ver resumo da rodada →" : "Próxima rodada →", "", "primary") : ""}
 <div class="row">${hits ? btn("undo", "↶ Voltar") : ""}${btn("restart", "Reiniciar")}</div>`;
  }
  return `<div class="column match${end ? "" : ` t${team}`}">
 <div class="score" role="group" aria-label="${end ? "Placar final" : `Placar. Time da vez: ${teams[team]}`}"><b class="t0${!end && team === 0 ? " score-current" : ""}">Azul</b><strong class="t0">${score[0]}</strong><span>×</span><strong class="t1">${score[1]}</strong><b class="t1${!end && team === 1 ? " score-current" : ""}">Vermelho</b></div>
 ${showRoundDetails ? `<small>${end ? "PLACAR FINAL" : `${phase === "ready" ? "Rodada " + (round + 1) + " de 3" : rounds[round]} · ${left} no pote`}</small>` : ""}
 ${body}
 ${btn("manage", "Gerenciar partida", "", "plain manage-trigger")}</div>`;
}
function toggleMenu(button) {
  const menu = button.closest("article").querySelector(".actions");
  menu.hidden = !menu.hidden;
  button.setAttribute("aria-expanded", String(!menu.hidden));
}
function renderManagement() {
  $(".management-content").innerHTML =
    `${orderControl()}${btn("back", "Voltar à sala")}${btn("reset", "Limpar sala", "", "plain")}${roster()}`;
}
managementDialog.addEventListener("close", () => {
  $(".management-content").replaceChildren();
  $(".manage-trigger")?.focus();
});
function render() {
  const openMenu = $('.more[aria-expanded="true"]')?.dataset.id;

  $("main").innerHTML =
    !state.me && !state.admin
      ? `<form id="join" class="column">
      <div class="welcome"><img src="/logo.svg" alt="Potinho tubarão" width="148" height="148"><h1>Pott<em>AISE!</em></h1></div>
      ${state.phase === "lobby" ? '<label>Seu nome<input required name="player" maxlength="22" placeholder="Nome ou apelido" autocomplete="off"></label><button class="primary">Entrar na sala →</button>' : "<p>Partida em andamento</p>"}
      ${btn("resume", "Já estou jogando", "", "return")}</form>`
      : state.phase === "lobby"
        ? lobby()
        : match();
  if (managementDialog.open) {
    if (state.phase !== "lobby" && (state.host || state.admin)) renderManagement();
    else managementDialog.close();
  }
  const button = openMenu && $(`.more[data-id="${openMenu}"]`);
  if (button && button.getAttribute("aria-expanded") !== "true") toggleMenu(button);
  clock();
}
function alertTimeUp(element, final = false) {
  if (timeAlerted && !final) return;
  element?.classList.add("time-up-alert");
  if (!timeAlerted && !document.hidden) navigator.vibrate?.([80, 50, 80]);
  timeAlerted = true;
}
function clock() {
  const timer = $(".timer");
  if (timer) {
    const remaining = Math.max(0, deadline - Date.now());
    const n = Math.ceil(remaining / 1000);
    const track = $(".timer-track");
    track.style.setProperty("--remaining", Math.min(1, remaining / (state.seconds * 1000)));
    track.classList.toggle("urgent", n <= 5);
    timer.textContent = Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
    timer.classList.toggle("urgent", n <= 5);
    if ($(".big")) $(".big").disabled = !n;
    if (!n) alertTimeUp(timer);
  }
}
document.onclick = (e) => {
  const button = e.target.closest("button[data-action]");
  const a = button?.dataset.action;
  if (!a) return;
  const id = button.dataset.id;
  if (a === "more") {
    const current = $('.more[aria-expanded="true"]');
    if (current && current !== button) toggleMenu(current);
    return toggleMenu(button);
  }
  if (a === "order-up" || a === "order-down") {
    const player = state.players.find((p) => p.id === id);
    const group = state.players.filter((p) => p.team === player.team);
    const index = group.indexOf(player);
    const destination = group[index + (a === "order-up" ? -1 : 1)];
    if (destination) sync("reorder", id, destination.id);
    return;
  }
  if (a === "stats") {
    statsMode = id;
    $("#stats-content").innerHTML = statsContent();
    for (const tab of document.querySelectorAll(".stats-tabs button"))
      tab.setAttribute("aria-pressed", String(tab === button));
    return;
  }
  if (a === "manage") {
    renderManagement();
    managementDialog.showModal();
    return;
  }
  if (a === "close-management") return managementDialog.close();
  if (a === "close") return dialog.close();
  if (a === "resume-player") return sync("resume", id);
  if (a === "resume") {
    const form = $("dialog form");
    form.dataset.mode = "resume";
    if (!state.resumeByName) {
      form.innerHTML = `<h3>Voltar à sala</h3><p>No painel, escolha <b>Gerar código</b> ao lado do seu nome.</p><input name="code" inputmode="numeric" required pattern="[0-9]{6}" maxlength="6" placeholder="Código de 6 dígitos" aria-label="Código de retorno"><button class="primary">Voltar ao jogo</button>${btn("close", "Cancelar", "", "plain")}`;
      dialog.showModal();
      return;
    }
    const choices = state.players
      .map((p) => btn("resume-player", esc(p.name), p.id))
      .join("");
    form.innerHTML = `<h3>Quem é você?</h3>${choices || "<p>Ainda não há jogadores na sala.</p>"}${btn("close", "Cancelar", "", "plain")}`;
    dialog.showModal();
    return;
  }
  if (["write", "guest", "rename"].includes(a)) {
    editing = id || "";
    editingLimit = state.limit;
    const player = state.players.find((p) => p.id === (id || state.me));
    const form = $("dialog form");
    form.dataset.mode = a;
    let title, fields;
    if (a === "write") {
      title = id ? "Passe para " + esc(player.name) : "Suas palavras";
      fields = Array.from(
        { length: state.limit },
        (_, i) =>
          `<input name="word" required maxlength="50" autocomplete="off" placeholder="Palavra ${i + 1}" value="${id ? "" : esc(state.words[i] || "")}">`,
      ).join("");
    } else {
      title = a === "guest" ? "Jogador sem celular" : "Editar nome";
      fields = `<input name="player" required maxlength="22" placeholder="Nome" aria-label="Nome" autocomplete="off" value="${a === "rename" ? esc(player.name) : ""}">`;
    }
    form.innerHTML = `<h3>${title}</h3>${fields}<button class="primary">Salvar</button>${btn("close", "Cancelar", "", "plain")}`;
    dialog.showModal();
    if (a === "rename") form.elements.player.select();
    return;
  }
  const prompts = {
    restart: "Reiniciar o turno e desfazer seus acertos?",
    reset: "Apagar todos os jogadores, palavras e placar?",
    back: state.phase === "end"
      ? "Voltar à sala e limpar o resultado? Os times e as palavras ficam."
      : "Encerrar a partida e zerar o placar? Os times e palavras ficam.",
    remove: "Remover jogador e suas palavras?",
    transfer:
      "Passar o controle do jogo para " +
      state.players.find((p) => p.id === id)?.name +
      "?",
  };
  if (!prompts[a] || confirm(prompts[a])) sync(a, id);
};
document.onsubmit = (e) => {
  e.preventDefault();
  const data = new FormData(e.target);
  if (e.target.id === "join") return sync("join", "", data.get("player"));
  const mode = e.target.dataset.mode;
  if (mode === "write") return sync("words", editing, data.getAll("word"));
  if (mode === "resume") {
    if (!state.resumeByName) sync("resume", "", data.get("code"));
    return;
  }
  sync(mode, editing, data.get("player"));
};
let orderDrag;
document.addEventListener("pointerdown", (e) => {
  const grip = e.target.closest(".order-grip");
  if (!grip || !e.isPrimary || e.button !== 0) return;
  const row = grip.closest("[data-order-player]");
  orderDrag = { pointer: e.pointerId, row, destination: null };
  grip.setPointerCapture(e.pointerId);
  row.classList.add("order-dragging");
});
document.addEventListener("pointermove", (e) => {
  if (orderDrag?.pointer !== e.pointerId) return;
  const row = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-order-player]");
  orderDrag.destination?.classList.remove("order-drop");
  orderDrag.destination =
    row && row !== orderDrag.row && row.parentElement === orderDrag.row.parentElement
      ? row
      : null;
  orderDrag.destination?.classList.add("order-drop");
});
function finishOrderDrag(e) {
  if (orderDrag?.pointer !== e.pointerId) return;
  const { row, destination } = orderDrag;
  orderDrag = null;
  row.classList.remove("order-dragging");
  destination?.classList.remove("order-drop");
  if (e.type === "pointerup" && row.isConnected && destination?.isConnected)
    sync("reorder", row.dataset.orderPlayer, destination.dataset.orderPlayer);
}
document.addEventListener("pointerup", finishOrderDrag);
document.addEventListener("pointercancel", finishOrderDrag);
document.addEventListener("lostpointercapture", finishOrderDrag);
document.onchange = (e) => {
  const { value, dataset, id } = e.target;
  if (id === "speaker") return sync("pick", value);
  if (id === "follow-order") return sync("follow-order", "", e.target.checked);
  if (id === "network") {
    network = Number(value);
    render();
  }
  if (dataset.option) {
    if (
      dataset.option === "limit" &&
      Number(value) < state.limit &&
      !confirm("Descartar palavras acima do novo limite?")
    )
      return render();
    sync(dataset.option, "", Number(value));
  }
};
async function poll() {
  await sync();
  setTimeout(poll, 800);
}
poll();
setInterval(clock, 100);
