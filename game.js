const { randomUUID, randomInt } = require("node:crypto");
const clean = (s) =>
  String(s || "")
    .trim()
    .replace(/\s+/g, " ");
const key = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function check(ok, msg = "Ação indisponível. Atualize a página.") {
  if (!ok) throw Error(msg);
}
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
class Game {
  players = [];
  recovery = null;
  host = null;
  limit = 5;
  seconds = 45;
  phase = "lobby";
  revision = 0;
  team = 0;
  round = 0;
  score = [0, 0];
  next = [0, 0];
  deck = [];
  history = [];
  timedOut = false;
  get speaker() {
    return this.players.filter((p) => p.team === this.team)[
      this.next[this.team]
    ];
  }
  refill() {
    this.deck = shuffle(this.players.flatMap((p) => p.words));
  }
  advance() {
    const size = this.players.filter((p) => p.team === this.team).length;
    this.next[this.team] = (this.next[this.team] + 1) % size;
    this.team = 1 - this.team;
    this.phase = "ready";
    if (!this.deck.length) {
      if (this.round === 2) this.phase = "end";
      else {
        this.round++;
        this.refill();
      }
    }
    this.history = [];
    this.timedOut = false;
    this.revision++;
  }
  tick() {
    if (this.phase === "play" && Date.now() >= this.until) {
      this.phase = "review";
      this.timedOut = true;
      this.revision++;
    }
  }
  view(token, admin) {
    this.tick();
    const me = this.players.find((p) => p.token === token);
    const host = !!me && me.id === this.host;
    const { phase, limit, seconds, team, round, score, revision } = this;
    return {
      phase,
      limit,
      seconds,
      team,
      round,
      score,
      revision,
      admin,
      host,
      me: me?.id,
      hostId: this.host,
      recovery:
        admin && this.recovery?.expires > Date.now()
          ? this.recovery
          : undefined,
      players: this.players.map(({ id, name, team, words, shared }) => ({
        id,
        name,
        team,
        shared,
        count: words.length,
      })),
      words: phase === "lobby" ? me?.words : undefined,
      speaker: this.speaker?.name,
      speakerId: this.speaker?.id,
      left: this.deck.length,
      hits: this.history.length,
      late: this.late,
      timedOut: this.timedOut,
      last: host ? this.history.at(-1) : undefined,
      remaining: phase === "play" ? this.until - Date.now() : 0,
      word:
        host && !this.late && ["play", "review"].includes(phase)
          ? this.deck[0]
          : undefined,
    };
  }
  act(token, admin, { action, id, value, revision }) {
    this.tick();
    const me = this.players.find((p) => p.token === token);
    const host = !!me && me.id === this.host;
    const target = this.players.find((p) => p.id === id);
    const lobby = this.phase === "lobby";
    if (action === "issue") {
      check(admin && target);
      this.recovery = {
        id,
        code: String(randomInt(100000, 1000000)),
        expires: Date.now() + 120000,
      };
      return;
    }
    if (action === "resume") {
      const pass = this.recovery;
      const player = this.players.find((p) => p.id === pass?.id);
      check(
        !me &&
          !admin &&
          player &&
          pass.expires > Date.now() &&
          pass.code === clean(value),
        "Código inválido ou expirado.",
      );
      player.token = token;
      player.shared = false;
      this.recovery = null;
      return;
    }
    if (["join", "guest", "rename"].includes(action)) {
      const shared = action === "guest";
      const rename = action === "rename";
      const owner = id ? target : me;
      if (rename) check(owner && (owner === me || (host && owner.shared)));
      else check(lobby && (shared ? host : !me));
      const name = clean(value);
      check(name && name.length <= 22, "Use um nome de até 22 caracteres.");
      check(
        !this.players.some(
          (p) => (!rename || p !== owner) && key(p.name) === key(name),
        ),
        "Esse nome já está em uso.",
      );
      if (rename) {
        owner.name = name;
        return;
      }
      const team = Number(
        this.players.filter((p) => p.team === 0).length >
          this.players.length / 2,
      );
      const player = {
        name,
        team,
        shared,
        id: randomUUID(),
        token: shared ? randomUUID() : token,
        words: [],
      };
      this.players.push(player);
      this.host ??= player.id;
      return;
    }
    if (action === "words") {
      const player = id ? target : me;
      check(lobby && player && (player === me || (host && player.shared)));
      check(
        Array.isArray(value) && value.length === this.limit,
        "Confira a quantidade de palavras.",
      );
      const words = value.map(clean);
      const used = new Set(
        this.players
          .filter((p) => p !== player)
          .flatMap((p) => p.words.map(key)),
      );
      for (const [i, w] of words.entries()) {
        check(w && w.length <= 50, "Preencha todos os campos.");
        check(
          !used.has(key(w)),
          "A palavra " + (i + 1) + " já está no pote. Troque por outra.",
        );
        used.add(key(w));
      }
      player.words = words;
      return;
    }
    check(host || admin, "Só o anfitrião ou o notebook pode fazer isso.");
    if (action === "transfer") {
      check(target && !target.shared);
      this.host = id;
      this.revision++;
      return;
    }
    if (action === "reset") {
      Object.assign(this, new Game());
      return;
    }
    if (action === "back") {
      this.phase = "lobby";
      this.deck = [];
      this.history = [];
      this.late = false;
      this.timedOut = false;
      this.revision++;
      return;
    }
    if (
      ["go", "hit", "undo", "restart", "next", "pick", "late"].includes(action)
    ) {
      check(host && revision === this.revision);
      const playing = this.phase === "play";
      const review = this.phase === "review";
      switch (action) {
        case "pick":
          check(this.phase === "ready" && target && target.team === this.team);
          this.next[this.team] = this.players
            .filter((p) => p.team === this.team)
            .indexOf(target);
          break;
        case "restart":
          check(playing || review);
          this.score[this.team] -= this.history.length;
          this.deck = [...this.history, ...this.deck];
          this.history = [];
          this.timedOut = false;
          this.phase = "ready";
          break;
        case "go":
          check(this.phase === "ready");
          this.until = Date.now() + this.seconds * 1000;
          this.phase = "play";
          break;
        case "hit":
        case "late":
          check(
            action === "hit"
              ? playing
              : review && this.timedOut && this.deck.length && !this.late,
          );
          this.score[this.team]++;
          this.history.push(this.deck.shift());
          if (action === "late") this.late = true;
          if (!this.deck.length) this.phase = "review";
          break;
        case "undo":
          check((playing || review) && this.history.length);
          this.deck.unshift(this.history.pop());
          this.score[this.team]--;
          this.late = false;
          if (Date.now() < this.until && !this.timedOut) this.phase = "play";
          else this.timedOut = true;
          break;
        case "next":
          check(review);
          this.advance();
          break;
      }
      if (["restart", "next", "go"].includes(action)) this.late = false;
      this.revision++;
      return;
    }
    check(lobby);
    switch (action) {
      case "remove":
        check(target);
        this.players = this.players.filter((p) => p !== target);
        if (this.recovery?.id === id) this.recovery = null;
        if (id === this.host)
          this.host = this.players.find((p) => !p.shared)?.id ?? null;
        break;
      case "swap":
        check(target);
        target.team = 1 - target.team;
        break;
      case "shuffle":
        shuffle([...this.players]).forEach((p, i) => (p.team = i % 2));
        break;
      case "seconds":
        check([15, 30, 45, 60, 90].includes(value));
        this.seconds = value;
        break;
      case "limit":
        check(Number.isInteger(value) && value >= 1 && value <= 10);
        this.limit = value;
        for (const p of this.players) p.words = p.words.slice(0, value);
        break;
      case "start":
        check(host);
        check(
          this.host &&
            [0, 1].every(
              (t) => this.players.filter((p) => p.team === t).length >= 2,
            ),
          "Cada equipe precisa de pelo menos duas pessoas.",
        );
        check(
          this.players.every((p) => p.words.length === this.limit),
          "Ainda faltam palavras.",
        );
        this.score = [0, 0];
        this.next = [0, 0];
        this.team = 0;
        this.round = 0;
        this.refill();
        this.phase = "ready";
        this.revision++;
        break;
      default:
        check(false);
    }
  }
}
module.exports = Game;
