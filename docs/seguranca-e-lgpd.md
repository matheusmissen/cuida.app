# Segurança e LGPD no Cuida

Este documento mostra **que dados o Cuida trata, para onde eles vão, quem pode vê-los e como os segredos são guardados**. Tudo aqui foi conferido no código; cada item aponta o arquivo onde a regra está. Se o código mudar, mude este documento junto.

Dados de saúde são **dados pessoais sensíveis** (LGPD, art. 5º, II, e art. 11). Por isso o Cuida segue três princípios do `docs/PRD.md`: consentimento específico por finalidade, guardar só o necessário e apagar tudo quando a conta é excluída.

> Todos os dados do repositório, dos testes, da demo e do vídeo são fictícios.

## 1. Que dados o Cuida guarda

| Dado | Onde fica | Quem vê |
|---|---|---|
| Nome, apelido, condições de saúde e limite de febre do idoso | tabela `pacientes` | responsável sempre; acompanhantes só com a permissão "mostrar para a família" |
| Remédios, horários e doses (tomou ou não) | `remedios`, `horarios`, `doses` | idem |
| Check-ins: rostinho, sintomas (febre, sangramento, queda...), humor | `checkins` | idem |
| Alertas | `alertas` | idem |
| Receitas, pedidos médicos, exames e fotos das caixas de remédio | buckets **privados** `documentos` e `remedios` do Storage, tabelas `documentos` e `consultas` | idem |
| Memória da Lia (preferências do idoso, como "gosta de ser chamada de Dona Maria") | `memoria_paciente` | a família gerencia |
| Consentimentos e histórico de mudanças | `consentimentos_historico` | o idoso e a família |
| E-mail e senha da família | Supabase Auth (senha com hash, nunca em texto) | só o Auth |
| Inscrições de notificação (web push) | `inscricoes_push` | só o servidor |
| Uso diário da IA (contagem, sem conteúdo) | `uso_ia` | só o servidor |

**O que o Cuida não guarda:** CPF, endereço, plano de saúde e dados bancários (`docs/PRD.md`, "Dados e LGPD"). **A conversa com a Lia não é gravada no banco:** o histórico da conversa fica só na memória do app do idoso enquanto a tela está aberta (`apps/idoso/src/lib/use-conversa.ts`). O que vira registro é só o resultado estruturado (o check-in, a dose confirmada ou o alerta).

**Onde:** Supabase, região de **São Paulo** (projeto `cuida-app`), com tráfego por HTTPS.

## 2. Quem pode ver o quê (Row Level Security)

- **RLS ligado em todas as 18 tabelas** do esquema (`supabase/migrations/`). Os apps usam só a chave **anon**; sem uma política que permita, o banco não devolve nada.
- A regra central é a função `ve_saude(paciente)`: o **responsável** sempre vê; **acompanhantes** só veem se o idoso deu a permissão "mostrar para a família". Ela vale nas políticas de remédios, horários, regras, memória, doses, check-ins, alertas, documentos, consultas e fotos.
- O celular do idoso entra com **login anônimo** vinculado por um código de 4 números, que vale 30 minutos e é de uso único. Depois de 5 erros em 15 minutos, o vínculo é bloqueado (`vincular_aparelho`).
- Só o responsável muda a rotina de remédios (gatilho `_so_responsavel_muda_remedios`). Só o próprio idoso muda os seus consentimentos (gatilho `_so_o_idoso_consente`).
- Os buckets `documentos` e `remedios` são **privados** (`public = false`). Os arquivos ficam em pastas por paciente, com políticas que conferem o vínculo.
- Os testes do banco (`supabase/tests/*_manual.sql`) conferem quem vê o quê.

## 3. Consentimento (LGPD)

O idoso dá **três consentimentos separados**, cada um com o seu "Concordo" (`packages/cliente/src/consentimento.ts`, função `registrar_consentimento`):

