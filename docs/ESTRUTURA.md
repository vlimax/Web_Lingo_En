# Estrutura do projeto

## Como as partes conversam
```
Página web:  botao.js, vigia.js, leitor.js (painel)
                      │  mensagens
Fundo:       background.js  (download, áudio, pedidos)
                 │                      │
Workers:     tts-worker.js          asr-worker.js
             texto → voz            voz → texto
             (motor.js, misaki.js)  (asr.js)
```
Os workers fazem o trabalho pesado sem travar o resto.

## Arquivos
| Arquivo | Função |
|---|---|
| `manifest.json` | Identidade da extensão: nome, versão, permissões e o que carregar |
| `comum.js` | Configurações compartilhadas: vozes, lista dos modelos e seus endereços |
| `leitor.js` | Painel na página: botões, frases, gravação e cores das palavras |
| `botao.js` | Botão "Praticar" no Android |
| `vigia.js` | Percebe quando um texto é selecionado, inclusive em quadros |
| `background.js` | Coordena tudo: baixa os modelos, toca o áudio e responde ao painel |
| `tts-worker.js` | Recebe os pedidos de voz |
| `motor.js` | Transforma texto em áudio com o modelo Paradee |
| `misaki.js` | Ajusta os fonemas para o formato que o Paradee entende |
| `asr-worker.js` | Carrega o modelo de pronúncia escolhido e recebe os áudios gravados |
| `asr.js` | Transforma áudio em texto com o modelo escolhido |

## Pastas e documentos
| Item | Conteúdo |
|---|---|
| `lib/` | Componentes de terceiros: ONNX Runtime (`ort*`), eSpeak (`piper_phonemize*`) e o vocabulário da voz |
| `licenses/` | Textos das licenças de terceiros |
| `docs/` | Esta explicação e as imagens do README |
| `LICENSE` / `NOTICE` | Licença do projeto e créditos |
| `.gitignore` | Arquivos que o Git deve ignorar |

## Para adicionar outro Whisper
Acrescente uma linha em `MODELOS_PRON`, no `comum.js`, com o endereço, o tamanho e o número de camadas e cabeças do decodificador.

## Caminho de uma leitura
`leitor.js` divide o texto em frases → `background.js` pede o áudio → `motor.js` gera → `background.js` toca.

## Caminho da pronúncia
`leitor.js` grava → `background.js` prepara o áudio em 16 kHz → `asr.js` transcreve → `leitor.js` compara e pinta as palavras.
