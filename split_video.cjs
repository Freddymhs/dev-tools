const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { loadEnv } = require("./lib/env.cjs");

loadEnv();

const { MEDIA_PARTS, LAST_VIDEO } = require("./lib/paths.cjs");
const { MEDIA_EXTENSIONS } = require("./lib/media.cjs");

const MAX_SECONDS = parseInt(process.env.DEV_TOOLS_SPLIT_SECONDS, 10) || (25 * 60);

const LAST_VIDEO_FILE = LAST_VIDEO;
const PARTS_DIR = MEDIA_PARTS;

const videoPath = (() => {
  if (process.argv[2]) return process.argv[2];
  if (process.env.VIDEO_PATH) return process.env.VIDEO_PATH;
  if (fs.existsSync(LAST_VIDEO_FILE)) {
    const p = fs.readFileSync(LAST_VIDEO_FILE, "utf-8").trim();
    console.log(`Usando .last_video: ${p}`);
    return p;
  }
  return null;
})();

if (!videoPath) {
  console.error("Falta VIDEO_PATH en .env.local o ejecutar npm run download primero");
  process.exit(1);
}

const absolutePath = path.resolve(videoPath);

if (!fs.existsSync(absolutePath)) {
  console.error(`No existe: ${absolutePath}`);
  process.exit(1);
}

const isInsidePartsDir = path.dirname(absolutePath) === path.resolve(PARTS_DIR);
if (isInsidePartsDir) {
  console.error(`El video está en ${PARTS_DIR}, que se limpia en cada corrida. Moverlo a otra carpeta.`);
  process.exit(1);
}

const ext = path.extname(absolutePath);
const baseName = path.basename(absolutePath, ext);

// Sin archivo de salida ffmpeg siempre termina con error; los datos del video van por stderr.
const { stderr: videoInfo, error: ffmpegError } = spawnSync("ffmpeg", ["-i", absolutePath], { encoding: "utf8" });
if (ffmpegError) {
  const isMissing = ffmpegError.code === "ENOENT";
  console.error(isMissing ? "ffmpeg no está instalado. Instalarlo con el gestor de paquetes del sistema." : ffmpegError.message);
  process.exit(1);
}

// Anclado al inicio de línea: ffmpeg también imprime el nombre del archivo.
const match = videoInfo.match(/^\s*Duration:\s*(\d+):(\d+):(\d+)\.(\d+)/m);
if (!match) {
  console.error("No se pudo leer la duración del video.");
  process.exit(1);
}

// Limpiar parts viejos recién cuando el video nuevo es válido (evita acumulación entre
// runs sin perder lo anterior si el archivo no sirve)
if (fs.existsSync(PARTS_DIR)) {
  fs.readdirSync(PARTS_DIR)
    .filter((f) => MEDIA_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .forEach((f) => fs.unlinkSync(path.join(PARTS_DIR, f)));
}
fs.mkdirSync(PARTS_DIR, { recursive: true });

const totalSeconds =
  parseInt(match[1]) * 3600 + parseInt(match[2]) * 60 + parseInt(match[3]);

const formatTime = (seconds) => {
  const h = String(Math.floor(seconds / 3600)).padStart(2, "0");
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
};

if (totalSeconds <= MAX_SECONDS) {
  const outputFile = path.join(PARTS_DIR, `${baseName}_parte1${ext}`);
  fs.copyFileSync(absolutePath, outputFile);
  console.log(`Video dura ${formatTime(totalSeconds)}. Copiado como parte única.`);
  process.exit(0);
}

const partsCount = Math.ceil(totalSeconds / MAX_SECONDS);
const partDuration = Math.ceil(totalSeconds / partsCount);

console.log(`Video: ${baseName}${ext} (${formatTime(totalSeconds)})`);
console.log(`${partsCount} partes de ~${formatTime(partDuration)}`);

Array.from({ length: partsCount }, (_, i) => i).forEach((i) => {
  const start = i * partDuration;
  const outputFile = path.join(PARTS_DIR, `${baseName}_parte${i + 1}${ext}`);
  const isLast = i === partsCount - 1;

  const durationArgs = isLast ? [] : ["-t", formatTime(partDuration)];

  execFileSync("ffmpeg", [
    "-y", "-i", absolutePath, "-ss", formatTime(start), ...durationArgs, "-c", "copy", outputFile,
  ]);
  console.log(`Parte ${i + 1}: ${formatTime(start)} → ${isLast ? "final" : formatTime(start + partDuration)}`);
});

console.log("Listo.");
