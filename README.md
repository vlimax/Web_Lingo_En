# Leitor Guiado de Inglês

Extensão para Firefox que ajuda a praticar inglês em qualquer página: selecione um texto, ouça frase por frase e leia em voz alta para conferir o que o computador entendeu.

| Leitura | Ajustes |
|---|---|
| ![Painel de leitura](docs/leitura.png) | ![Ajustes](docs/ajustes.png) |

## Funcionalidades
- **Leitura guiada** com 4 vozes (EUA e Reino Unido), controle de velocidade e pausa por frase.
- **Prática de pronúncia** com Whisper (3 modelos à escolha): verde (reconhecida), amarelo (parecida) e vermelho (não identificada). Não é uma avaliação fonética.
- **Processamento no próprio aparelho:** o áudio e o texto não são enviados a servidores.
- Funciona no computador e tem botão próprio no Firefox para Android.

## Modelos de pronúncia
| Modelo | Download | Quando usar |
|---|---|---|
| Whisper tiny.en | 42 MB | Celular e computadores modestos |
| Whisper base.en | 78 MB | Equilíbrio entre precisão e velocidade |
| Distil-Whisper small.en | 173 MB | Mais precisão, em computador com folga de memória |

## Tecnologias
JavaScript puro, WebExtensions (Manifest V3), ONNX Runtime Web (WebAssembly), Paradee-8M (voz), Whisper e Distil-Whisper (reconhecimento) e eSpeak NG (fonemas). Sem etapa de build.

## Como testar
1. Baixe o código (botão **Code → Download ZIP**) e descompacte.
2. No Firefox, abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária** e escolha o `manifest.json`.
4. Abra uma página em inglês, clique no ícone da extensão, toque em ⚙︎ e baixe o modelo de voz (8,5 MB) e um de pronúncia.

A extensão temporária sai quando o Firefox é fechado.

## Como foi feito
Projeto low-code, desenvolvido com apoio de inteligência artificial para escrever o código. A organização dos arquivos está em [docs/ESTRUTURA.md](docs/ESTRUTURA.md).

## Privacidade
O áudio do microfone e o texto selecionado são processados no seu aparelho. Os modelos são baixados do Hugging Face. O microfone é pedido para o site em que o painel está aberto. O acesso a todos os sites serve para ler a seleção, inclusive dentro de quadros (iframes).

Para usar em abas privadas, ative a permissão nas configurações da extensão.

## Licença
GPL-3.0. Créditos e licenças de terceiros em [NOTICE](NOTICE).
