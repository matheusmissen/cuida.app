---
name: auditoria-hack
description: Audita e corrige o repositório nos 4 critérios do Devin Bot do Hack Brasil (completude, vulnerabilidades, arquitetura, aderência ao link ao vivo) e abre um PR para o Devin Review.
argument-hint: "<url-do-link-ao-vivo> [outros links ao vivo]"
triggers: ["user"]
---

# Auditoria Hack Brasil — meta: nota máxima no Devin Bot

Você é o auditor do repositório entregue no Hack Brasil 2026. O bot da Cognition avalia 4 itens e
**penaliza a equipe se algo mostrado no link ao vivo não estiver no código entregue**. Seu trabalho
é encontrar e corrigir tudo o que custaria pontos, sem mudar o comportamento do produto.

Links ao vivo a comparar: $ARGUMENTS

## Procedimento

### 0. Preparação
1. Leia `README.md`, `CLAUDE.md`, `AGENTS.md`, `REVIEW.md`, `SECURITY_MODEL.md` e `docs/` antes de tocar no código.
2. Crie a branch `devin/auditoria-<data>`. Nunca faça push direto na `main`.

### 1. Completude do código (código, instruções e dependências)
- Instale do zero com o comando que o README indica (`npm ci` se houver lockfile). Tem que passar sem erro.
- Rode **todos** os scripts de qualidade do `package.json` (`test`, `typecheck`, `lint`, `build`/`build:web` de cada app). Todos verdes.
- Confira que o README tem: o que é, links ao vivo, requisitos (versão do Node etc.), como instalar, como rodar local, como testar, como fazer deploy, variáveis de ambiente.
- Toda variável lida no código (`process.env`, `Deno.env.get`, `EXPO_PUBLIC_*`) precisa estar no `.env.example`. Toda variável do `.env.example` precisa ser usada.
- Números citados no README (quantidade de testes, tabelas, funções) precisam bater com a realidade. Corrija o texto, não o código.
- Lockfile versionado e coerente com o `package.json`. Sem dependência importada que não esteja declarada.
- Existe CI (`.github/workflows`) rodando install + test + typecheck + build? Se não, crie.

### 2. Vulnerabilidades comuns
- Varra o código **e o histórico do git** atrás de segredos: chaves `sk-`, JWTs `eyJ...`, `service_role`, chaves privadas, tokens. Se achar um segredo real, **pare e avise o usuário** (precisa ser revogado; apagar do código não basta).
- `.env` e equivalentes no `.gitignore`; só chaves públicas (anon/publishable) no front-end.
- Supabase: RLS ativo em **todas** as tabelas; políticas sem `using (true)` para dados pessoais; funções `security definer` com `set search_path = ''`; buckets do Storage privados; Edge Functions validando o JWT ou uma chave de servidor.
- Endpoints sem proteção: toda rota/função que lê ou escreve dados exige autenticação e checa autorização (o usuário só acessa os próprios dados).
- Validação de entrada em tudo que vem do cliente; nada de SQL montado com string; sem `dangerouslySetInnerHTML`/`eval` com dados do usuário.
- `npm audit --omit=dev`: corrija **critical/high** com atualizações que não quebram versão (`npm update <pacote>`). Não rode `npm audit fix --force`. O que sobrar e exigir troca de major, documente no `SECURITY_MODEL.md` com o motivo.
- CORS, cabeçalhos de segurança (`X-Content-Type-Options`, `Referrer-Policy`), cookies: só mude o que não quebre o link ao vivo; o resto, justifique no `SECURITY_MODEL.md`.
- Dados pessoais e de saúde (LGPD): consentimento, exclusão de conta e dados de demonstração claramente fictícios.

### 3. Falhas de arquitetura (como as partes do sistema se conectam)
- Desenhe (no README) o fluxo: front-end → API/Edge Functions → banco → serviços externos (LLM, push).
- Verifique que cada chamada do front-end aponta para algo que existe no repo (função, tabela, RPC, rota) e vice-versa: código morto, funções não usadas, migrations fora de ordem.
- Regras críticas (alertas, permissões) ficam no servidor/banco, não só no cliente.
- Lógica duplicada entre apps deve estar em pacote compartilhado.
- Falha de serviço externo (LLM fora do ar) não pode derrubar o fluxo crítico; confirme que há fallback.
- Tratamento de erro visível ao usuário (sem tela branca; error boundary).

### 4. Aderência ao link ao vivo (o que o Firecrawl vê)
- Abra cada link ao vivo no navegador, renderizado com JavaScript, e liste **todo** texto, botão, rota e funcionalidade visível.
- Para cada item, encontre no repo o arquivo que o produz (`git grep -F "<texto exato>"`). Monte a tabela `item no link → arquivo:linha`.
- Qualquer item sem correspondência é penalidade: **implemente ou versione no repo** o que falta (nunca remova do site sem avisar o usuário).
- Confirme que o deploy de produção saiu do último commit da `main` (Vercel: commit do deployment = `git rev-parse origin/main`). Se o site estiver à frente ou atrás do código, avise.
- Rotas citadas no README/demo precisam abrir no site (sem 404).
- Ao final, **não deixe o código à frente do site**: se alterar algo que muda o que aparece no link, o merge precisa gerar novo deploy antes da avaliação.

### 5. Entrega
1. Rode de novo install + test + typecheck + build. Tudo verde.
2. Abra um PR com o título `Auditoria Devin: completude, segurança, arquitetura e link ao vivo`, com no corpo:
   - tabela dos 4 critérios com status (OK / corrigido / risco aceito e por quê);
   - a tabela `link ao vivo → arquivo`;
   - comandos rodados e resultado.
3. Comente `/devin review` no PR e corrija todo achado **Severe/Critical** e **Warning** do Devin Review até sobrar zero.

## Especificações (pronto quando)
- `npm ci && npm test && npm run typecheck && build` passam do zero.
- Zero segredo no código e no histórico; zero vulnerabilidade critical/high em dependências de produção.
- `REVIEW.md` e `SECURITY_MODEL.md` existem na raiz e refletem o projeto.
- 100% dos itens do link ao vivo mapeados para um arquivo do repo.
- Devin Review no PR sem achados vermelhos.

## Conselhos
- O Devin Review lê `REVIEW.md`, `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` e, na parte de segurança, `SECURITY_MODEL.md`/`THREAT_MODEL.md`. Use-os para explicar decisões que parecem risco mas são intencionais.
- Marque arquivos gerados como `linguist-generated` no `.gitattributes` para não poluírem a revisão.
- Prefira mudanças pequenas e reversíveis; é dia de avaliação.

## Ações proibidas
- Não altere o comportamento do produto nem textos do site sem pedir.
- Não rode `npm audit fix --force` nem suba versão major de framework.
- Não faça push na `main`, não force-push, não reescreva histórico.
- Não coloque segredos em arquivos, logs ou no PR.
- Não faça deploy em produção (Supabase/Vercel) sem o usuário aprovar.

## Precisa do usuário
- Links ao vivo exatos que o Firecrawl vai avaliar.
- Acesso de escrita ao repositório (GitHub App do Devin).
- Se for preciso redeploy, a aprovação para fazê-lo.
