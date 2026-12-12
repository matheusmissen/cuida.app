import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conferirAmbiente, ERRO_CONFIGURACAO, exigir, mensagemDoAmbiente, REQUISITOS } from './ambiente.ts';

const leitor = (vars: Record<string, string>) => (n: string) => vars[n];
const SEGREDO = 'valor-super-secreto-123';

test('tudo configurado: ok, sem log', () => {
  const vars = Object.fromEntries(
    [...REQUISITOS.agente.obrigatorias, ...REQUISITOS.agente.deRecurso].map((n) => [n, SEGREDO]),
  );
  const c = conferirAmbiente(REQUISITOS.agente, leitor(vars));
  assert.deepEqual(c, { ok: true, faltando: [], recursosDesligados: [] });
  assert.equal(mensagemDoAmbiente('agente', c), null);
});

test('obrigatória ausente ou vazia bloqueia; o log tem o nome e nunca o valor', () => {
  const c = conferirAmbiente(REQUISITOS['ler-receita'], leitor({
    SUPABASE_URL: SEGREDO, SUPABASE_ANON_KEY: SEGREDO, SUPABASE_SERVICE_ROLE_KEY: '   ',
  }));
  assert.equal(c.ok, false);
  assert.deepEqual(c.faltando, ['SUPABASE_SERVICE_ROLE_KEY', 'LLM_API_KEY']);
  const msg = mensagemDoAmbiente('ler-receita', c)!;
  assert.match(msg, /faltam: SUPABASE_SERVICE_ROLE_KEY, LLM_API_KEY/);
  assert.ok(!msg.includes(SEGREDO));
});

test('"Preciso de ajuda" funciona sem a chave de servidor: só o push fica desligado', () => {
  const c = conferirAmbiente(REQUISITOS['pedir-ajuda'], leitor({ SUPABASE_URL: SEGREDO, SUPABASE_ANON_KEY: SEGREDO }));
  assert.equal(c.ok, true);
  assert.ok(c.recursosDesligados.includes('SUPABASE_SERVICE_ROLE_KEY'));
});

test('a Lia funciona sem LLM_API_KEY (rede de segurança); só a IA fica desligada', () => {
  const c = conferirAmbiente(REQUISITOS.agente, leitor({
    SUPABASE_URL: SEGREDO, SUPABASE_ANON_KEY: SEGREDO, SUPABASE_SERVICE_ROLE_KEY: SEGREDO,
  }));
  assert.equal(c.ok, true);
  assert.ok(c.recursosDesligados.includes('LLM_API_KEY'));
});

test('exigir devolve o valor ou lança erro com o nome, sem valor', () => {
  assert.equal(exigir(leitor({ X: SEGREDO }), 'X'), SEGREDO);
  assert.throws(() => exigir(leitor({}), 'LLM_API_KEY'), /variável de ambiente ausente: LLM_API_KEY/);
});

test('a resposta ao app é genérica: não revela nomes nem valores', () => {
  assert.deepEqual(ERRO_CONFIGURACAO, { erro: 'serviço temporariamente indisponível' });
});

test('toda função publicada tem requisitos declarados', () => {
  for (const f of ['agente', 'ler-receita', 'pedir-ajuda', 'registrar-checkin', 'reenviar-lembrete', 'apagar-conta', 'verificar-doses']) {
    assert.ok(f in REQUISITOS, `sem requisitos: ${f}`);
  }
});

test('ambientePronto: bloqueia sem obrigatória e registra o aviso uma vez só', async () => {
  const { ambientePronto } = await import('./ambiente.ts');
  const logs: string[] = [];
  const log = { warn: (m: string) => logs.push('warn ' + m), error: (m: string) => logs.push('error ' + m) };
  assert.equal(ambientePronto('apagar-conta', leitor({ SUPABASE_URL: SEGREDO }), log), false);
  assert.equal(ambientePronto('apagar-conta', leitor({ SUPABASE_URL: SEGREDO }), log), false);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /^error apagar-conta: configuração incompleta/);
  assert.ok(!logs[0].includes(SEGREDO));
});
