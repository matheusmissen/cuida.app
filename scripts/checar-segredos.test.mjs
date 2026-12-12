import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jwtsDeServico, problemasDoArquivo } from './checar-segredos.mjs';

// Os valores abaixo são montados em partes para que o próprio arquivo de teste não pareça um segredo.
const jwt = (payload) =>
  ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'assinaturaFalsa123456'].join('.');

test('JWT anon passa; JWT service_role é barrado', () => {
  assert.deepEqual(jwtsDeServico(`chave = "${jwt({ role: 'anon', iss: 'supabase' })}"`), []);
  assert.equal(jwtsDeServico(`chave = "${jwt({ role: 'service_role', iss: 'supabase' })}"`).length, 1);
});

test('.env versionado é barrado; .env.example passa', () => {
  assert.equal(problemasDoArquivo('apps/idoso/.env', 'X=1')[0].motivo, 'arquivo .env versionado');
  assert.equal(problemasDoArquivo('apps/idoso/.env.local', 'X=1')[0].motivo, 'arquivo .env versionado');
  assert.deepEqual(problemasDoArquivo('apps/idoso/.env.example', 'EXPO_PUBLIC_SUPABASE_URL='), []);
});

test('chaves da Anthropic, do Supabase e PEM são barradas', () => {
  assert.equal(problemasDoArquivo('a.ts', `const k = '${'sk-' + 'ant-'}abcdefghijklmnopqrstuvwxyz123'`)[0].motivo, 'chave da API da Anthropic');
  assert.equal(problemasDoArquivo('a.ts', `${'sb_' + 'secret_'}abcdefghijkl`)[0].motivo, 'chave secreta do Supabase');
  assert.equal(problemasDoArquivo('a.pem', `-----BEGIN ${'PRIVATE'} KEY-----`)[0].motivo, 'chave privada (PEM)');
});

test('atribuir valor a segredo no código é barrado; ler da variável de ambiente passa', () => {
  assert.equal(problemasDoArquivo('a.ts', `LLM_API_KEY = "abcdefghijklmnopqrstu"`)[0].motivo, 'segredo atribuído no código');
  assert.deepEqual(problemasDoArquivo('a.ts', `const k = Deno.env.get('LLM_API_KEY')`), []);
  assert.deepEqual(problemasDoArquivo('a.ts', `VAPID_PRIVATE_KEY=`), []);
});
