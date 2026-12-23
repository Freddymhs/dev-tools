'use strict';
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  createTestDir, makeEnv, runScript, FIXTURES, HOSTILE_TEXT, canaryPath,
} = require('../helpers/setup.cjs');

describe('download_video.cjs', () => {
  const ctx = createTestDir();
  after(() => ctx.cleanup());

  test('descarga video y actualiza .last_video', () => {
    const env = makeEnv(ctx.dir, { DOWNLOAD_URL: 'https://fake.url/video' });
    const result = runScript('download_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}\nstdout: ${result.stdout}`);

    const downloadsDir = path.join(ctx.dir, 'media', '1_downloads');
    assert.ok(fs.existsSync(downloadsDir));
    const files = fs.readdirSync(downloadsDir);
    assert.equal(files.length, 1, 'Debe haber exactamente 1 archivo descargado');

    const lastVideoFile = path.join(ctx.dir, 'media', '.last_video');
    assert.ok(fs.existsSync(lastVideoFile), '.last_video debe crearse');
    const lastVideo = fs.readFileSync(lastVideoFile, 'utf8');
    assert.ok(lastVideo.includes(files[0]), '.last_video no apunta al archivo descargado');
  });

  test('segunda descarga del mismo video: .last_video se actualiza igual', () => {
    // El fake-yt-dlp detecta que ya existe y reporta "already been downloaded"
    const env = makeEnv(ctx.dir, { DOWNLOAD_URL: 'https://fake.url/video' });
    const result = runScript('download_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    assert.ok(result.stdout.includes('already been downloaded') || result.stdout.includes('Video listo'));

    const lastVideoFile = path.join(ctx.dir, 'media', '.last_video');
    assert.ok(fs.existsSync(lastVideoFile), '.last_video debe seguir existiendo después de re-descarga');
  });

  test('falla con error si DOWNLOAD_URL no está definido', () => {
    const env = makeEnv(ctx.dir);
    delete env.DOWNLOAD_URL;
    const result = runScript('download_video.cjs', env);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('DOWNLOAD_URL'));
  });

  test('registra video local sin usar yt-dlp', () => {
    const localPath = FIXTURES + '/short.mp4';
    const env = makeEnv(ctx.dir, { DOWNLOAD_URL: localPath });
    const result = runScript('download_video.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}\nstdout: ${result.stdout}`);
    assert.ok(result.stdout.includes('Video local registrado'));

    const lastVideoFile = path.join(ctx.dir, 'media', '.last_video');
    assert.ok(fs.existsSync(lastVideoFile), '.last_video debe crearse');
    assert.equal(fs.readFileSync(lastVideoFile, 'utf8').trim(), localPath);
  });

  test('falla con error si la ruta local no existe', () => {
    const env = makeEnv(ctx.dir, { DOWNLOAD_URL: '/no/existe/video.mp4' });
    const result = runScript('download_video.cjs', env);
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes('Archivo no encontrado'));
  });
});

describe('download_video.cjs con una URL hostil', () => {
  test('la URL llega literal a yt-dlp y no se ejecuta', (t) => {
    const ctx = createTestDir();
    t.after(() => ctx.cleanup());
    const argsLog = path.join(ctx.dir, 'yt-dlp-args.log');
    const url = `https://fake.url/${HOSTILE_TEXT}`;
    const env = makeEnv(ctx.dir, { CANARY: canaryPath(ctx.dir), FAKE_YTDLP_LOG: argsLog });

    const first = runScript('download_video.cjs', env, [url]);
    const alreadyDownloaded = runScript('download_video.cjs', env, [url]);

    assert.equal(first.status, 0, `stderr: ${first.stderr}`);
    assert.equal(alreadyDownloaded.status, 0, `stderr: ${alreadyDownloaded.stderr}`);
    const calls = fs.readFileSync(argsLog, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    assert.equal(calls.length, 3, 'dos descargas y una consulta de nombre');
    calls.forEach((args) => assert.deepEqual(args.slice(-2), ['--', url]));
    assert.ok(!fs.existsSync(canaryPath(ctx.dir)), 'la URL ejecutó un comando');
  });
});

describe('download_video.cjs no deja registrado un video equivocado', () => {
  const setup = (t) => {
    const ctx = createTestDir();
    t.after(() => ctx.cleanup());
    return { ctx, lastVideoFile: path.join(ctx.dir, 'media', '.last_video') };
  };

  test('registra un archivo local aunque la carpeta de salida todavía no exista', (t) => {
    const { ctx, lastVideoFile } = setup(t);
    const localPath = path.join(FIXTURES, 'short.mp4');
    const result = runScript('download_video.cjs', makeEnv(ctx.dir), [localPath]);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    assert.equal(fs.readFileSync(lastVideoFile, 'utf8'), localPath);
  });

  test('rechaza un directorio', (t) => {
    const { ctx, lastVideoFile } = setup(t);
    const result = runScript('download_video.cjs', makeEnv(ctx.dir), [FIXTURES]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /no es un archivo/);
    assert.ok(!fs.existsSync(lastVideoFile));
  });

  test('si yt-dlp no deja ningún archivo, falla en vez de seguir con el video anterior', (t) => {
    const { ctx } = setup(t);
    const env = makeEnv(ctx.dir, { FAKE_YTDLP_SKIP: '1' });
    const result = runScript('download_video.cjs', env, ['https://fake.url/video']);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /no dejó ningún archivo/);
  });
});
