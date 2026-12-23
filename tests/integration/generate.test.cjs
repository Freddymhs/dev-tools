'use strict';
const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createTestDir, makeEnv, runScript, FIXTURES } = require('../helpers/setup.cjs');

describe('generate_bundle.cjs', () => {
  const ctx = createTestDir();
  after(() => ctx.cleanup());

  test('genera BUNDLE.md en CODE_RAW con el código del proyecto', () => {
    const env = makeEnv(ctx.dir, {
      PROJECT_PATH: path.join(FIXTURES, 'project'),
    });
    const result = runScript('generate_bundle.cjs', env);

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);

    const bundlePath = path.join(ctx.dir, 'code', '1_raw', 'BUNDLE.md');
    assert.ok(fs.existsSync(bundlePath), 'BUNDLE.md no fue creado');

    const content = fs.readFileSync(bundlePath, 'utf8');
    assert.ok(content.includes('index.js'), 'BUNDLE.md no incluye index.js');
    assert.ok(content.includes('utils.js'), 'BUNDLE.md no incluye utils.js');
  });

  test('falla con error si PROJECT_PATH no existe', () => {
    const env = makeEnv(ctx.dir, { PROJECT_PATH: '/ruta/que/no/existe' });
    const result = runScript('generate_bundle.cjs', env);
    assert.notEqual(result.status, 0);
  });

  test('usa process.cwd() si PROJECT_PATH no está definido', () => {
    const env = makeEnv(ctx.dir);
    delete env.PROJECT_PATH;
    const result = runScript('generate_bundle.cjs', env);
    // No debe crashear — usa cwd como fallback
    const bundlePath = path.join(ctx.dir, 'code', '1_raw', 'BUNDLE.md');
    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    assert.ok(fs.existsSync(bundlePath));
  });
});

describe('generate_bundle.cjs no exporta secretos ni archivos de afuera', () => {
  const setupProject = (t, files) => {
    const ctx = createTestDir();
    t.after(() => ctx.cleanup());
    const projectDir = path.join(ctx.dir, 'proyecto');
    Object.entries({ 'index.js': 'const app = 1;', ...files }).forEach(([name, content]) => {
      const filePath = path.join(projectDir, name);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, content);
    });
    const generate = (target = projectDir) => runScript('generate_bundle.cjs', makeEnv(ctx.dir), [target]);
    const readBundle = () => fs.readFileSync(path.join(ctx.dir, 'code', '1_raw', 'BUNDLE.md'), 'utf8');
    return { ctx, projectDir, generate, readBundle };
  };

  const SECRET_FILES = [
    '.claude/settings.local.json',
    '.prisma.env/dev/prisma.env',
    'src/lib/googleDriveCredentials.json',
    'credentials.json',
    'docs/proveedor-credentials.md',
    'config/secrets.yaml',
    'service-account.json',
  ];

  test('omite los archivos de credenciales y avisa cuáles', (t) => {
    const files = Object.fromEntries(SECRET_FILES.map((name) => [name, '"clave": "VALOR-SECRETO"']));
    const { generate, readBundle } = setupProject(t, files);
    const result = generate();

    assert.equal(result.status, 0, `stderr: ${result.stderr}`);
    assert.ok(readBundle().includes('File: index.js'));
    assert.ok(!readBundle().includes('VALOR-SECRETO'), 'el bundle incluye un secreto');
    SECRET_FILES.forEach((name) => assert.ok(result.stdout.includes(name), `no avisó de ${name}`));
  });

  test('omite cualquier archivo que contenga una clave privada', (t) => {
    const privateKey = `-----BEGIN PRIVATE KEY-----\n${'A'.repeat(64)}\n-----END PRIVATE KEY-----`;
    const { generate, readBundle } = setupProject(t, { 'google.json': JSON.stringify({ k: privateKey }) });
    const result = generate();

    assert.ok(!readBundle().includes('BEGIN PRIVATE KEY'), 'el bundle incluye una clave privada');
    assert.ok(result.stdout.includes('google.json'));
  });

  test('conserva el código que solo habla de credenciales', (t) => {
    const { generate, readBundle } = setupProject(t, {
      'credentials.service.ts': 'export class CredentialsService {}',
      'pem.js': "const HEADER = '-----BEGIN PRIVATE KEY-----';",
    });
    generate();
    assert.ok(readBundle().includes('File: credentials.service.ts'));
    assert.ok(readBundle().includes('File: pem.js'));
  });

  test('no sigue enlaces simbólicos: ni a archivos de afuera ni en bucle', (t) => {
    const { ctx, projectDir, generate, readBundle } = setupProject(t, {});
    const outside = path.join(ctx.dir, 'afuera');
    fs.writeFileSync(outside, 'CONTENIDO-DE-AFUERA');
    fs.symlinkSync(outside, path.join(projectDir, 'notas.txt'));
    fs.symlinkSync('.', path.join(projectDir, 'bucle'));
    generate();

    assert.ok(!readBundle().includes('CONTENIDO-DE-AFUERA'));
    assert.equal(readBundle().match(/File: /g).length, 1, 'index.js debe aparecer una sola vez');
  });

  test('falla si la ruta es un archivo en vez de un directorio', (t) => {
    const { projectDir, generate } = setupProject(t, {});
    const result = generate(path.join(projectDir, 'index.js'));
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /no es un directorio/);
  });
});
