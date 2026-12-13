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
