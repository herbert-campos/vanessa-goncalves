import { AiChat } from "./AiChat";

/**
 * Consultoria da Dra. Vanessa: só conversa com a Bia.
 * (A antiga consultoria com análise de foto e a simulação de visual foram
 * removidas: não fazem sentido para psiquiatria.)
 */
export function BiaConsult({ onBook }: { onBook: (serviceId: string) => void }) {
  void onBook;
  return (
    <div className="h-[560px] overflow-hidden rounded-3xl border border-border bg-card shadow-card">
      <AiChat />
    </div>
  );
}