1. **Guardar** como ele está e os remédios (`registro`, necessário para o app funcionar);
2. **Mostrar para a família** (`familia`): sem ele, só o responsável vê os dados e recebe os alertas, inclusive emergências (`quemPodeSerAvisado` em `supabase/functions/_shared/escala.ts`, a mesma regra de `ve_saude`);
3. **Conversar com a Lia** (`lia`): sem ele, a Edge Function `agente` devolve uma resposta fixa e **não chama a IA** (`supabase/functions/agente/index.ts`).

Ele pode mudar de ideia quando quiser em "Minha privacidade", que também mostra quem acompanha e permite tirar alguém do grupo. Cada mudança fica em `consentimentos_historico`. A família aceita os termos ao criar a conta (`termos_aceitos`, com versão em `packages/cliente/src/termos.ts`).

## 4. Para onde os dados vão (integrações externas)

| Serviço | O que recebe | Quando | Onde está no código |
|---|---|---|---|
| **API da Anthropic** (Lia) | o texto da fala do idoso e o histórico da conversa aberta, o apelido, as condições de saúde, a memória da Lia e os remédios do dia | só com o consentimento "conversar com a Lia" e dentro do limite diário | `supabase/functions/agente/index.ts`, `agente/prompt.ts` |
| **API da Anthropic** (leitura de documentos) | a imagem da receita ou do pedido médico enviada pela família | quando a família pede a leitura, até 10 por dia | `supabase/functions/ler-receita/index.ts` |
| **Reconhecimento de voz do navegador** (Web Speech API) | o áudio da fala, para virar texto | quando o idoso fala com a Lia | `apps/idoso/src/lib/escuta.web.ts` |
| **Serviços de push do navegador** (Google, Apple, Mozilla) | a notificação, **cifrada de ponta a ponta** (RFC 8291, aes128gcm): o serviço de push não consegue ler o conteúdo | quando há lembrete ou alerta | `supabase/functions/_shared/webpush.ts` |
| **Vercel** | só os arquivos estáticos dos apps (nenhum dado de saúde passa por ela) | sempre | `apps/*/vercel.json` |

**Como a IA é contida:**
- **A IA não decide alertas.** Ela só transforma a fala em dados; as regras de alerta são código determinístico e testado (`packages/regras`). Uma rede de palavras-chave (`agente/sinais.ts`) roda junto, e o sinal mais grave vence. Se a IA cair, alarmes, check-in, "Preciso de ajuda" e alertas por silêncio continuam.
- **Toda resposta da Lia passa por uma revisão** (`agente/revisao.ts`) que bloqueia diagnóstico, dizer que um sintoma "não é nada", sugerir mudar ou parar um remédio e pedir senha, código ou dados bancários.
- **Receitas e pedidos médicos** lidos pela IA só viram alarme ou consulta depois que a família confere (`criar_alarmes_da_receita`, `conferir_pedido`).
- **Limite diário de uso da IA** (`_shared/limites.ts`): 60 mensagens para a Lia por celular e 10 leituras de documento por conta. A contagem fica em `uso_ia`, sem guardar conteúdo.

## 5. Segredos

| Segredo | Onde fica | Quem usa |
|---|---|---|
| `LLM_API_KEY` | segredos das Edge Functions | `agente`, `ler-receita` |
| `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT` | segredos das Edge Functions (a pública também está em `packages/cliente/src/notificacoes.ts`, e pode) | envio de web push |
| `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEYS` | injetados pelo Supabase nas Edge Functions | funções que gravam como servidor |
| `project_url` e `service_role_key` do agendamento | **Vault** do Supabase | `pg_cron` chamando a `verificar-doses` |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | variáveis de ambiente da Vercel (públicas por definição) | apps |

