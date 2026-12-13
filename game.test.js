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
test("Três rodadas com as mesmas palavras e alternância de jogadores", () => {
  const { g, run } = setup();
  run("start");
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(g.deck.slice().sort(), [..."abcd"]);
    run("go");
    for (let j = 0; j < 4; j++) run("hit");
    run("next");
  }
  assert.equal(g.phase, "end");
  assert.deepEqual(g.score, [8, 4]);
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
test("Retorno por código preserva o turno e revoga a sessão anterior", () => {
  const { g, run } = setup();
  const id = g.host;
  const issue = () => g.act("painel", true, { action: "issue", id });
  const resume = (token, value) =>
    g.act(token, false, { action: "resume", value });
  assert.throws(() => run("issue", id));
  issue();
  const expired = g.recovery.code;
  g.recovery.expires = 0;
  assert.throws(() => resume("novo", expired));
  run("start");
  run("go");
  run("hit");
  issue();
  const code = g.view("painel", true).recovery.code;
  const before = g.view("a", false);
  assert.equal(before.recovery, undefined);
  assert.throws(() => resume("b", code));
  assert.throws(() => resume("novo", "000000"));
  resume("novo", code);
  const after = g.view("novo", false);
  assert.equal(after.me, id);
  assert.ok(after.host);
  assert.equal(after.players.length, 4);
  assert.equal(after.word, before.word);
  assert.deepEqual(after.score, before.score);
  assert.equal(g.view("a", false).word, undefined);
  assert.throws(() => resume("outro", code));
});
