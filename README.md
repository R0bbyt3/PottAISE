<p align="center"><img src="logo.svg" width="105" alt="Mascote do PottAISE!, um potinho com barbatana"></p>
<h1 align="center">PottAISE!</h1>
<p align="center"><strong>4 ou mais pessoas · 2 times · 3 rodadas · 1 celular durante a partida</strong></p>

O **PottAISE!** é uma ferramenta que simula o pote de palavras do **África**, um jogo presencial de adivinhação. Aqui no AISE, quando jogamos África, chamamos a partida de **AfricAISE**!

Cada pessoa envia suas palavras secretas pelo celular. O PottAISE! embaralha as palavras, controla o tempo e registra os pontos. Os times Azul e Vermelho tentam acertar as mesmas palavras três vezes, com uma regra diferente a cada rodada.

| Rodada | Como dar a pista | Se a palavra for **bicicleta** |
| --- | --- | --- |
| 1 · Descrição | Explique sem dizer a palavra nem seus sinônimos. | “Tem duas rodas e você pedala para andar.” |
| 2 · Uma palavra | Diga uma única palavra. | “Pedal.” |
| 3 · Mímica | Use só gestos, sem fazer sons. | Segure um guidão imaginário e pedale. |

**Cada acerto vale um ponto.** O turno é a vez de uma pessoa dar pistas. Os times alternam turnos até esvaziar o pote. Aí termina a rodada e as palavras voltam embaralhadas. Vence quem somar mais pontos após a mímica.

