const test = require("node:test");
const assert = require("node:assert/strict");
const Game = require("./game");
function setup() {
  const g = new Game();
  const run = (action, id, value) =>
    g.act("a", false, { action, id, value, revision: g.revision });
  for (const token of "abcd")
    g.act(token, false, { action: "join", value: token });
  run("limit", null, 1);
  for (const token of "abcd")
    g.act(token, false, { action: "words", value: [token] });
  return { g, run };
}
test("Palavras privadas, duplicatas, controle e recuperação pelo painel", () => {
  const { g, run } = setup();
  assert.throws(() => run("words", null, [" B́ "]), /já está/);
  assert.throws(() => g.act("b", false, { action: "start" }));
  run("start");
  run("go");
  assert.equal(g.view("b", false).word, undefined);
  assert.equal(g.view("notebook", true).word, undefined);
  g.act("painel", true, { action: "transfer", id: g.players[1].id });
  assert.ok(g.view("b", false).word);
  assert.throws(() => run("hit"));
});
test("Escolha, acerto, desfazer, reiniciar e validar a última no tempo esgotado", () => {
  const { g, run } = setup();
  run("start");
  run("pick", g.players[2].id);
  assert.equal(g.speaker.name, "c");
  run("go");
  const word = g.deck[0];
  run("hit");
  run("undo");
  assert.equal(g.deck[0], word);
  run("hit");
  run("restart");
  assert.equal(g.score[0], 0);
  run("go");
  g.until = 0;
  g.tick();
  assert.equal(g.phase, "review");
  run("late");
  assert.throws(() => run("late"));
  run("undo");
  run("late");
  run("next");
  assert.equal(g.team, 1);
  assert.deepEqual(g.score, [1, 0]);
  assert.equal(g.deck.length, 3);
});
test("Passar o turno mantém os acertos e devolve a palavra ao pote", () => {
  const { g, run } = setup();
  run("start");
  assert.throws(() => run("pass"));
  run("go");
  run("hit");
  const skipped = g.deck[0];
  assert.throws(() =>
    g.act("b", false, { action: "pass", revision: g.revision }),
  );
  run("pass");
  assert.equal(g.phase, "ready");
  assert.equal(g.team, 1);
  assert.deepEqual(g.score, [1, 0]);
  assert.equal(g.turns[0].hits, 1);
  assert.ok(g.deck.includes(skipped));
  assert.notEqual(g.deck[0], skipped);
});
test("O próximo turno começa com outra palavra quando há opção", () => {
  const { g, run } = setup();
  run("start");
  run("go");
  const previousWord = g.deck[0];
  const remaining = g.deck.slice().sort();
  g.until = 0;
  g.tick();
  run("next");
  run("go");
  assert.notEqual(g.view("a", false).word, previousWord);
  assert.deepEqual(g.deck.slice().sort(), remaining);

  while (g.deck.length > 1) run("hit");
  const lastWord = g.deck[0];
  g.until = 0;
  g.tick();
  run("next");
  run("go");
  assert.equal(g.view("a", false).word, lastWord);
});
test("Três rodadas com as mesmas palavras e alternância de jogadores", () => {
  const { g, run } = setup();
  run("start");
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(g.deck.slice().sort(), [..."abcd"]);
    run("go");
    for (let j = 0; j < 4; j++) run("hit");
    run("next");
    const summary = g.view("b", false);
    assert.equal(summary.phase, i < 2 ? "round-summary" : "end");
    assert.equal(summary.stats.length, i + 1);
    assert.deepEqual(summary.stats[i].scores, i === 1 ? [0, 4] : [4, 0]);
    assert.equal(summary.stats[i].players.reduce((sum, p) => sum + p.hits, 0), 4);
    assert.equal(g.view("visitante", false).stats, undefined);
    assert.equal(summary.word, undefined);
    if (i < 2) {
      assert.throws(() => run("go"));
      assert.throws(() =>
        g.act("b", false, { action: "next-round", revision: g.revision }),
      );
      run("next-round");
    }
  }
  assert.equal(g.phase, "end");
  assert.deepEqual(g.score, [8, 4]);
});
test("Estatísticas atribuem apenas os acertos confirmados ao jogador do turno", () => {
  const { g, run } = setup();
  run("start");
  run("pick", g.players[2].id);
  run("go");
  run("hit");
  run("restart");
  run("go");
  run("hit");
  run("hit");
  run("undo");
  g.until = 0;
  g.tick();
  run("late");
  run("next");
  run("go");
  run("hit");
  run("hit");
  run("next");
  const [round] = g.view("painel", true).stats;
  assert.deepEqual(round.scores, [2, 2]);
  assert.deepEqual(
    round.players.map(({ name, hits, turns }) => [name, hits, turns]),
    [["a", 0, 0], ["b", 2, 1], ["c", 2, 1], ["d", 0, 0]],
  );
  run("back");
  assert.equal(g.view("a", false).stats, undefined);
  assert.deepEqual(g.turns, []);
});
test("Editar o nome preserva time, palavras e identidade", () => {
  const { g, run } = setup();
  const before = g.view("a", false);
  run("rename", null, "  Lu  ");
  const after = g.view("a", false);
  assert.equal(after.me, before.me);
  assert.equal(after.host, true);
  assert.equal(after.players[0].name, "Lu");
  assert.equal(after.players[0].team, before.players[0].team);
  assert.deepEqual(after.words, before.words);
  assert.throws(() => run("rename", null, " B́ "), /já está/);
  assert.throws(() => run("rename", null, "   "));
  assert.throws(() => run("rename", g.players[1].id, "Impostor"));
  run("guest", null, "Bia");
  run("rename", g.players.at(-1).id, "Beatriz");
  assert.equal(g.players.at(-1).name, "Beatriz");
});
test("Voltar pelo nome preserva o turno e troca a sessão da vaga", () => {
  const { g, run } = setup();
  const id = g.host;
  const resume = (token, playerId) =>
    g.act(token, false, { action: "resume", id: playerId });
  run("start");
  run("go");
  run("hit");
  const before = g.view("a", false);
  assert.throws(() => resume("b", id));
  assert.throws(() => resume("novo", "jogador-inexistente"));
  assert.throws(() => g.act("painel", true, { action: "resume", id }));
  resume("novo", id);
  const after = g.view("novo", false);
  assert.equal(after.me, id);
  assert.ok(after.host);
  assert.equal(after.players.length, 4);
  assert.equal(after.word, before.word);
  assert.deepEqual(after.score, before.score);
  assert.equal(g.view("a", false).word, undefined);
  assert.equal(g.view("a", false).me, undefined);
});
test("Anfitrião e painel definem a ordem sem misturar os times", () => {
  const { g, run } = setup();
  const [a, b, c, d] = g.players;
  const panel = (action, id, value) =>
    g.act("painel", true, { action, id, value, revision: g.revision });

  assert.throws(() =>
    g.act("b", false, { action: "reorder", id: a.id, value: c.id }),
  );
  assert.throws(() => panel("reorder", a.id, b.id));
  panel("reorder", c.id, a.id);
  run("follow-order", null, true);
  run("start");
  assert.equal(g.speaker, c);
  assert.throws(() => run("pick", a.id));
  run("go");
  assert.throws(() => panel("reorder", a.id, c.id));
  g.until = 0;
  g.tick();
  run("next");
  assert.equal(g.speaker, b);
  panel("follow-order", null, false);
  run("pick", d.id);
  assert.equal(g.speaker, d);
});
