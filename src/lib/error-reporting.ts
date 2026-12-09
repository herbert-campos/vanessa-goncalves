/**
 * Relatório local de erros de runtime (console). A Vanessa não envia
 * erros para nenhum serviço externo: o erro só é registrado no console
 * do navegador/servidor para depuração.
 */
export function reportError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof console !== "undefined") {
    console.error("[Vanessa] erro capturado", error, context);
  }
}
