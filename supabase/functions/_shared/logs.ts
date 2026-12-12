// Regras de log das Edge Functions (docs/seguranca-e-lgpd.md, seção 6): o log guarda só mensagens de erro,
// códigos de status e motivos; nunca a fala do idoso, sintomas, conteúdo de documentos ou respostas da IA.

/**
 * Resume um erro da API do LLM para o log: status e o tipo do erro (ex.: "LLM 429 rate_limit_error").
 * O corpo da resposta não vai para o log, porque pode repetir trechos do pedido.
 */
export function resumoErroLlm(status: number, corpo: string): string {
  let tipo = '';
  try {
    const t = (JSON.parse(corpo) as { error?: { type?: unknown } })?.error?.type;
    if (typeof t === 'string' && /^[a-z_]{1,40}$/.test(t)) tipo = ` ${t}`;
  } catch {
    // corpo não é JSON: fica só o status
  }
  return `LLM ${status}${tipo}`;
}
