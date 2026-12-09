import { useEffect, useRef, useState } from "react";
import { lookupClient } from "@/lib/waitlist.functions";

export type KnownClient = { name: string; visits: number; lastService: string; lastDate: string };

/**
 * Reconhecimento da cliente (Frente 1): quando o WhatsApp digitado tem
 * 10+ dígitos e o nome ainda está vazio, busca quem já agendou antes e
 * preenche o nome sozinho. Busca uma única vez por número digitado.
 */
export function useClientLookup(phone: string, name: string, setName: (name: string) => void) {
  const [known, setKnown] = useState<KnownClient | null>(null);
  const tried = useRef("");
  useEffect(() => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10 || name.trim() || tried.current === digits) return;
    tried.current = digits;
    let alive = true;
    lookupClient({ data: { phone } })
      .then((r) => {
        if (alive && r) {
          setKnown(r);
          setName(r.name);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // setName é estável (useState); a busca dispara só quando o telefone muda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);
  return { known };
}
