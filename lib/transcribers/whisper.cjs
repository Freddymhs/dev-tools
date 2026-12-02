'use strict';

const { execSync } = require('child_process');
const path = require('path');

const DEFAULT_OUTPUT_FORMAT = 'txt';
const DETECT_SCRIPT = path.join(__dirname, 'detect_lang.py');

const whisperBin = () => process.env.WHISPER_BIN || 'whisper';
const whisperModel = () => process.env.WHISPER_MODEL || 'small';
const outputFormat = () => process.env.WHISPER_OUTPUT_FORMAT || DEFAULT_OUTPUT_FORMAT;
const whisperLanguage = () => process.env.WHISPER_LANGUAGE || '';
const candidateLanguages = () => process.env.WHISPER_LANGUAGES || '';
const detectBin = () =>
  process.env.WHISPER_DETECT_BIN || `python3 "${DETECT_SCRIPT}"`;
// Sin esto, en tramos de silencio/ruido whisper se condiciona en su propia
// salida y entra en loop alucinando el mismo token ("I I I", "no no no") sobre
// todo el audio. Con False corta el loop: silencio -> vacío, voz -> texto real.
// No es destructivo (el audio entra completo); WHISPER_CONDITION_PREV=1 lo revierte.
const conditionOnPreviousText = () => process.env.WHISPER_CONDITION_PREV === '1';

const checkAvailable = () => {
  const bin = whisperBin();
  try {
    execSync(`which ${bin}`, { stdio: 'ignore' });
  } catch {
    return {
      ok: false,
      message: `${bin} no está instalado. Instalar con: pip install openai-whisper`,
    };
  }
  return { ok: true };
};

const describe = () => {
  const fixed = whisperLanguage();
  const candidates = candidateLanguages();
  const languageSuffix = fixed
    ? ` | Idioma: ${fixed}`
    : candidates
      ? ` | Idioma: auto-detect (${candidates})`
      : '';
  const antiLoopSuffix = conditionOnPreviousText() ? '' : ' | Anti-loop silencio: on';
  return `Modelo: ${whisperModel()} | Formato: ${outputFormat()}${languageSuffix}${antiLoopSuffix}`;
};

// Detecta el idioma restringido a WHISPER_LANGUAGES delegando en detect_lang.py.
const detectLanguage = (inputFile, candidates) => {
  const output = execSync(
    `${detectBin()} ${whisperModel()} "${inputFile}" ${candidates}`,
    { encoding: 'utf8' },
  );
  const lang = output.trim().split(/\s+/).pop();
  if (!lang) {
    throw new Error(
      `detección de idioma vacía para "${inputFile}" (candidatos: ${candidates})`,
    );
  }
  return lang;
};

// Idioma fijo (WHISPER_LANGUAGE) gana; si no, auto-detect entre WHISPER_LANGUAGES;
// si ninguno, deja que whisper autodetecte sin restricción (string vacío).
const resolveLanguage = (inputFile) => {
  const fixed = whisperLanguage();
  if (fixed) return fixed;
  const candidates = candidateLanguages();
  if (!candidates) return '';
  return detectLanguage(inputFile, candidates);
};

const transcribe = ({ inputFile, outputDir }) => {
  const language = resolveLanguage(inputFile);
  const languageFlag = language ? ` --language ${language}` : '';
  const conditionFlag = ` --condition_on_previous_text ${conditionOnPreviousText() ? 'True' : 'False'}`;
  execSync(
    `${whisperBin()} "${inputFile}" --model ${whisperModel()} --output_format ${outputFormat()}${languageFlag}${conditionFlag} --output_dir "${outputDir}"`,
    { stdio: 'inherit' },
  );
};

module.exports = { checkAvailable, transcribe, describe };
