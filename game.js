const { randomUUID } = require("node:crypto");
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
  host = null;
  limit = 5;
  seconds = 45;
  followTeamOrder = false;
  phase = "lobby";
  revision = 0;
  team = 0;
  round = 0;
  score = [0, 0];
  next = [0, 0];
  deck = [];
  history = [];
  turns = [];
  lastTurnWord = null;
  timedOut = false;
  get speaker() {
    return this.players.filter((p) => p.team === this.team)[
      this.next[this.team]
    ];
  }
  refill() {
    this.deck = shuffle(this.players.flatMap((p) => p.words));
  }
  avoidRepeating(word) {
    if (this.deck.length > 1 && this.deck[0] === word) {
      [this.deck[0], this.deck[1]] = [this.deck[1], this.deck[0]];
    }
  }
  advance() {
    const hasOpenWord = this.phase === "play" || (this.timedOut && !this.late);
    this.lastTurnWord = hasOpenWord ? this.deck[0] : this.history.at(-1);
    this.turns.push({
      round: this.round,
      team: this.team,
      playerId: this.speaker.id,
      hits: this.history.length,
    });
    const size = this.players.filter((p) => p.team === this.team).length;
    this.next[this.team] = (this.next[this.team] + 1) % size;
    this.team = 1 - this.team;
    if (!this.deck.length) {
      this.phase = this.round === 2 ? "end" : "round-summary";
    } else {
      this.phase = "ready";
      shuffle(this.deck);
      this.avoidRepeating(this.lastTurnWord);
    }
    this.history = [];
    this.timedOut = false;
    this.revision++;
  }
  roundStats() {
    return Array.from({ length: this.round + 1 }, (_, round) => {
      const rows = this.players.map(({ id, name, team }) => ({
        id, name, team, hits: 0, turns: 0,
      }));
      const byId = new Map(rows.map((row) => [row.id, row]));
      const scores = [0, 0];
      for (const turn of this.turns) {
        if (turn.round !== round) continue;
        const row = byId.get(turn.playerId);
        row.hits += turn.hits;
        row.turns++;
        scores[turn.team] += turn.hits;
      }
      return { scores, players: rows };
    });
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
      resumeByName: true,
      roundStatsEnabled: true,
      passTurnEnabled: true,
      followTeamOrder: this.followTeamOrder,
      host,
      me: me?.id,
      hostId: this.host,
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
      stats:
        (me || admin) && ["round-summary", "end"].includes(phase)
          ? this.roundStats()
          : undefined,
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
    if (action === "resume") {
      check(!me && !admin && target, "Escolha um jogador que esteja na sala.");
      target.token = token;
      target.shared = false;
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
    check(
      host || admin || (action === "swap" && me && target === me),
      "Só o anfitrião ou o notebook pode fazer isso.",
    );
    if (action === "follow-order" || action === "reorder") {
      check((lobby || this.phase === "ready") && revision === this.revision);
      if (action === "follow-order") {
        check(typeof value === "boolean");
        this.followTeamOrder = value;
      } else {
        const destination = this.players.find((p) => p.id === value);
        check(target && destination && target !== destination && target.team === destination.team);
        const group = this.players.filter((p) => p.team === target.team);
        const from = group.indexOf(target);
        const to = group.indexOf(destination);
        group.splice(from, 1);
        group.splice(to, 0, target);
        let index = 0;
        this.players = this.players.map((p) =>
          p.team === target.team ? group[index++] : p,
        );
      }
      this.revision++;
      return;
    }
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
      this.turns = [];
      this.lastTurnWord = null;
      this.late = false;
      this.timedOut = false;
      this.revision++;
      return;
    }
    if (
      ["go", "hit", "undo", "restart", "next", "next-round", "pick", "late", "pass"].includes(action)
    ) {
      check(host && revision === this.revision);
      const playing = this.phase === "play";
      const review = this.phase === "review";
      switch (action) {
        case "pick":
          check(
            !this.followTeamOrder &&
              this.phase === "ready" &&
              target &&
              target.team === this.team,
          );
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
        case "pass":
          check(playing);
          this.advance();
          break;
        case "next-round":
          check(this.phase === "round-summary");
          this.round++;
          this.refill();
          this.avoidRepeating(this.lastTurnWord);
          this.phase = "ready";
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
        this.turns = [];
        this.lastTurnWord = null;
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
