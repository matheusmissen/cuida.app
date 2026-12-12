# Modelo de segurança do Cuida

## Ativos

- **Dados de saúde** do idoso (check-ins, sintomas, remédios, receitas, pedidos médicos, consultas):
  dado pessoal sensível (LGPD art. 5º, II; art. 11).
- **Vínculo idoso ↔ família** (grupo de cuidado) e alertas.
- **Segredos de servidor**: `LLM_API_KEY`, `VAPID_PRIVATE_KEY`, chaves de servidor do Supabase.

## Fronteiras de confiança

| Componente | Confiança | Credencial |
| --- | --- | --- |
| Apps (navegador) | nenhuma | chave anon pública + JWT do usuário (login anônimo do aparelho do idoso; e-mail para a família) |
| Edge Functions chamadas pelos apps | parcial | repassam o JWT do usuário ao Supabase, então a RLS decide o acesso |
| `verificar-doses` (pg_cron) | servidor | só aceita chave de servidor (`_shared/autorizacao.ts`); por isso `verify_jwt = false` |
| Postgres | servidor | RLS em todas as tabelas; políticas `to authenticated` |
| LLM | não confiável | só recebe texto; a saída vira dados estruturados validados e passa por `agente/revisao.ts` |

## Controles

- **Autorização no banco:** RLS ativa em todas as tabelas. As funções de checagem (`e_cuidador`,
  `e_cuidador_principal`, `e_paciente`, `ve_saude`) são `security definer` com
  `set search_path = ''` e não são executáveis pelo papel `anon`.
- **Segredos:** nenhum segredo no repositório nem no histórico (`.env` no `.gitignore`;
  `.env.example` só com nomes). Os apps só conhecem a chave anon.
- **Storage:** buckets `documentos` e `remedios` privados; acesso por políticas ligadas ao grupo de cuidado.
- **IA:** a IA não decide alertas (código determinístico em `packages/regras`). Respostas da Lia
  passam por revisão que bloqueia diagnóstico, "não é nada", mudança de remédio e pedido de senha.
  Limite diário de uso por aparelho e por conta (`contar_uso_ia`) contra abuso de custo.
- **LGPD:** consentimento por finalidade (guardar, mostrar à família, conversar com a IA),
  revogável em "Minha privacidade"; exclusão de conta (`apagar-conta`); a conta de demonstração é
  protegida contra exclusão e usa só dados fictícios.

## Decisões conscientes (riscos aceitos)

- **CORS `Access-Control-Allow-Origin: *` nas Edge Functions:** a autenticação é por cabeçalho
  `Authorization: Bearer <JWT>`, não por cookie, então outra origem não consegue agir em nome do
  usuário sem o token. Sem o JWT, a RLS devolve nada. Mantido para os PWAs funcionarem em
  qualquer domínio de preview da Vercel.
- **Chave anon e chave pública VAPID no front-end:** são públicas por definição; a proteção dos
  dados é a RLS, e a chave privada VAPID fica só nos secrets do servidor.
- **Vulnerabilidades moderadas restantes em `npm audit`** (`minimatch`, `css-what`/`css-select`
  via `expo` e `react-native-svg`): são dependências de build ou de renderização de SVG estático
  (QR code), sem entrada do usuário. Corrigir exige subir versão major do Expo/react-native-svg,
  o que fica para depois do hackathon. Não há vulnerabilidade critical ou high em dependências de
  produção.

## Fora do escopo do MVP

- Auditoria de acesso por registro (quem da família viu o quê).
- Criptografia de campo além da criptografia em repouso do Supabase.
