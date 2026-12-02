'use strict';

const DEFAULT_ENGINE = 'whisper';

const ENGINES = {
  whisper: () => require('./whisper.cjs'),
  ollama: () => require('./ollama.cjs'),
};

const selectEngine = (name) => {
  const engineName = name || process.env.TRANSCRIBER_ENGINE || DEFAULT_ENGINE;
  const load = ENGINES[engineName];
  if (!load) {
    const available = Object.keys(ENGINES).join(', ');
    throw new Error(
      `Motor de transcripción desconocido: "${engineName}". Disponibles: ${available}`,
    );
  }
  return load();
};

module.exports = { selectEngine, DEFAULT_ENGINE };
