'use strict';
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  createTestDir, makeEnv, runScript, FIXTURES, HOSTILE_TEXT, canaryPath,
} = require('../helpers/setup.cjs');

const setupParts = (partsDir, videoFile) => {
  fs.mkdirSync(partsDir, { recursive: true });
  const dest = path.join(partsDir, path.basename(videoFile));
  fs.copyFileSync(videoFile, dest);
};

describe('transcript_video.cjs', () => {
  test('transcribe todas las partes en MEDIA_TRANSCRIPTS', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir);
    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);

    const transcriptsDir = path.join(ctx.dir, 'media', '3_transcripts');
    assert.ok(fs.existsSync(transcriptsDir));
    const txts = fs.readdirSync(transcriptsDir).filter(f => f.endsWith('.txt'));
    assert.equal(txts.length, 1, 'Debe haber 1 transcript');
  });

  test('transcribe múltiples partes', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    fs.mkdirSync(partsDir, { recursive: true });
    fs.copyFileSync(path.join(FIXTURES, 'short.mp4'), path.join(partsDir, 'parte1.mp4'));
    fs.copyFileSync(path.join(FIXTURES, 'short.mp4'), path.join(partsDir, 'parte2.mp4'));

    const env = makeEnv(ctx.dir);
    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const txts = fs.readdirSync(path.join(ctx.dir, 'media', '3_transcripts')).filter(f => f.endsWith('.txt'));
    assert.equal(txts.length, 2);
  });

  test('transcribe audio (.m4a)', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.m4a'));

    const env = makeEnv(ctx.dir);
    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);

    const transcriptsDir = path.join(ctx.dir, 'media', '3_transcripts');
    const txts = fs.readdirSync(transcriptsDir).filter(f => f.endsWith('.txt'));
    assert.equal(txts.length, 1, 'Debe haber 1 transcript para el audio');
  });

  test('usa WHISPER_BIN si está definido (otro motor de transcripción)', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir, { WHISPER_BIN: 'fake-whisper-alt' });
    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const txts = fs.readdirSync(path.join(ctx.dir, 'media', '3_transcripts')).filter(f => f.endsWith('.txt'));
    assert.equal(txts.length, 1);
  });

  test('falla con mensaje claro si WHISPER_BIN no existe', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir, { WHISPER_BIN: 'no-existe-este-binario' });
    const result = runScript('transcript_video.cjs', env);

    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('no-existe-este-binario'), `stderr: ${result.stderr}`);
  });

  test('TRANSCRIBER_ENGINE=whisper explícito usa el adapter whisper', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir, { TRANSCRIBER_ENGINE: 'whisper' });
    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const txts = fs.readdirSync(path.join(ctx.dir, 'media', '3_transcripts')).filter(f => f.endsWith('.txt'));
    assert.equal(txts.length, 1);
  });

  test('TRANSCRIBER_ENGINE desconocido falla con mensaje accionable', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir, { TRANSCRIBER_ENGINE: 'motor-inexistente' });
    const result = runScript('transcript_video.cjs', env);

    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('motor-inexistente'), `stderr: ${result.stderr}`);
  });

  test('TRANSCRIBER_ENGINE=ollama usa el adapter ollama', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir, { TRANSCRIBER_ENGINE: 'ollama', OLLAMA_MODEL: 'fake-model' });
    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const txts = fs.readdirSync(path.join(ctx.dir, 'media', '3_transcripts')).filter(f => f.endsWith('.txt'));
    assert.equal(txts.length, 1, 'Debe haber 1 transcript generado por ollama');
  });

  test('TRANSCRIBER_ENGINE=ollama sin OLLAMA_MODEL falla con mensaje claro', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir, { TRANSCRIBER_ENGINE: 'ollama' });
    const result = runScript('transcript_video.cjs', env);

    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('OLLAMA_MODEL'), `stderr: ${result.stderr}`);
  });

  test('WHISPER_LANGUAGES detecta el idioma (restringido) y lo fuerza en whisper', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir, {
      WHISPER_LANGUAGES: 'es,en',
      WHISPER_DETECT_BIN: 'fake-detect-lang',
      FAKE_DETECT_LANG: 'en',
    });
    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const transcriptsDir = path.join(ctx.dir, 'media', '3_transcripts');
    const txts = fs.readdirSync(transcriptsDir).filter(f => f.endsWith('.txt'));
    assert.equal(txts.length, 1);
    const content = fs.readFileSync(path.join(transcriptsDir, txts[0]), 'utf8');
    assert.ok(content.includes('lang=en'), `idioma detectado no aplicado: ${content}`);
  });

  test('WHISPER_LANGUAGE fijo gana sobre la auto-detección', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    setupParts(partsDir, path.join(FIXTURES, 'short.mp4'));

    const env = makeEnv(ctx.dir, {
      WHISPER_LANGUAGE: 'es',
      WHISPER_LANGUAGES: 'es,en',
      WHISPER_DETECT_BIN: 'fake-detect-lang',
      FAKE_DETECT_LANG: 'en',
    });
    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const transcriptsDir = path.join(ctx.dir, 'media', '3_transcripts');
    const txts = fs.readdirSync(transcriptsDir).filter(f => f.endsWith('.txt'));
    const content = fs.readFileSync(path.join(transcriptsDir, txts[0]), 'utf8');
    assert.ok(content.includes('lang=es'), `idioma fijo no respetado: ${content}`);
  });

  test('falla con mensaje claro si MEDIA_PARTS no existe', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const env = makeEnv(ctx.dir);
    const result = runScript('transcript_video.cjs', env);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('split-video'), `stderr: ${result.stderr}`);
  });

  test('falla con mensaje claro si MEDIA_PARTS está vacío de videos', () => {
    const ctx = createTestDir();
    after(() => ctx.cleanup());

    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    fs.mkdirSync(partsDir, { recursive: true });
    fs.writeFileSync(path.join(partsDir, 'readme.txt'), 'no es un video');

    const env = makeEnv(ctx.dir);
    const result = runScript('transcript_video.cjs', env);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('split-video'), `stderr: ${result.stderr}`);
  });
});