[Instalação](#instalação) · [Sala e times](#sala-e-times) · [Como jogar](#como-jogar) · [Resultados](#resultados) · [Ajuda](#ajuda)

## Instalação

Você precisa de um notebook com [Node.js](https://nodejs.org/pt) 20 ou superior e pelo menos um celular na mesma rede Wi-Fi. Todos jogam pelo navegador. A primeira instalação das dependências precisa de internet.

1. [Baixe o projeto em ZIP](https://github.com/R0bbyt3/PottAISE/archive/refs/heads/main.zip) e extraia a pasta.
2. No **Windows**, abra `Iniciar.bat`. No **Linux ou macOS**, abra o terminal na pasta extraída e execute `sh Iniciar.command`.
3. Deixe o terminal aberto. Se o painel não aparecer, abra [127.0.0.1:3456/painel](http://127.0.0.1:3456/painel) no notebook.

<details>
<summary>Instalar pelo terminal com Git</summary>

```bash
git clone https://github.com/R0bbyt3/PottAISE.git
cd PottAISE
npm ci
npm start
```

Nas próximas partidas, rode `npm start` na pasta do projeto.

</details>

![Painel do notebook com QR Code, configurações e times](docs/painel.png)

> Escaneie o QR Code que aparece no **seu notebook**. A imagem acima é um exemplo.

## Sala e times

1. **Entre pelo celular.** Escaneie o QR Code, digite seu nome e toque em **Entrar na sala**. A primeira pessoa a entrar vira anfitriã e recebe uma estrela ★.
2. **Configure a partida.** O anfitrião ou quem estiver no painel pode ajustar a quantidade de palavras por pessoa (1 a 10) e o tempo do turno (15, 30, 45, 60 ou 90 segundos). O padrão é **5 palavras e 45 segundos**.
3. **Encham o pote.** Todos podem tocar em **Escrever palavras** ao mesmo tempo e salvar suas listas em segredo. O PottAISE! indica qual palavra trocar se houver repetição, inclusive entre “café” e “CAFE”.
4. **Formem os times.** Cada pessoa pode tocar em **Trocar de time**. O anfitrião também pode usar **Sortear times** ou **••• → Trocar time**. São necessárias pelo menos duas pessoas de cada lado.
5. Quando todos estiverem prontos, o anfitrião toca em **Começar partida**. A partir daí, basta passar o celular dele para quem vai dar as pistas.

<p align="center">
  <img src="docs/entrada.png" width="31%" alt="Entrada com nome ou apelido">
  <img src="docs/palavras.png" width="31%" alt="Lista de palavras secretas">
  <img src="docs/sala.png" width="31%" alt="Sala do anfitrião com times, ordem e jogadores prontos">
</p>

**Só tem um celular?** O anfitrião usa **+ Sem celular** para cadastrar cada pessoa. Depois, toca em **Escrever** ao lado do nome e passa o aparelho para ela preencher a lista.

**Quem joga primeiro?** O Azul começa. Com **Seguir a ordem do time** ativado, o PottAISE! escolhe a próxima pessoa da lista. Arraste os nomes pela alça ⠿ ou use **••• → Subir na ordem / Descer na ordem**. Com a opção desligada, dá para escolher o nome em **Vez de** antes de cada turno.

## Como jogar

| Antes do turno | Durante o turno | Quando o tempo acaba |
| :---: | :---: | :---: |
| <img src="docs/turno.png" width="245" alt="Regra da rodada e jogador da vez"> | <img src="docs/jogo.png" width="245" alt="Palavra secreta e cronômetro"> | <img src="docs/tempo.png" width="245" alt="Fim do turno com a última palavra oculta"> |
| Confira a regra e passe o celular. Quem dá as pistas toca em **Começar**. | Só quem dá pistas vê a tela. Toque em **Acertou** para somar um ponto e avançar. | Confira o último acerto e toque em **Próximo jogador** para trocar de time. |

- **Passar turno** encerra a vez imediatamente e mantém os pontos conquistados. A palavra em aberto continua no pote.
- **Voltar** desfaz o último acerto e recupera a palavra. **Reiniciar** desfaz todos os acertos do turno e volta à escolha de jogador.
- **Revelar última palavra** permite conferir a resposta em segredo. Se o time acertou antes do fim, mas faltou registrar, toque em **Contar última palavra**.

## Resultados

Quando o pote esvaziar, toque em **Ver resumo da rodada** e depois em **Próxima rodada**. Ao terminar a mímica, toque em **Ver resultado**.

<p align="center">
  <img src="docs/resumo.png" width="31%" alt="Resumo da primeira rodada">
  <img src="docs/resultado.png" width="31%" alt="Resultado final por time e rodada">
  <img src="docs/jogadores.png" width="31%" alt="Acertos e turnos de cada jogador">
</p>

Na partida acima, quatro pessoas escreveram cinco palavras cada. Foram 20 pontos por rodada e 60 no total. O Azul recuperou os dois pontos de diferença na mímica e empatou em 30 a 30.

**Por time** mostra a pontuação de cada equipe. **Por jogador** mostra quantos turnos cada pessoa conduziu e quantas palavras o time acertou enquanto ela dava as pistas.

## Ajuda

<details>
<summary>Como editar meu nome ou voltar à partida?</summary>

Na sala, toque no lápis ao lado do seu nome. Para participantes sem celular, o anfitrião usa **••• → Editar nome**.

No mesmo navegador, reabra o endereço da sala com os cookies ativos. Em outro aparelho, toque em **Já estou jogando** e escolha seu nome. A vaga passa para o novo aparelho com o mesmo time, palavras e função de anfitrião. Como a seleção é feita pelo nome, compartilhe o acesso apenas com o grupo.

<p align="center">
  <img src="docs/nome.png" width="32%" alt="Edição do nome">
  <img src="docs/retorno.png" width="32%" alt="Escolha do nome para retomar a vaga">
</p>

</details>

<details>
<summary>O celular não conecta ou o anfitrião ficou sem bateria</summary>

Confira se todos estão na mesma rede. Se houver vários endereços no painel, escolha o IP do Wi-Fi do notebook e digite o endereço abaixo do QR Code no navegador do celular. Redes de convidados podem bloquear a comunicação entre aparelhos.

Para passar o controle a outro participante conectado, abra **••• → Tornar anfitrião** no painel. No celular do anfitrião, essa opção também fica em **Gerenciar partida**.

</details>

<details>
<summary>Como jogar de novo ou limpar a sala?</summary>

**Voltar à sala** zera o resultado e conserva os times e as palavras. Na sala de espera, **••• → Remover** exclui um cadastro extra. **Limpar sala** apaga tudo. A sala fica na memória do notebook e também é apagada ao encerrar o servidor.

</details>

<details>
<summary>Como o projeto funciona?</summary>

- [server.js](server.js) serve o painel, gera o QR Code e recebe as ações dos celulares pela rede local.
- [game.js](game.js) controla jogadores, palavras, ordem dos turnos, pontuação e estatísticas.
- [index.html](index.html), [app.js](app.js) e [style.css](style.css) compõem a interface do navegador.
- [game.test.js](game.test.js) reúne os testes das regras. Execute com `npm test`.

</details>
