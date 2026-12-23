const fs = require('fs');
const readline = require('readline');
const path = require('path');
const { loadEnv } = require('./lib/env.cjs');

loadEnv();

const { CODE_RAW, CODE_PARTS } = require('./lib/paths.cjs');

// Con un archivo por argumento la salida es la carpeta del usuario: solo se limpian
// las partes que este script generó para ese mismo archivo, nunca otros .md.
const isOwnPart = (fileName, baseName, ext) => {
  const prefix = `${baseName}_part`;
  if (!fileName.startsWith(prefix) || !fileName.endsWith(ext)) return false;
  const partNumber = fileName.slice(prefix.length, fileName.length - ext.length);
  return /^\d+$/.test(partNumber);
};

async function splitMarkdown(inputFile, maxLines, outputDir) {
  if (!fs.existsSync(inputFile)) {
    console.error(`Error: No se encontró el archivo ${inputFile}`);
    process.exit(1);
  }

  const ext = path.extname(inputFile);
  const baseName = path.basename(inputFile, ext);

  if (fs.existsSync(outputDir)) {
    fs.readdirSync(outputDir)
      .filter((f) => isOwnPart(f, baseName, ext))
      .forEach((f) => fs.unlinkSync(path.join(outputDir, f)));
  }
  fs.mkdirSync(outputDir, { recursive: true });

  const fileStream = fs.createReadStream(inputFile);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let partNumber = 1;
  let currentLines = [];
  let inCodeBlock = false;

  const writePart = () => {
    if (currentLines.length === 0) return;
    const partString = partNumber.toString().padStart(2, '0');
    const outputFile = path.join(outputDir, `${baseName}_part${partString}${ext}`);
    fs.writeFileSync(outputFile, currentLines.join('\n'), 'utf8');
    console.log(`✅ Creado: ${outputFile} (${currentLines.length} líneas)`);
    partNumber++;
    currentLines = [];
  };

  for await (const line of rl) {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
    }

    currentLines.push(line);

    if (currentLines.length >= maxLines && !inCodeBlock) {
      if (line.trim() === '' || line.startsWith('#')) {
        writePart();
      }
    }
  }

  if (currentLines.length > 0) {
    writePart();
  }
}

const args = process.argv.slice(2);
const defaultBundle = path.join(CODE_RAW, 'BUNDLE.md');
const inputFile = args[0] || defaultBundle;
const maxLines = parseInt(args[1], 10) || 10000;
const outputDir = args[0]
  ? path.dirname(inputFile)
  : CODE_PARTS;

console.log(`Iniciando división de ${inputFile} en bloques de aprox. ${maxLines} líneas...`);
splitMarkdown(inputFile, maxLines, outputDir).catch((err) => {
  console.error(err);
  process.exit(1);
});