describe('transcript_video.cjs con un nombre de archivo hostil', () => {
  const transcribeHostile = (t, extraVars) => {
    const ctx = createTestDir();
    t.after(() => ctx.cleanup());
    const partsDir = path.join(ctx.dir, 'media', '2_parts');
    fs.mkdirSync(partsDir, { recursive: true });
    fs.copyFileSync(path.join(FIXTURES, 'short.mp4'), path.join(partsDir, `${HOSTILE_TEXT}.mp4`));
    const env = makeEnv(ctx.dir, { CANARY: canaryPath(ctx.dir), ...extraVars });
    return { ctx, result: runScript('transcript_video.cjs', env) };
  };

  const ENGINES_UNDER_TEST = {
    whisper: {},
    'whisper con detección de idioma': { WHISPER_LANGUAGES: 'es,en', WHISPER_DETECT_BIN: 'fake-detect-lang' },
    ollama: { TRANSCRIBER_ENGINE: 'ollama', OLLAMA_MODEL: 'fake-model' },
  };

  Object.entries(ENGINES_UNDER_TEST).forEach(([name, extraVars]) => {
    test(`${name}: transcribe con su nombre y no se ejecuta nada`, (t) => {
      const { ctx, result } = transcribeHostile(t, extraVars);
      assert.equal(result.status, 0, `stderr: ${result.stderr}`);
      assert.deepEqual(
        fs.readdirSync(path.join(ctx.dir, 'media', '3_transcripts')),
        [`${HOSTILE_TEXT}.txt`],
      );
      assert.ok(!fs.existsSync(canaryPath(ctx.dir)), 'el nombre ejecutó un comando');
    });
  });
});

describe('transcript_video.cjs con comandos configurados de varias palabras', () => {
  test('WHISPER_DETECT_BIN="sh <script>" sigue funcionando como documenta .env.example', (t) => {
    const ctx = createTestDir();
    t.after(() => ctx.cleanup());
    setupParts(path.join(ctx.dir, 'media', '2_parts'), path.join(FIXTURES, 'short.mp4'));
    const detector = path.join(FIXTURES, '../helpers/bin/fake-detect-lang');
    const env = makeEnv(ctx.dir, {
      WHISPER_LANGUAGES: 'es,en', WHISPER_DETECT_BIN: `sh ${detector}`, FAKE_DETECT_LANG: 'es',
    });

    const result = runScript('transcript_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    const content = fs.readFileSync(path.join(ctx.dir, 'media', '3_transcripts', 'short.txt'), 'utf8');
    assert.ok(content.includes('lang=es'), content);
  });
});

describe('transcript_video.cjs acepta la config escrita como en CLAUDE.md', () => {
  // Detector que responde con el último candidato que recibe
  const LAST_CANDIDATE_DETECTOR = "sh -c 'echo \"${3##*,}\"' sh";

  const transcribeWith = (t, extraVars) => {
    const ctx = createTestDir();
    t.after(() => ctx.cleanup());
    setupParts(path.join(ctx.dir, 'media', '2_parts'), path.join(FIXTURES, 'short.mp4'));
    const result = runScript('transcript_video.cjs', makeEnv(ctx.dir, extraVars));
    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    return fs.readFileSync(path.join(ctx.dir, 'media', '3_transcripts', 'short.txt'), 'utf8').trim();
  };

  test('un comentario al final de WHISPER_LANGUAGES no llega al detector', (t) => {
    const content = transcribeWith(t, {
      WHISPER_LANGUAGES: 'es,en           # opcional', WHISPER_DETECT_BIN: LAST_CANDIDATE_DETECTOR,
    });
    assert.match(content, /lang=en$/);
  });

  test('un valor entre comillas llega sin las comillas', (t) => {
    assert.match(transcribeWith(t, { WHISPER_LANGUAGE: '"es"' }), /lang=es$/);
  });
});