- **Nenhum segredo no repositório.** O `.env` está no `.gitignore`, e o `.env.example` tem só os nomes. O script `scripts/checar-segredos.mjs` roda **em todo push e pull request** (`.github/workflows/ci.yml`) e barra arquivos `.env`, chaves privadas, chaves da Anthropic, chaves secretas do Supabase, JWT com papel `service_role` e valores atribuídos a segredos no código. Ele tem testes (`scripts/checar-segredos.test.mjs`) e roda localmente com `npm run checar:segredos`.
- A `verificar-doses` só aceita a chave de servidor (`_shared/autorizacao.ts`); é a única função com a verificação de JWT desligada, porque quem a chama é o `pg_cron`.
- **Conferência ao iniciar** (`_shared/ambiente.ts`): no começo de cada requisição, toda Edge Function confere os segredos que declarou. Sem um **obrigatório**, ela responde 503 com uma mensagem genérica e registra no log **quais nomes** faltam, nunca os valores. Um segredo **de recurso** ausente só desliga aquele recurso e gera um aviso: o "Preciso de ajuda" grava o alerta mesmo sem a chave de servidor (só o push fica desligado), e a Lia sem `LLM_API_KEY` cai na rede de segurança de palavras-chave, que continua avisando a família. Os requisitos de cada função estão em `REQUISITOS`, com testes em `_shared/ambiente.test.ts`.
- **Para trocar um segredo:** gere o novo valor no serviço, atualize em Supabase → Edge Functions → Secrets (ou no Vault, para o agendamento), publique de novo as funções que o usam e revogue o valor antigo. Ao trocar o par VAPID, troque também a chave pública em `packages/cliente/src/notificacoes.ts`.

## 6. Logs

Os logs das Edge Functions registram só **mensagens de erro e códigos de status** (por exemplo, "web push: resposta 410"), nunca a fala do idoso, os sintomas ou o conteúdo de documentos. Quando a revisão bloqueia uma resposta da Lia, o log guarda só o **motivo** ("deu diagnóstico"), não o texto.

- Erros da API da IA entram no log só com o **status e o tipo do erro** (por exemplo, "LLM 429 rate_limit_error"); o corpo da resposta fica de fora, porque pode repetir trechos do pedido (`_shared/logs.ts`).
- **Trava automática:** o teste `_shared/logs.test.ts` lê o código de todas as Edge Functions e falha se alguma chamada de log citar variáveis que carregam fala, histórico, sintomas, documentos, memória ou respostas da IA. Ele roda no `npm test` e no CI.

## 7. Exclusão de dados

"Apagar minha conta" (app da família, Ajustes → Sua conta) chama a Edge Function `apagar-conta`, que roda `apagar_conta` como servidor. A conta sai dos grupos, a responsabilidade passa para a próxima pessoa, e os pacientes em que ela era a única pessoa são **apagados com todos os arquivos**. Por último, o usuário é apagado do Auth. As tabelas usam `on delete cascade` a partir de `pacientes`.

## 8. Riscos conhecidos e próximos passos

Estes pontos ainda não estão resolvidos no MVP e ficam registrados de propósito:

1. **Reconhecimento de voz:** a Web Speech API depende do navegador. No Chrome, o áudio costuma ser enviado aos servidores do Google para virar texto, então não é processado só no aparelho. Próximo passo: avisar isso no consentimento "conversar com a Lia" e avaliar o reconhecimento no próprio aparelho quando o navegador oferecer.
2. **Contratos com os provedores:** formalizar os acordos de tratamento de dados com a Anthropic e o Supabase, e conferir nos termos de cada um a retenção e o uso dos dados enviados pela API, antes de usar com famílias reais.
3. **Minimização no prompt da Lia:** avaliar enviar à IA só o necessário em cada conversa (por exemplo, as condições de saúde apenas quando relevantes para entender a fala).
4. **Relatório de impacto (RIPD):** elaborar o relatório de impacto à proteção de dados pessoais, recomendado para tratamento de dados sensíveis em escala.
5. **Encarregado (DPO) e canal do titular:** hoje o canal é o suporte (cuida.suporte@gmail.com, resposta em até 1 dia útil). Antes do lançamento, nomear o encarregado e publicar a política de privacidade completa.
