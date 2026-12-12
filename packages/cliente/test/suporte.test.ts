import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMAIL_SUPORTE, enderecoParaMostrar, linkDeSuporte } from '../src/suporte.ts';
import { LINK_DO_APP_DO_IDOSO } from '../src/instalacao.ts';

test('o link de suporte abre o e-mail com o assunto "Suporte Cuida"', () => {
  assert.equal(EMAIL_SUPORTE, 'cuida.suporte@gmail.com');
  assert.equal(linkDeSuporte(), 'mailto:cuida.suporte@gmail.com?subject=Suporte%20Cuida');
});

test('o endereço do app do idoso aparece sem https:// e sem barra', () => {
  assert.equal(enderecoParaMostrar(LINK_DO_APP_DO_IDOSO), 'cuida-app-idoso.vercel.app');
  assert.equal(enderecoParaMostrar('http://exemplo.com.br/'), 'exemplo.com.br');
});

test('a página /sobre traz o mesmo e-mail de suporte', () => {
  const sobre = readFileSync(new URL('../../../apps/familia/public/sobre.html', import.meta.url), 'utf8');
  assert.ok(sobre.includes(EMAIL_SUPORTE), 'sobre.html deve citar o e-mail de suporte');
});
