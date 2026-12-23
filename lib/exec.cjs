'use strict';

const { execFileSync } = require('child_process');

// `commandLine` se arma solo con config del usuario (.env.local) y la interpreta el shell: por eso
// admite varias palabras ("python3 detect_lang.py"), comillas y comentarios al final.
// `paths` son datos de afuera (nombres de archivo, que salen del título de un video): se usan en
// `commandLine` como "$1", "$2"… y el shell los entrega tal cual, nunca los interpreta.
const runConfiguredCommand = (commandLine, paths, options) =>
  execFileSync('sh', ['-c', commandLine, 'sh', ...paths], options);

module.exports = { runConfiguredCommand };
