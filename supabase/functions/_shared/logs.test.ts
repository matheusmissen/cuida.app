import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { resumoErroLlm } from './logs.ts';

test('erro do LLM vira status + tipo, sem o corpo', () => {
  const corpo = JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'texto: tô quentinha hoje' } });
  assert.equal(resumoErroLlm(400, corpo), 'LLM 400 invalid_request_error');
  assert.equal(resumoErroLlm(502, '<html>bad gateway</html>'), 'LLM 502');
  assert.ok(!resumoErroLlm(400, corpo).includes('quentinha'));
});

// Trava estática: nenhuma chamada de log nas Edge Functions pode citar variáveis que carregam
// dados de saúde ou conteúdo (fala, histórico, sintomas, documentos, respostas da IA, memória).
// `x.status` e `x.message` (códigos e mensagens de erro) são permitidos.
const PROIBIDAS = /\b(texto|historico|falas\w*|resposta|mensagem|messages|memoria|dados|sintomas?|leitura|imagem|conteudo|corpo|body|input|blocos|system)\b/;

test('logs das Edge Functions não citam dados de saúde nem conteúdo', () => {
  const raiz = new URL('..', import.meta.url).pathname;
  const arquivos: string[] = [];
  for (const pasta of readdirSync(raiz, { withFileTypes: true })) {
    if (!pasta.isDirectory()) continue;
    for (const a of readdirSync(join(raiz, pasta.name))) {
      if (a.endsWith('.ts') && !a.endsWith('.test.ts')) arquivos.push(join(raiz, pasta.name, a));
    }
  }
  const violacoes: string[] = [];
  for (const arquivo of arquivos) {
    readFileSync(arquivo, 'utf8').split('\n').forEach((linha, i) => {
      const m = linha.match(/console\.(log|info|warn|error|debug)\((.*)$/);
      if (m && PROIBIDAS.test(m[2].replace(/'[^']*'|"[^"]*"|`[^`$]*`/g, "''").replace(/\b\w+\.(status|message)\b/g, ''))) {
        violacoes.push(`${arquivo.slice(raiz.length)}:${i + 1}: ${linha.trim()}`);
      }
    });
  }
  assert.deepEqual(violacoes, [], 'log citando dado sensível:\n' + violacoes.join('\n'));
});
