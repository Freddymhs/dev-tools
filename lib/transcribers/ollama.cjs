'use strict';

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { runConfiguredCommand } = require('../exec.cjs');

const ollamaBin = () => process.env.OLLAMA_BIN || 'ollama';
const ollamaModel = () => process.env.OLLAMA_MODEL || '';

const checkAvailable = () => {
  const bin = ollamaBin();
  try {
    execSync(`which ${bin}`, { stdio: 'ignore' });
  } catch {
    return {
      ok: false,
      message: `${bin} no está instalado. Ver: https://ollama.com/download`,
    };
  }
  if (!ollamaModel()) {
    return {
      ok: false,
      message: 'OLLAMA_MODEL no está definido. Definirlo en .env.local (ej: OLLAMA_MODEL=whisper).',
    };
  }
  return { ok: true };
};

const describe = () => `Motor: ollama | Modelo: ${ollamaModel()}`;

const transcribe = ({ inputFile, outputDir }) => {
  const output = runConfiguredCommand(`${ollamaBin()} run ${ollamaModel()} "$1"`, [inputFile], {
    encoding: 'utf8',
  });
  const baseName = path.basename(inputFile, path.extname(inputFile));
  const outputFile = path.join(outputDir, `${baseName}.txt`);
  fs.writeFileSync(outputFile, output);
};

module.exports = { checkAvailable, transcribe, describe };
