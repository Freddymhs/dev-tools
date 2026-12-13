'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { stripWrappingQuotes } = require('../../lib/menu.cjs');

describe('lib/menu.cjs · stripWrappingQuotes', () => {
  test('quita comillas simples de una ruta pegada', () => {
    assert.equal(stripWrappingQuotes("'/home/user/audio.m4a'"), '/home/user/audio.m4a');
  });

  test('quita comillas dobles y los espacios de afuera y de adentro', () => {
    assert.equal(stripWrappingQuotes('  " /home/user/audio.m4a "  '), '/home/user/audio.m4a');
  });

  test('un valor sin comillas solo se recorta', () => {
    assert.equal(stripWrappingQuotes('  https://youtu.be/abc  '), 'https://youtu.be/abc');
  });

  test('comillas que no hacen pareja no se tocan', () => {
    assert.equal(stripWrappingQuotes(`'/home/user/audio.m4a"`), `'/home/user/audio.m4a"`);
  });

  test('una comilla sola no es un envoltorio', () => {
    assert.equal(stripWrappingQuotes("'"), "'");
  });

  test('vacío o ausente devuelve cadena vacía', () => {
    assert.equal(stripWrappingQuotes(''), '');
    assert.equal(stripWrappingQuotes(undefined), '');
  });
});
