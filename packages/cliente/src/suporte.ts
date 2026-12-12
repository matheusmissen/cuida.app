// Suporte do Cuida: o único contato oficial é este e-mail (usado no app da família, no do idoso e na página /sobre).

export const EMAIL_SUPORTE = 'cuida.suporte@gmail.com';
export const ASSUNTO_SUPORTE = 'Suporte Cuida';

/** Link mailto: com o assunto já preenchido. */
export function linkDeSuporte(): string {
  return `mailto:${EMAIL_SUPORTE}?subject=${encodeURIComponent(ASSUNTO_SUPORTE)}`;
}

/** Endereço do app do idoso sem "https://" e sem a barra final, para mostrar na tela. */
export function enderecoParaMostrar(link: string): string {
  return link.replace(/^https?:\/\//, '').replace(/\/$/, '');
}
