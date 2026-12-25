// As 4 vozes em inglês usam o mesmo modelo Paradee
var VOZES = [
  ["paradee-af_heart", "Heart (EUA, feminina)"],
  ["paradee-am_puck", "Puck (EUA, masculina)"],
  ["paradee-bf_isabella", "Isabella (Reino Unido, feminina)"],
  ["paradee-bm_fable", "Fable (Reino Unido, masculina)"],
];
// ordem em que o modelo numera as vozes
var VOZES_PARADEE = ["af_heart", "bf_isabella", "am_puck", "bm_fable"];
var PARADEE = "https://huggingface.co/sahilmahendrakar/Paradee-8M-v1.3/resolve/v1.3/";
var MODELO_VOZ = PARADEE + "onnx/paradee_int8.onnx";
var amostraDe = (id) => `${PARADEE}samples/${id.slice(8)}_1_paradee.wav`;
var CACHE = "vozes";

// Modelos de pronúncia (variantes do Whisper em inglês): tamanho do download e formato da rede.
// camadas e cabecas são as do decodificador.
var ARQUIVOS_PRON = ["onnx/encoder_model_quantized.onnx", "onnx/decoder_model_merged_quantized.onnx", "vocab.json"];
var MODELOS_PRON = [
  { id: "tiny.en", nome: "Whisper tiny.en", mb: 42, camadas: 4, cabecas: 6,
    base: "https://huggingface.co/onnx-community/whisper-tiny.en/resolve/main/" },
  { id: "base.en", nome: "Whisper base.en", mb: 78, camadas: 6, cabecas: 8,
    base: "https://huggingface.co/onnx-community/whisper-base.en/resolve/main/" },
  { id: "distil-small.en", nome: "Distil-Whisper small.en", mb: 173, camadas: 4, cabecas: 12,
    base: "https://huggingface.co/distil-whisper/distil-small.en/resolve/main/" },
].map((m) => ({ ...m, arquivos: ARQUIVOS_PRON, dim: 64, inicio: [50257, 50362], fim: 50256 }));
var acharModelo = (id) => MODELOS_PRON.find((m) => m.id === id) || MODELOS_PRON[0];
var CACHE_PRON = "pronuncia";
