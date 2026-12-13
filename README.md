<p align="center"><img src="logo.svg" width="144" alt="Potinho com barbatana, dentinho e papel de palavras"></p>

# PottAISE!

**Um jogo de palavras presencial para dois times e pelo menos quatro pessoas.**

Como você faria seu time adivinhar “bicicleta” usando só gestos? No PottAISE!, vocês já terão encontrado essa palavra duas vezes antes de chegar à mímica. Primeiro vale descrever, depois só cabe uma palavra de pista. Na terceira rodada, é hora de lembrar das dicas e improvisar.

Cada pessoa escreve **5 palavras secretas** no celular. O jogo evita repetições, sorteia os times, controla os **45 segundos** de cada turno e soma os pontos. O notebook mostra o QR Code e mantém a sala no Wi-Fi. Durante a partida, **só o celular do anfitrião passa de mão em mão**.

[Instalação](#1-abrir-a-sala-no-notebook) · [Preparação](#2-montar-os-times-e-encher-o-pote) · [Regras](#3-jogar-as-três-rodadas) · [Ajuda](#se-algo-der-errado)

## 1. Abrir a sala no notebook

1. Instale o [Node.js](https://nodejs.org/pt) na versão LTS, 20 ou superior.
2. No GitHub, clique em **Code → Download ZIP** e extraia a pasta.
3. **No Windows**, abra `Iniciar.bat`. **No macOS ou Linux**, abra o terminal na pasta extraída e execute `sh Iniciar.command`.
4. Na primeira execução, aguarde a instalação das dependências. Essa etapa precisa de internet. Depois, basta a rede local.
5. Deixe o notebook ligado e o terminal aberto. Se o painel não abrir automaticamente, acesse [http://127.0.0.1:3456/painel](http://127.0.0.1:3456/painel) no notebook.

<details>
<summary>Prefere usar Git e o terminal?</summary>

```bash
git clone https://github.com/R0bbyt3/JoguinhoHype.git
cd JoguinhoHype
npm ci
npm start
```

Nas próximas partidas, execute apenas `npm start` na pasta do projeto. Para rodar os testes, use `npm test`.

</details>

![Painel do notebook com QR Code e configuração da sala](docs/painel.png)

> O QR Code da imagem é um exemplo. Escaneie o que aparecer no seu notebook.

## 2. Montar os times e encher o pote

1. Conecte os celulares ao mesmo Wi-Fi do notebook. Use uma rede de confiança.
2. Quem vai controlar a partida deve escanear o QR Code primeiro, digitar o nome e tocar em **Entrar na sala**. A primeira pessoa a entrar recebe a estrela de **Anfitrião**.
3. No celular do anfitrião, escolha quantas palavras cada pessoa envia e quanto dura cada turno. O padrão é de **5 palavras e 45 segundos**.
4. Os demais jogadores entram pelo mesmo QR Code. Todos podem tocar em **Escrever palavras** ao mesmo tempo. Preencham os campos em segredo e toquem em **Salvar**. Se alguém já enviou “café”, o jogo também recusa “CAFE” e indica qual campo trocar.
5. Confira os times **Azul** e **Vermelho**. Use **Sortear times** ou **••• → Trocar time** ao lado do nome. Cada lado precisa de pelo menos dois jogadores.
6. Quando todos tiverem enviado as palavras, toque em **Começar partida**. Os outros celulares já podem ser guardados.

<p align="center">
  <img src="docs/entrada.png" width="29%" alt="Entrada pelo celular com campo para o nome">
  <img src="docs/palavras.png" width="29%" alt="Cadastro das cinco palavras secretas">
  <img src="docs/sala.png" width="29%" alt="Configuração de tempo, jogadores e times no celular do anfitrião">
</p>

**Só tem um celular?** Entre como anfitrião e use **+ Sem celular** para cadastrar cada pessoa. Toque em **Escrever** ao lado do nome e passe o aparelho para ela preencher e salvar as palavras em segredo.

### Editar seu nome ou voltar à partida

- **Editar nome.** Toque no seu nome ao lado do lápis no topo da tela, edite e salve. Para quem entrou sem celular, o anfitrião pode usar **••• → Editar nome**.
- **Mesmo navegador.** Abra o mesmo endereço com os cookies ativos. Sua vaga é recuperada automaticamente enquanto a sala estiver aberta.
- **Outro aparelho ou navegador.** Na tela de entrada, toque em **Já estou jogando**. No notebook, abra **••• → Gerar código** ao lado do seu nome. Digite os seis dígitos no celular e toque em **Voltar ao jogo**.

O código vale por dois minutos e só pode ser usado uma vez. Ao gerar outro, o anterior expira. O novo aparelho assume a vaga e o antigo perde o acesso. Time, palavras, pontos e função de anfitrião são preservados.

<p align="center">
  <img src="docs/nome.png" width="33%" alt="Edição do nome com o nome atual selecionado">
  <img src="docs/retorno.png" width="33%" alt="Retorno à mesma vaga com o código gerado no notebook">
</p>

## 3. Jogar as três rodadas

Um **turno** é a vez de uma pessoa dar pistas ao seu time. Uma **rodada** reúne quantos turnos forem necessários para acertar todas as palavras do pote.

Imagine que a palavra na tela seja **bicicleta**.

| Rodada | O que pode fazer | Exemplo de pista |
| --- | --- | --- |
| 1 · Descrição | Explique sem dizer a palavra nem seus sinônimos. | “Tem duas rodas e você pedala para andar.” |
| 2 · Uma palavra | Diga uma única palavra como pista. | “Pedal.” |
| 3 · Mímica | Use gestos, sem falar nem fazer sons. | Finja segurar um guidão e pedalar. |

O grupo confere as pistas e decide se o acerto valeu. Cada acerto soma um ponto. Vence o time com mais pontos ao fim das três rodadas. No fim de cada rodada, o jogo embaralha novamente **as mesmas palavras**. Vale lembrar das pistas anteriores!

### Passo a passo de um turno

1. O Azul começa. Em **Quem vai jogar?**, confira o nome sugerido ou selecione outra pessoa do time da vez.
2. Passe o celular para essa pessoa. Só ela deve ver a tela. Quando estiver pronta, ela toca em **Começar**.
3. O time tenta adivinhar em voz alta. A cada acerto, quem dá as pistas toca em **Acertou**. O time ganha um ponto e a próxima palavra aparece imediatamente.
4. Marcou por engano? **Voltar** retira o ponto e traz a palavra de volta. **Reiniciar** desfaz todos os acertos daquele turno e volta à escolha do jogador.
5. Quando aparecer **Tempo!**, pare de dar pistas. Se o time acertou antes do fim e faltou tocar no botão, use **Contar última palavra**. Caso contrário, deixe a palavra no pote.
6. Toque em **Próximo jogador** e passe o celular ao outro time. O jogo sugere o próximo nome na rotação.
7. Quando o pote esvaziar, toque em **Próxima rodada**. Depois da mímica, toque em **Ver resultado** para conferir o placar final.

<p align="center">
  <img src="docs/turno.png" width="30%" alt="Escolha de quem dará as pistas pelo Azul">
  <img src="docs/jogo.png" width="30%" alt="Turno com cronômetro e botões Acertou, Voltar e Reiniciar">
  <img src="docs/tempo.png" width="30%" alt="Fim do tempo com opção de contar a última palavra antes de avançar">
</p>

**Exemplo de pontuação.** Com quatro pessoas e cinco palavras por pessoa, o pote tem 20 palavras. Ao fim das três rodadas, os dois times terão somado 60 pontos juntos. Se cada time fizer 30, a partida termina empatada.

## Se algo der errado

- **O celular não abre a sala.** Confira o Wi-Fi e digite no navegador do celular o endereço abaixo do QR Code. Se houver várias opções, selecione no painel o IP do Wi-Fi do notebook. Redes de convidados podem impedir a comunicação entre aparelhos.
- **O celular do anfitrião travou.** No painel do notebook, escolha outro jogador conectado e clique em **••• → Tornar anfitrião**. No celular, a mesma opção fica em **Gerenciar partida** durante o jogo.
- **Alguém entrou duas vezes.** Na sala de espera, use **••• → Remover** no cadastro extra. Durante a partida, **Voltar à sala** mantém os times e as palavras, mas reinicia o placar na próxima partida.
- **Querem começar do zero.** Use **Limpar sala**. Fechar o servidor também apaga os jogadores, as palavras e o placar. A sala fica apenas na memória do notebook.
