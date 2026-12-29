# Nimbo Zen, o pet flutuante

O app se chama **Nimbo Zen**; o bichinho dentro dele é o **Nimbo**.

Um bichinho de nuvem que flutua sobre as outras janelas do Windows. Não tem cartão nem moldura: na tela aparece só ele.
Desenhado em Three.js com cara de desenho animado: sombra chapada em 3 tons, contorno escuro e borda branca de adesivo, sem brilho.

## Baixar e instalar

Só para **Windows 10 ou 11 (64 bits)**.

1. Na página do projeto no GitHub, abra **[Releases](https://github.com/n3pu/nimbo-zen/releases/latest)** e baixe o arquivo `NimboZen-<versão>-portable.exe`.
2. Coloque o arquivo onde quiser (por exemplo, numa pasta `Nimbo Zen` dentro de Documentos) e dê dois cliques. **Não precisa instalar**: o .exe é portátil.
3. Como o app não tem assinatura digital paga, o Windows pode mostrar **"O Windows protegeu o computador"** (SmartScreen). Clique em **Mais informações → Executar assim mesmo**. Isso aparece só na primeira vez.
4. O Nimbo aparece flutuando na tela e o ícone dele fica na **bandeja** (perto do relógio).

**Abrir junto com o Windows (opcional):** aperte `Win + R`, digite `shell:startup` e Enter. Na pasta que abrir, crie um atalho para o `.exe` (botão direito no .exe → *Mostrar mais opções* → *Criar atalho*, e arraste o atalho para lá).

**Atualizar:** baixe o .exe novo no Releases e use no lugar do antigo. O pet e os recordes continuam, porque ficam salvos fora do .exe.

**Desinstalar:** feche o app (bandeja → *Sair*) e apague o .exe e o atalho, se criou. Para apagar também o pet e os recordes, apague a pasta `%APPDATA%\Nimbo` (cole esse caminho na barra do Explorador de Arquivos).

## Privacidade

Tudo fica só no seu computador, na pasta `%APPDATA%\Nimbo\`:
- `pet.json`: o pet (nome, nível, atributos), o seu nome e os recordes dos jogos.
- `janela.json`: posição na tela, opacidade, a cidade escolhida e o último clima.

Nada disso fica na pasta do projeto, então não vai para o Git (o `.gitignore` também bloqueia esses arquivos, por garantia).
A única coisa que sai do computador é a consulta do clima ao [Open-Meteo](https://open-meteo.com): o nome da cidade, na busca, e as coordenadas dela. Não há conta, anúncio nem coleta de dados.

## Como usar

- Na primeira vez, o Nimbo **pergunta o seu nome** e passa a usá-lo nas falas. Depois pergunta **de que cor ele deve ser** e **a sua cidade**, para acompanhar o clima. Tudo isso dá para mudar no Caderninho.
- **Clique** no pet: carinho. **Arraste**: ele encaixa nas bordas e cantos, em qualquer monitor.
- **Clique direito**: abre a roda de opções, com Comer, Pegar estrelas cadentes, Salto Estelar, Raio Fofo, Dormir/Acordar, Banho de chuva, Caderninho, Opacidade e Esconder.
  - O anel roxo fininho mostra o XP até o próximo nível. Os 4 arcos coloridos mostram barriga, energia, alegria e limpeza.
  - A etiqueta no topo da roda mostra nome, nível e fase. Clicando nela, abre o Caderninho.
- Fora do pet, o clique **atravessa** a janela.
- **Ctrl+Alt+N** mostra ou esconde. O ícone na **bandeja** também abre o Caderninho, o Salto Estelar, o Raio Fofo e o "recomeçar pet".

## Crescimento

O XP vira **nível**, de 1 a **30, que é o máximo**, e o nível define a **fase**:

| Fase | Níveis | Visual |
|---|---|---|
| Gotinha | 1–4 | uma gota de chuva azulzinha e brilhante |
| Fiapinho | 5–9 | fiapo de nuvem comprido, com rabinho ao vento |
| Algodãozinho | 10–17 | nuvenzinha redonda de algodão, com pezinhos |
| Cúmulo Fofo | 18–29 | nuvem cheinha com arco-íris |
| Nuvem Sonhadora | 30 | a nuvem mais fofa, com arco-íris e uma estrela de estimação |

Para chegar ao nível L é preciso `15 × (L−1)^1,8` XP no total. Os primeiros níveis saem em minutos, e o nível 30 leva semanas de cuidado.
O XP vem de carinho (+1), comer ou banho (+3), estrelas cadentes (+4, mais 1 por estrela), Salto Estelar (+1 a cada 40 pontos, até 80), Raio Fofo (+1 a cada 30 pontos, até 80) e de estar bem cuidado (+1 por minuto, ou +1,5 com média acima de 80%).

## Cores

Dá para escolher a cor do Nimbo no começo (uma paleta aparece no balão; clicando, ele já experimenta a cor) ou depois no **Caderninho → Perfil**.
São 8 cores (Lilás, Céu, Menta, Rosinha, Pêssego, Limãozinho, Algodão e Tempestade) ou **Cor da fase**, em que ele muda de cor conforme cresce.
Logo abaixo da cor fica o **Brilho** (80% a 140%, padrão 100%): deixa o Nimbo mais claro ou mais escuro na tela, no Salto Estelar e nos retratos. Em 100%, a parte iluminada dele mostra a cor escolhida como ela é.
A cor vale em todo lugar onde ele aparece: na tela, no Salto Estelar, no Raio Fofo (em pixel) e nos retratos do Caderninho. Quando está triste, ele fica com um tom acinzentado da própria cor.

## Temporadas e skins

O nível vai de 1 a 30, com o mesmo XP fixo entre os níveis. **Depois do nível 30**, todo XP que ele ganha durante uma temporada vira **ponto da temporada**, e os pontos desbloqueiam skins em ordem.
Cada temporada tem **data de início e de fim**. O que for conquistado fica para sempre no guarda-roupa. **Vestir é opcional**: a skin conquistada fica guardada, e você escolhe no **Caderninho → Temporada** o que ele usa (Vestir, Tirar ou Tirar todas).

**Virada Estelar** (15/12/2026 a 15/01/2027), de fim de ano:

| Skin | Onde | Pontos |
|---|---|---|
| Óculos de estrelinha | rosto | 1350 |
| Gravatinha de gala | roupa | 3900 |
| Chapéu de festa (fica no lugar do gorrinho de frio) | cabeça | 6700 |
| Fogos de artifício | efeito em volta dele | 9500 |

As metas saem da duração da temporada: cerca de 350 pontos por dia, com a última skin em 85% da temporada. Quem cuida quase todo dia conquista tudo perto do fim, não na primeira semana.
As skins aparecem também no Salto Estelar e, em pixel, no Raio Fofo (os fogos estouram no céu do jogo).

## Sono

Acordado, a energia cai devagar (um pouco mais rápido de noite), e brincar ou jogar gasta um pouco.
Dormindo, ele recupera energia rápido (de vazio a cheio em uns 15 minutos) e acorda sozinho quando enche.

**Carinhas:** feliz quando a alegria está alta, triste (e acinzentado) só quando a alegria está baixa.
Com energia abaixo de 25% ele fica **ofegante**: olhinhos meio fechados, boquinha abrindo e fechando e baforadas de ar.
Enquanto dorme, ele não conversa: carinho e as opções da roda só mostram um balão de pensamento com o que ele está sonhando, e de vez em quando aparece um sonho novo.

## Clima

O Nimbo acompanha o tempo da sua cidade pelo [Open-Meteo](https://open-meteo.com) (gratuito, sem conta). A atualização é a cada 15 minutos, e só o nome da cidade e as coordenadas saem do computador.
- **Dia e noite** seguem o sol da cidade. De noite aparece a lua e ele cansa mais rápido.
- **Sol**, **sol com nuvens**, **nublado** e **chuva** aparecem desenhados ao lado dele. Na chuva, cai chuvinha dele e a limpeza sobe sozinha. No sol, a alegria cai mais devagar.
- A **temperatura em °C** aparece na roda e no Caderninho. Passando o mouse no desenho do clima (sol, lua ou nuvenzinhas), aparece a temperatura e o local. Com 16 °C ou menos ele põe um gorrinho, e com 31 °C ou mais fica suadinho.
- Sem cidade escolhida, ele usa só o relógio para dia e noite. Sem internet, usa o último clima conhecido (até 3 horas).

## Caderninho do Nimbo

É onde dá para entender o pet por inteiro:
- **Perfil:** nome do pet e de quem cuida, nível, barra de XP, humor, atributos e contadores (dias juntos, carinhos, lanches, banhos, partidas).
- **Crescimento:** as 5 fases com retrato 3D e quanto XP falta para cada uma. As fases distantes ficam escondidas.
- **Cuidados:** o que cada atributo significa e como cuidar.
- **Clima:** o tempo de agora, a busca da cidade e como o clima muda o pet.
- **Recordes:** os 10 melhores do Salto Estelar (pontos, estrelas, altura, quem jogou e data) os 10 melhores do Raio Fofo (pontos, asteroides, distância) e o recorde das estrelas cadentes (as estrelas também são 3D).

## Salto Estelar

Jogo original de subida: a nuvem quica de estrela em estrela rumo ao céu, que vai escurecendo até virar noite.
Depois de fechar o painel, a nuvem fica no chão seguindo o mouse de um lado para o outro, e **só salta no primeiro clique** (ou Espaço).
Durante o jogo ela acompanha o mouse o tempo todo: vira suavemente para o lado em que está indo, estica subindo, inclina caindo e, a cada 3 estrelas, dá um giro completo. A estrela tocada afunda girando até sumir.
Cada estrela seguida vale mais (10, 20, 30…), e a estrela-cometa rosa dobra os pontos. A partida acaba se ela **voltar ao chão** depois de saltar ou cair para fora da tela.
A pontuação vai para os recordes, e a partida deixa o pet mais alegre, um pouco cansado e com XP.

## Raio Fofo (batalha)

Jogo de batalha em pixel art 8 bits, numa faixa fina (cerca de 650x135 px) que abre logo acima da barra de tarefas, centralizada. Ela se arrasta pela alça listrada da esquerda e fecha no ✕ ou com Esc. A nuvem atravessa o céu da esquerda para a direita com um raio na mão:

- **Mouse dentro** do jogo: ela corre, sobe e desce seguindo o mouse, e a esteira de asteroides se aproxima.
- **Mouse fora**: tudo para e ela fica balançando, pronta para atacar.
- **Clique**: joga um raio. Asteroide pequeno leva 1 raio (10 pontos) e o grande leva 2 (25 pontos). A cada 5 acertos seguidos o multiplicador sobe, até x4; errar ou deixar passar zera.
- São 3 corações. Encostar num asteroide tira um, e a nuvem pisca um pouco sem levar dano.
- A velocidade e a quantidade de asteroides aumentam com a distância. Os sprites são desenhados no código. A nuvem tem a cor escolhida e as skins vestidas, e a Gotinha aparece como gota.

## Para desenvolver

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```powershell
git clone https://github.com/n3pu/nimbo-zen.git
cd nimbo-zen
npm install
npm start
```

Para gerar o `.exe` portátil na sua máquina (sai em `dist\NimboZen-<versão>-portable.exe`):

```powershell
npm run dist
```

### Publicar uma versão nova

O GitHub gera o .exe sozinho e coloca no Releases (workflow em `.github/workflows/release.yml`):

1. Suba o número em `"version"` no `package.json` (ex.: `1.0.1`), escreva as notas da versão em `docs/releases/v1.0.1.md` (viram o texto do Release) e faça o commit.
2. Crie e envie a tag com o mesmo número:

```powershell
git tag v1.0.1
```

```powershell
git push origin main --tags
```

3. Em alguns minutos o .exe aparece em **Releases**. Dá também para rodar o build sem publicar, pela aba **Actions → Release → Run workflow** (o .exe fica nos artefatos da execução).

### Estrutura

- `src/main.js`: janelas (pet, Caderninho, jogo), clique que atravessa, arrasto, encaixe, bandeja, atalho e persistência.
- `src/preload.js`: ponte segura entre as janelas e o processo principal.
- `src/nimbo3d.js`: o modelo, as animações e os retratos em Three.js (toon).
- `src/sdf.js`: gera as formas fofas (corpo, estrelas, sol, lua, gorro, nuvenzinhas) como uma superfície só, com união suave entre as bolhas. Assim o contorno segue a silhueta inteira e as partes ficam coladas.
- `src/growth.js`: níveis, fases e textos de explicação.
- `src/seasons.js`: cores e temporadas. Para criar uma temporada nova, acrescente um item em `SEASONS` com `start`, `end` e as recompensas; as metas de pontos saem sozinhas da duração. Cada skin nova precisa do desenho 3D em `nimbo3d.js` (`skins`) e do pixel em `batalha.js` (`SKIN_PIX`).
- `src/app.js`: pet, roda, falas, pergunta do nome e o minijogo das estrelas cadentes.
- `src/caderno.*`: o Caderninho. `src/jogo.*`: o Salto Estelar. `src/batalha.*`: o Raio Fofo.
- `src/vendor/`: cópia do Three.js. Depois de atualizar o pacote `three`, copie `three.module.js` e `three.core.js` de novo.

**Modo dev:** `npm run dev` abre o app com todas as skins de temporada liberadas, para testar. É só na memória: nada é gravado como conquista, e fora do modo dev o pet volta ao que ele conquistou de verdade. A bandeja e a aba Temporada avisam quando ele está ligado.

Para depurar, use `$env:NIMBO_DEBUG=1`. Para testar sem mexer no pet de verdade, use `$env:NIMBO_DATA="C:\alguma\pasta"`.
