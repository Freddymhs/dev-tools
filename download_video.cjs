const { execFileSync, execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { loadEnv } = require("./lib/env.cjs");

loadEnv();

const { MEDIA_DOWNLOADS, LAST_VIDEO } = require("./lib/paths.cjs");

const argv2 = process.argv[2];
const envUrl = process.env.DOWNLOAD_URL;
const url = argv2 || envUrl;

if (!url) {
  console.error("Falta URL: pasar como argumento o variable DOWNLOAD_URL");
  process.exit(1);
}

const LAST_VIDEO_FILE = LAST_VIDEO;

const isLocalFile = !url.startsWith("http://") && !url.startsWith("https://");

if (isLocalFile) {
  if (!fs.existsSync(url)) {
    console.error(`Archivo no encontrado: ${url}`);
    process.exit(1);
  }
  if (!fs.statSync(url).isFile()) {
    console.error(`La ruta no es un archivo: ${url}`);
    process.exit(1);
  }
  const videoPath = path.resolve(url);
  fs.mkdirSync(path.dirname(LAST_VIDEO_FILE), { recursive: true });
  fs.writeFileSync(LAST_VIDEO_FILE, videoPath);
  console.log(`📌 Video local registrado: ${path.basename(videoPath)}`);
  process.exit(0);
}

try {
  execSync("which yt-dlp", { stdio: "ignore" });
} catch {
  console.error("yt-dlp no está instalado. Instalar con:");
  console.error(
    "  curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp && chmod +x /usr/local/bin/yt-dlp"
  );
  process.exit(1);
}

const OUTPUT_DIR = MEDIA_DOWNLOADS;
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const beforeFiles = new Set(fs.readdirSync(OUTPUT_DIR));
const outputTemplate = path.join(OUTPUT_DIR, "%(title)s.%(ext)s");
const VIDEO_FORMAT = "bestvideo[height<=720]+bestaudio/best[height<=720]";
// Sin shell y con "--": la URL es un dato, nunca un comando ni una opción de yt-dlp.
const ytDlpArgs = ["-f", VIDEO_FORMAT, "-o", outputTemplate, "--", url];

console.log(`Descargando: ${url}`);
execFileSync("yt-dlp", ytDlpArgs, { stdio: "inherit" });

const newFile = fs.readdirSync(OUTPUT_DIR).find((f) => !beforeFiles.has(f));

const resolveDownloadedPath = () => {
  if (newFile) return path.join(OUTPUT_DIR, newFile);

  // "already downloaded" — yt-dlp skipped but file exists; find it by basename
  const expectedName = execFileSync(
    "yt-dlp",
    ["--skip-download", "--print", "filename", ...ytDlpArgs],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
  ).trim().split("\n")[0];
  const base = path.basename(expectedName, path.extname(expectedName));
  const match = fs.readdirSync(OUTPUT_DIR).find(
    (f) => path.basename(f, path.extname(f)) === base
  );
  return match ? path.join(OUTPUT_DIR, match) : null;
};

const videoPath = resolveDownloadedPath();
if (!videoPath) {
  console.error(`yt-dlp terminó pero no dejó ningún archivo en ${OUTPUT_DIR}`);
  process.exit(1);
}
fs.writeFileSync(LAST_VIDEO_FILE, videoPath);
console.log(`📌 Video listo: ${path.basename(videoPath)}`);

console.log(`✅ Descarga completada en: ${OUTPUT_DIR}`);
