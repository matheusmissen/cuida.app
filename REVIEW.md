# Guia de revisão do Cuida

Este arquivo orienta revisores (humanos e o Devin Review). O contexto de segurança está em
[`SECURITY_MODEL.md`](SECURITY_MODEL.md); o escopo do produto, em [`docs/PRD.md`](docs/PRD.md).

## O que o projeto é

Dois PWAs (Expo web) — `apps/idoso` e `apps/familia` — sobre o Supabase (Postgres com RLS, Edge
Functions em Deno, Realtime, Storage privado, pg_cron). Demo ao vivo:

- https://cuida-app-familia.vercel.app (e `/demo`, servido de `apps/familia/public/demo.html`)
- https://cuida-app-idoso.vercel.app

Tudo o que aparece nesses links é gerado por código deste repositório: telas em `apps/*/src`,
página de demonstração em `apps/familia/public/demo.html`, build pelo `vercel.json` de cada app.

Segurança e LGPD em detalhe (dados, integrações, segredos, logs, exclusão, riscos conhecidos):
[`docs/seguranca-e-lgpd.md`](docs/seguranca-e-lgpd.md).

## Áreas críticas (revise com mais rigor)

1. **Regras de alerta** — `packages/regras/` e `supabase/functions/_shared/`. Quem decide alerta é
   código determinístico, nunca o LLM. Qualquer mudança aqui exige teste.
2. **Acesso a dados de saúde** — `supabase/migrations/` (RLS, funções `security definer`,
   `ve_saude`, `e_cuidador`, `e_paciente`). Toda tabela nova precisa de RLS e políticas
   `to authenticated`; toda função `security definer` precisa de `set search_path = ''`.
3. **Edge Functions** — `supabase/functions/*/index.ts`. As chamadas pelos apps repassam o JWT do
   usuário ao cliente Supabase (RLS vale); `verificar-doses` só aceita chave de servidor
   (`_shared/autorizacao.ts`) e por isso tem `verify_jwt = false` no `config.toml`.
4. **Agente (Lia)** — `supabase/functions/agente/`. O LLM só converte fala em dados; `revisao.ts`
   bloqueia diagnóstico, mudança de remédio e pedido de senha; `sinais.ts` é a rede de palavras-chave.
5. **Botão "Preciso de ajuda"** — `apps/idoso/src/components/botao-ajuda.tsx`,
   `supabase/functions/pedir-ajuda/`. Não pode depender da IA.

## Convenções

- Código, nomes e comentários em português.
- Lógica pura fica em `packages/*` ou `supabase/functions/_shared/` e é testada em Node
  (`npm test`). Os `index.ts` das funções só fazem I/O.
- Migrations são imutáveis depois de aplicadas: mudança nova = migration nova.
- Os apps usam só a chave anon do Supabase; segredos ficam nos secrets das Edge Functions.

## Verificações obrigatórias em todo PR

```bash
npm run checar:segredos   # nenhum segredo nos arquivos versionados
npm ci
npm test
npm run typecheck
npm run build:web --workspace=@cuida/idoso
npm run build:web --workspace=@cuida/familia
```

O workflow `.github/workflows/ci.yml` roda os mesmos comandos.

## Pode ignorar

- `package-lock.json` (só confira se a mudança de versão é intencional).
- Imagens e fontes em `apps/*/assets` e `packages/visual/assets`.
- `supabase/tests/*_manual.sql`: roteiros de teste manual com dados fictícios.
- `supabase/seed.sql` e `supabase/demo/`: dados fictícios ("Dona Maria" não existe).
