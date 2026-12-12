#!/usr/bin/env node
// Confere que nenhum segredo entrou no repositório (CLAUDE.md, "Sem segredos no repositório").
// Roda no CI (.github/workflows/ci.yml) e localmente com `npm run checar:segredos`.
// Olha só os arquivos versionados pelo Git. Sai com código 1 se achar algo.
//
// O que é proibido:
//   - arquivos .env versionados (só o .env.example, com os nomes das variáveis, pode);
//   - chaves privadas (PEM), chaves da API da Anthropic, chaves secretas do Supabase (sb_secret_...);
//   - JWT com papel service_role (a chave anon é pública e pode aparecer);
//   - atribuição de valor a VAPID_PRIVATE_KEY, LLM_API_KEY ou SUPABASE_SERVICE_ROLE_KEY.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const IGNORAR = [/^package-lock\.json$/, /\.(png|jpe?g|webp|ico|gif|pdf|woff2?|ttf)$/i, /^scripts\/checar-segredos(\.test)?\.mjs$/];

export const REGRAS = [
  { nome: 'chave privada (PEM)', regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { nome: 'chave da API da Anthropic', regex: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  { nome: 'chave secreta do Supabase', regex: /\bsb_secret_[A-Za-z0-9_-]{10,}/ },
  { nome: 'segredo atribuído no código', regex: /\b(VAPID_PRIVATE_KEY|LLM_API_KEY|SUPABASE_SERVICE_ROLE_KEY)\s*[:=]\s*['"][^'"\s]{16,}['"]/ },
];

/** JWT cujo payload diz role=service_role. A chave anon (role=anon) é pública e passa. */
export function jwtsDeServico(texto) {
  const achados = [];
  for (const m of texto.matchAll(/\beyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g)) {
    try {
      const payload = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8'));
      if (payload.role === 'service_role') achados.push(m[0].slice(0, 12) + '…');
    } catch {
      /* não é JWT de verdade */
    }
  }
  return achados;
}

/** Problemas num arquivo: [{ arquivo, motivo }]. */
export function problemasDoArquivo(arquivo, texto) {
  const problemas = [];
  const nome = arquivo.split('/').pop();
  if (/^\.env(\..+)?$/.test(nome) && nome !== '.env.example') {
    problemas.push({ arquivo, motivo: 'arquivo .env versionado' });
  }
  for (const r of REGRAS) if (r.regex.test(texto)) problemas.push({ arquivo, motivo: r.nome });
  if (jwtsDeServico(texto).length) problemas.push({ arquivo, motivo: 'JWT com papel service_role' });
  return problemas;
}

function arquivosVersionados() {
  return execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problemas = [];
  for (const arquivo of arquivosVersionados()) {
    if (IGNORAR.some((r) => r.test(arquivo))) continue;
    let texto;
    try {
      texto = readFileSync(arquivo, 'utf8');
    } catch {
      continue; // apagado no disco ou link
    }
    problemas.push(...problemasDoArquivo(arquivo, texto));
  }
  if (problemas.length) {
    console.error('Possíveis segredos no repositório (o valor não é mostrado):');
    for (const p of problemas) console.error(`  - ${p.arquivo}: ${p.motivo}`);
    console.error('Tire o segredo do arquivo, troque a chave no serviço e use variáveis de ambiente ou os segredos do Supabase.');
    process.exit(1);
  }
  console.log('Nenhum segredo encontrado nos arquivos versionados.');
}
