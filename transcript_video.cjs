const fs = require("fs");
const path = require("path");
const { loadEnv } = require("./lib/env.cjs");

loadEnv();

const { MEDIA_PARTS, MEDIA_TRANSCRIPTS } = require("./lib/paths.cjs");
const { MEDIA_EXTENSIONS } = require("./lib/media.cjs");
const { selectEngine } = require("./lib/transcribers/index.cjs");

const PARTS_DIR = MEDIA_PARTS;
const TRANSCRIPTS_DIR = MEDIA_TRANSCRIPTS;
// Extensiones que producen los motores según su formato de salida; se usan para
// limpiar transcripciones previas sin importar con qué formato se generaron.
const TRANSCRIPT_EXTENSIONS = new Set([".txt", ".vtt", ".srt", ".tsv", ".json"]);

const pickEngine = () => {
  try {
    return selectEngine();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
};

const engine = pickEngine();

const availability = engine.checkAvailable();
if (!availability.ok) {
  console.error(availability.message);
  process.exit(1);
}

if (!fs.existsSync(PARTS_DIR)) {
  console.error(
    `No existe ${PARTS_DIR}. Ejecutar npm run split-video primero.`,
  );
  process.exit(1);
}

const parts = fs
  .readdirSync(PARTS_DIR)
  .filter((f) => MEDIA_EXTENSIONS.has(path.extname(f).toLowerCase()))
  .sort()
  .map((f) => path.join(PARTS_DIR, f));

if (parts.length === 0) {
  console.error(
    `No se encontraron videos o audios en ${PARTS_DIR}. Ejecutar npm run split-video primero.`,
  );
  process.exit(1);
}

if (fs.existsSync(TRANSCRIPTS_DIR)) {
  fs.readdirSync(TRANSCRIPTS_DIR)
    .filter((f) => TRANSCRIPT_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .forEach((f) => fs.unlinkSync(path.join(TRANSCRIPTS_DIR, f)));
}
fs.mkdirSync(TRANSCRIPTS_DIR, { recursive: true });

console.log(`${parts.length} partes encontradas. ${engine.describe()}`);

for (const part of parts) {
  const partName = path.basename(part);
  console.log(`\nTranscribiendo: ${partName}`);
  engine.transcribe({ inputFile: part, outputDir: TRANSCRIPTS_DIR });
}

console.log(`\n✅ Transcripciones completadas en: ${TRANSCRIPTS_DIR}`);
