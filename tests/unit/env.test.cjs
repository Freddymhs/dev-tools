'use strict';
const { test, describe, beforeEach, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createTestDir } = require('../helpers/setup.cjs');

describe('lib/env.cjs', () => {
  // DEV_TOOLS_ENV_FILE apunta a un temporal: el .env.local real del proyecto no se toca
  const ctx = createTestDir();
  const envFile = path.join(ctx.dir, '.env.local.test');
  after(() => ctx.cleanup());

  beforeEach(() => {
    process.env.DEV_TOOLS_ENV_FILE = envFile;
    // Limpiar cache de módulos para que cada test parta limpio
    delete require.cache[require.resolve('../../lib/env.cjs')];
  });

  afterEach(() => {
    delete process.env.DEV_TOOLS_ENV_FILE;
    delete require.cache[require.resolve('../../lib/env.cjs')];
  });

  test('loadEnv carga variables desde .env.local', () => {
    fs.writeFileSync(envFile, 'TEST_KEY_XYZ=hello_world\n', 'utf8');
    delete process.env.TEST_KEY_XYZ;

    const { loadEnv } = require('../../lib/env.cjs');
    loadEnv();

    assert.equal(process.env.TEST_KEY_XYZ, 'hello_world');
    delete process.env.TEST_KEY_XYZ;
  });

  test('loadEnv ignora comentarios y líneas vacías', () => {
    fs.writeFileSync(envFile, '# comentario\n\nTEST_KEY_ABC=valor\n', 'utf8');
    delete process.env.TEST_KEY_ABC;

    const { loadEnv } = require('../../lib/env.cjs');
    loadEnv();

    assert.equal(process.env.TEST_KEY_ABC, 'valor');
    delete process.env.TEST_KEY_ABC;
  });
});
