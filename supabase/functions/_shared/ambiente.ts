// Validação dos segredos e variáveis de ambiente das Edge Functions (docs/seguranca-e-lgpd.md, seção 5).
//
// Cada função declara o que precisa em dois grupos:
// - obrigatórias: sem elas a função não consegue fazer nada; responde 503 e registra no log QUAIS nomes
//   faltam (nunca os valores);
// - de recurso: ligam um recurso que tem plano B (push, IA). Sem elas a função segue e registra um aviso.
//   Ex.: o "Preciso de ajuda" grava o alerta só com a chave anon; a chave de servidor é só para o push.
//   A Lia sem LLM_API_KEY cai na rede de segurança de palavras-chave, que continua avisando a família.
//
// Lógica pura (sem Deno), testada em ambiente.test.ts.

export type LerVariavel = (nome: string) => string | undefined | null;

export interface Requisitos {
  obrigatorias: readonly string[];
  deRecurso?: readonly string[];
}

export const REQUISITOS = {
  agente: {
    obrigatorias: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
    deRecurso: ['LLM_API_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'],
  },
  'ler-receita': {
    obrigatorias: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'LLM_API_KEY'],
  },
  'pedir-ajuda': {
    obrigatorias: ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
    deRecurso: ['SUPABASE_SERVICE_ROLE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'],
  },
  'registrar-checkin': {
    obrigatorias: ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
    deRecurso: ['SUPABASE_SERVICE_ROLE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'],
  },
  'reenviar-lembrete': {
    obrigatorias: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
    deRecurso: ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'],
  },
  'apagar-conta': {
    obrigatorias: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
  },
  'verificar-doses': {
    // A chave de servidor pode vir como SUPABASE_SERVICE_ROLE_KEY ou SUPABASE_SECRET_KEYS (_shared/autorizacao.ts);
    // a própria função recusa a chamada se nenhuma existir.
    obrigatorias: ['SUPABASE_URL'],
    deRecurso: ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'],
  },
} as const satisfies Record<string, Requisitos>;

export type NomeFuncao = keyof typeof REQUISITOS;

export interface ConferenciaAmbiente {
  ok: boolean;
  /** Obrigatórias ausentes ou vazias (só os nomes). */
  faltando: string[];
  /** De recurso ausentes ou vazias (só os nomes). */
  recursosDesligados: string[];
}

const presente = (v: string | undefined | null) => typeof v === 'string' && v.trim().length > 0;

export function conferirAmbiente(req: Requisitos, ler: LerVariavel): ConferenciaAmbiente {
  const faltando = req.obrigatorias.filter((n) => !presente(ler(n)));
  const recursosDesligados = (req.deRecurso ?? []).filter((n) => !presente(ler(n)));
  return { ok: faltando.length === 0, faltando, recursosDesligados };
}

/** Lê uma variável obrigatória já conferida. Lança erro (sem o valor) se mesmo assim estiver vazia. */
export function exigir(ler: LerVariavel, nome: string): string {
  const v = ler(nome);
  if (!presente(v)) throw new Error(`variável de ambiente ausente: ${nome}`);
  return v as string;
}

/** Mensagem de log da conferência: só nomes, nunca valores. null quando não há nada a registrar. */
export function mensagemDoAmbiente(funcao: string, c: ConferenciaAmbiente): string | null {
  const partes: string[] = [];
  if (c.faltando.length) partes.push(`configuração incompleta, faltam: ${c.faltando.join(', ')}`);
  if (c.recursosDesligados.length) partes.push(`recursos desligados, faltam: ${c.recursosDesligados.join(', ')}`);
  return partes.length ? `${funcao}: ${partes.join('; ')}` : null;
}

/** Corpo devolvido ao app quando falta configuração obrigatória: genérico, sem nomes nem valores. */
export const ERRO_CONFIGURACAO = { erro: 'serviço temporariamente indisponível' } as const;

const jaAvisado = new Set<string>();

/**
 * Confere o ambiente no começo de cada requisição. Registra no log (uma vez por instância e por mensagem)
 * o que falta, só com nomes. Devolve `true` se a função pode seguir.
 */
export function ambientePronto(
  funcao: NomeFuncao,
  ler: LerVariavel,
  log: { warn: (m: string) => void; error: (m: string) => void } = console,
): boolean {
  const c = conferirAmbiente(REQUISITOS[funcao], ler);
  const msg = mensagemDoAmbiente(funcao, c);
  if (msg && !jaAvisado.has(msg)) {
    jaAvisado.add(msg);
    (c.ok ? log.warn : log.error)(msg);
  }
  return c.ok;
}
