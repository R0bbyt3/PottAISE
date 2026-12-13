const $ = (q) => document.querySelector(q);
const panel = location.pathname === "/painel";
const dialog = $("dialog");
const teams = ["Azul", "Vermelho"];
const rounds = ["Descrição", "Uma palavra", "Mímica"];
const rules = [
  "Explique sem dizer a palavra ou sinônimos.",
  "Dê uma única palavra como pista.",
  "Use só gestos, sem emitir sons.",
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
      dialog.close();
      $("aside").hidden = true;
    }
    state = data;
    $("#status").textContent = state.admin
      ? "Painel do notebook"
      : state.host
        ? "★ Você é anfitrião"
        : state.me
          ? state.players.find((p) => p.id === state.me).name
          : "Sala local";
    deadline = Date.now() + state.remaining;
    const next = JSON.stringify({ ...data, remaining: 0 });
    if (snapshot !== next) {
      snapshot = next;
      if (
        dialog.open &&
        (state.phase !== "lobby" ||
          editingLimit !== state.limit ||
          !state.me ||
          (editing && !state.host))
      )
        dialog.close();
      if (state.me || panel || !$("#join")) render();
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
  return `<section class="poster"><small>01 / ENTRADA</small><h1>ENTRE NO<br>POTE!</h1><img width="240" height="240" src="/qr/${network}" alt="QR Code da sala"><p>Na mesma rede Wi-Fi, escaneie o código com o celular.</p>${links.length > 1 ? '<select aria-label="Endereço da rede" id="network">' + links.map((l, i) => `<option ${i === network ? "selected" : ""} value="${i}">${l}</option>`).join("") + "</select>" : esc(links[0])}</section>`;
}
function roster() {
  const { players, limit, admin, host, hostId, me, phase } = state;
  const manage = admin || host;
  const lobby = phase === "lobby";
  return teams
    .map((t, i) => {
      const group = players.filter((p) => p.team === i);
      return `<section class="team t${i}"><h3>${t} <span>· ${group.length}</span></h3>${
        group
          .map(
            (
              p,
            ) => `<article><div><b>${esc(p.name)}</b> ${me === p.id ? "(você)" : ""} ${p.id === hostId ? "<em>★ Anfitrião</em>" : p.shared ? " · compartilhado" : ""}</div>
 ${lobby ? "<span>" + p.count + "/" + limit + " palavras</span>" : ""}
 ${manage ? '<div class="actions">' + (host && p.shared && lobby ? btn("write", "Escrever", p.id) : "") + (lobby ? btn("swap", "Trocar time", p.id) : "") + (!p.shared && hostId !== p.id ? btn("transfer", "Tornar anfitrião", p.id) : "") + (lobby ? btn("remove", "Remover", p.id) : "") + "</div>" : ""}</article>`,
          )
          .join("") || "<p>Aguardando jogadores…</p>"
      }</section>`;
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
 <small>SALA DE ESPERA</small><h2>${players.length ? players.length + " na sala" : "Monte os times"}</h2>
 ${!admin ? `<section><h3>Seu pote · ${words.length}/${limit}</h3><p>${words.length === limit ? "Tudo certo! Suas palavras estão guardadas." : "Só você vê o que escrever."}</p>${btn("write", words.length ? "Editar palavras" : "Escrever palavras", "", "primary")}</section>` : ""}
 ${
   admin || host
     ? `<div class="row">${options("limit", "Palavras por pessoa", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])}${options("seconds", "Segundos por turno", [15, 30, 45, 60, 90])}</div>
 <div class="row">${btn("shuffle", "Sortear times")}${host ? btn("guest", "+ Sem celular") : ""}</div>`
     : ""
 }
 ${!players.length ? "<p>O primeiro a entrar pelo celular será o anfitrião.</p>" : ""}
 ${roster()}
 <p>${ready} de ${players.length} com palavras prontas · Mínimo de 2 por time</p>
 ${admin || host ? (host ? btn("start", "Começar partida →", "", "primary") : "") + btn("reset", "Limpar sala", "", "plain") : "Aguarde o anfitrião começar."}</div></div>`;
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
      '<div class="column"><h2>Já começou!</h2><p>Pode guardar o celular. A partida segue no aparelho de ' +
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
 ${hits ? "<p>Último acerto · " + esc(last) + "</p>" : ""}`;
  }
  return `<div class="column match"><div class="score"><b class="t0">Azul ${score[0]}</b><span>×</span><b class="t1">${score[1]} Vermelho</b></div>
 <small>${end ? "PLACAR FINAL" : `0${round + 1} / 03 · ${rounds[round]} · ${left} no pote`}</small>
 ${body}
 <details ${end || admin ? "open" : ""}><summary>Gerenciar partida</summary>${btn("back", "Voltar à sala")}${btn("reset", "Limpar sala", "", "plain")}${roster()}</details></div>`;
}
function render() {
  $("main").innerHTML =
    !state.me && !state.admin
      ? `<form id="join" class="column"><small>JOGO DE PALAVRAS</small><h1>BORA<br><em>JOGAR?</em></h1><label>Seu nome<input required name="player" maxlength="22" placeholder="Como te chamam?" autocomplete="off"></label><button class="primary">Entrar na sala →</button><p>Use o mesmo Wi-Fi do notebook.</p></form>`
      : state.phase === "lobby"
        ? lobby()
        : match();
  clock();
}
function clock() {
  const timer = $(".timer");
  if (timer) {
    const n = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    timer.textContent = n + "s";
    if ($(".big")) $(".big").disabled = !n;
  }
}
document.onclick = (e) => {
  const a = e.target.dataset.action;
  if (!a) return;
  const id = e.target.dataset.id;
  if (a === "close") return dialog.close();
  if (a === "write" || a === "guest") {
    editing = id;
    editingLimit = state.limit;
    $("dialog form").innerHTML =
      `<h3>${a === "guest" ? "Jogador sem celular" : id ? "Passe para " + esc(state.players.find((p) => p.id === id).name) : "Suas palavras"}</h3>
 ${a === "guest" ? '<input name="player" required maxlength="22" placeholder="Nome">' : Array.from({ length: state.limit }, (_, i) => `<input name="word" required maxlength="50" autocomplete="off" placeholder="Palavra ${i + 1}" value="${id ? "" : esc(state.words[i] || "")}">`).join("")}
 <button class="primary">Salvar</button>${btn("close", "Cancelar", "", "plain")}`;
    dialog.showModal();
    return;
  }
  const prompts = {
    restart: "Desfazer os acertos deste turno e voltar à escolha de jogador?",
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
  if (data.has("player"))
    sync(e.target.id === "join" ? "join" : "guest", "", data.get("player"));
  else sync("words", editing, data.getAll("word"));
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
