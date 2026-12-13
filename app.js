const $ = (q) => document.querySelector(q);
const panel = location.pathname === "/painel";
const dialog = $("dialog");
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
  busy = false,
  sequence = 0,
  network = 0,
  toast,
  editing,
  editingLimit;
function alertUser(msg) {
  if (dialog.open) {
    dialog.append($("aside"));
  } else document.body.append($("aside"));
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
    state = data;
    const self = state.players.find((p) => p.id === state.me);
    const status = $("#status");
    if (self && !state.admin) {
      if (!status.querySelector("button"))
        status.innerHTML =
          '<button type="button" aria-label="Editar meu nome" data-action="rename"><span></span> ✎</button>';
      status.querySelector("span").textContent =
        (state.host ? "★ " : "") + self.name;
      status.querySelector("button").title = state.host
        ? "Anfitrião · Editar nome"
        : "Editar nome";
    } else status.textContent = state.admin ? "Painel" : "Sala local";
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
  } catch {
    if (seq === sequence) $("#status").textContent = "Reconectando…";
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
function playerRow(p) {
  const { admin, host, hostId, me, phase, limit } = state;
  const lobby = phase === "lobby";
  const actions = [];
  if (admin) actions.push(btn("issue", "Gerar código", p.id));
  if (host && p.shared) actions.push(btn("rename", "Editar nome", p.id));
  if (host || admin) {
    if (lobby) actions.push(btn("swap", "Trocar time", p.id));
    if (!p.shared && p.id !== hostId)
      actions.push(btn("transfer", "Tornar anfitrião", p.id));
    if (lobby) actions.push(btn("remove", "Remover", p.id, "danger"));
  }
  const name = esc(p.name);
  return `<article><div class="player">
 <div>${p.id === hostId ? '<em aria-label="Anfitrião">★</em> ' : ""}${name}${me === p.id ? " <span>(você)</span>" : ""}</div>
 ${lobby ? `<span class="${p.count === limit ? "done" : ""}">${p.count === limit ? "✓" : p.count + "/" + limit}</span>` : ""}
 ${host && p.shared && lobby ? btn("write", p.count ? "Editar" : "Escrever", p.id) : ""}
 ${actions.length ? `<button type="button" class="more" aria-label="Opções de ${name}" aria-expanded="false" data-action="more" data-id="${p.id}">•••</button>` : ""}
 </div>${state.recovery?.id === p.id ? `<div class="pass" role="status">Código de retorno <b>${state.recovery.code}</b><span>Uso único · 2 min</span></div>` : ""}${actions.length ? `<div class="actions" hidden>${actions.join("")}</div>` : ""}</article>`;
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
  const { admin, host, words, limit, players } = state;
  const ready = players.filter((p) => p.count === limit).length;
  return `<div class="layout">${admin ? qr() : ""}<div class="column">
 <h2>${players.length ? players.length + " na sala" : "Monte os times"}</h2>
 ${!admin ? btn("write", (words.length === limit ? "✓ Editar palavras" : "Escrever palavras") + " · " + words.length + "/" + limit, "", words.length === limit ? "" : "primary") : ""}
 ${
   admin || host
     ? `<div class="row">${options("limit", "Palavras por pessoa", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])}${options("seconds", "Turno (s)", [15, 30, 45, 60, 90])}</div>
 <div class="row">${btn("shuffle", "Sortear times")}${host ? btn("guest", "+ Sem celular") : ""}</div>`
     : ""
 }
 ${!players.length ? "<p>O primeiro a entrar pelo celular será o anfitrião.</p>" : ""}
 ${roster()}
 ${players.length ? `<p class="progress">${ready} de ${players.length} prontos${teams.some((_, i) => players.filter((p) => p.team === i).length < 2) ? " · Mínimo de 2 por time" : ""}</p>` : ""}
 ${admin || host ? (host ? btn("start", "Começar partida →", "", "primary") : "") + btn("reset", "Limpar sala", "", "plain") : "Aguardando o anfitrião…"}</div></div>`;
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
    last,
    timedOut,
    players,
    speakerId,
  } = state;
  if (!host && !admin)
    return (
      '<div class="column"><h2>Já começou!</h2><p>Joguem no celular de ' +
      esc(players.find((p) => p.id === state.hostId)?.name) +
      ".</p></div>"
    );
  const end = phase === "end";
  const title =
    score[0] === score[1]
      ? "Empate!"
      : teams[Number(score[1] > score[0])] + " venceu!";
  let body = "";
  if (end) body = `<h1>${title}</h1>`;
  else if (admin) body = "<p>Partida no celular do anfitrião.</p>";
  else if (phase === "ready") {
    body = `<h2>${rounds[round]}</h2><p>${rules[round]}</p>
 <section class="team t${team}"><h3>Time ${teams[team]}</h3><label>Quem vai jogar?<select id="speaker">${players
   .filter((p) => p.team === team)
   .map(
     (p) =>
       `<option value="${p.id}" ${speakerId === p.id ? "selected" : ""}>${esc(p.name)}</option>`,
   )
   .join("")}</select></label></section>
 ${btn("go", "Começar · " + seconds + "s", "", "primary")}`;
  } else {
    const review = phase === "review";
    body = `<b class="t${team}">${esc(speaker)} · ${teams[team]} · +${hits}</b>
 ${review ? `<h2>${timedOut ? "Tempo!" : "Pote vazio!"}</h2>` : '<div class="timer"></div>'}
 ${
   word
     ? `<section class="card">${review ? "<small>ÚLTIMA PALAVRA</small>" : ""}<h2>${esc(word)}</h2></section>
 ${review ? btn("late", "✓ Contar última palavra") : btn("hit", "✓ Acertou", "", "primary big")}`
     : ""
 }
 ${review ? btn("next", left ? "Próximo jogador →" : round === 2 ? "Ver resultado →" : "Próxima rodada →", "", "primary") : ""}
 <div class="row">${hits ? btn("undo", "↶ Voltar") : ""}${btn("restart", "Reiniciar")}</div>
 ${hits ? "<p>Último · " + esc(last) + "</p>" : ""}`;
  }
  return `<div class="column match"><div class="score"><b class="t0">Azul</b><strong class="t0">${score[0]}</strong><span>×</span><strong class="t1">${score[1]}</strong><b class="t1">Vermelho</b></div>
 <small>${end ? "PLACAR FINAL" : `${phase === "ready" ? "Rodada " + (round + 1) + " de 3" : rounds[round]} · ${left} no pote`}</small>
 ${body}
 <details ${end || admin ? "open" : ""}><summary>Gerenciar partida</summary>${btn("back", "Voltar à sala")}${btn("reset", "Limpar sala", "", "plain")}${roster()}</details></div>`;
}
function toggleMenu(button) {
  const menu = button.closest("article").querySelector(".actions");
  menu.hidden = !menu.hidden;
  button.setAttribute("aria-expanded", String(!menu.hidden));
}
function render() {
  const openMenu = $('.more[aria-expanded="true"]')?.dataset.id;
  const managing = $("details")?.open;

  $("main").innerHTML =
    !state.me && !state.admin
      ? `<form id="join" class="column">
      <div class="welcome"><img src="/logo.svg" alt="Potinho tubarão" width="148" height="148"><h1>Pott<em>AISE!</em></h1></div>
      ${state.phase === "lobby" ? '<label>Seu nome<input required name="player" maxlength="22" placeholder="Nome ou apelido" autocomplete="off"></label><button class="primary">Entrar na sala →</button>' : "<p>Partida em andamento</p>"}
      ${btn("resume", "Já estou jogando", "", "return")}</form>`
      : state.phase === "lobby"
        ? lobby()
        : match();
  const button = openMenu && $(`.more[data-id="${openMenu}"]`);
  if (button) toggleMenu(button);
  if (managing && $("details")) $("details").open = true;
  clock();
}
function clock() {
  const timer = $(".timer");
  if (timer) {
    const n = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    timer.textContent = n + "s";
    timer.classList.toggle("urgent", n <= 5);
    if ($(".big")) $(".big").disabled = !n;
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
  if (a === "close") return dialog.close();
  if (["write", "guest", "rename", "resume"].includes(a)) {
    editing = id || "";
    editingLimit = state.limit;
    const player = state.players.find((p) => p.id === (id || state.me));
    const form = $("dialog form");
    form.dataset.mode = a;
    let title,
      fields,
      submit = "Salvar";
    if (a === "write") {
      title = id ? "Passe para " + esc(player.name) : "Suas palavras";
      fields = Array.from(
        { length: state.limit },
        (_, i) =>
          `<input name="word" required maxlength="50" autocomplete="off" placeholder="Palavra ${i + 1}" value="${id ? "" : esc(state.words[i] || "")}">`,
      ).join("");
    } else if (a === "resume") {
      title = "Voltar à sala";
      fields =
        '<p>No notebook, abra ••• ao lado do seu nome e escolha <b>Gerar código</b>.</p><input name="code" inputmode="numeric" required pattern="[0-9]{6}" maxlength="6" placeholder="Código de 6 dígitos" aria-label="Código de retorno">';
      submit = "Voltar ao jogo";
    } else {
      title = a === "guest" ? "Jogador sem celular" : "Editar nome";
      fields = `<input name="player" required maxlength="22" placeholder="Nome" aria-label="Nome" autocomplete="off" value="${a === "rename" ? esc(player.name) : ""}">`;
    }
    form.innerHTML = `<h3>${title}</h3>${fields}<button class="primary">${submit}</button>${btn("close", "Cancelar", "", "plain")}`;
    dialog.showModal();
    if (a === "rename") form.elements.player.select();
    return;
  }
  const prompts = {
    restart: "Reiniciar o turno e desfazer seus acertos?",
    reset: "Apagar todos os jogadores, palavras e placar?",
    back: "Encerrar a partida e zerar o placar? Os times e palavras ficam.",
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
  sync(mode, editing, data.get(mode === "resume" ? "code" : "player"));
};
document.onchange = (e) => {
  const { value, dataset, id } = e.target;
  if (id === "speaker") return sync("pick", value);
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
