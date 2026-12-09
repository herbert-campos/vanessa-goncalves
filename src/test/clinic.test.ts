import { describe, expect, it } from "vitest";
import { CLINIC, CRM, INSTAGRAM_HANDLE, SERVICES, VANESSA_QUESTIONS, VANESSA_STARTERS, clinicKnowledge, isoDate, nextOpenDays, priceFor, slotsFor, visibleQuestions } from "@/lib/salon";
import { illuminatedCount } from "@/routes/index";

describe("Dra. Vanessa Gonçalves — dados do site", () => {
  it("tem as 2 consultas, sem preço publicado", () => {
    expect(SERVICES.map((s) => s.id)).toEqual(["primeira-consulta", "retorno"]);
    expect(SERVICES.every((s) => s.price === 0)).toBe(true);
    expect(SERVICES.every((s) => priceFor(s).price === 0)).toBe(true);
    expect(SERVICES.map((s) => s.name)).toEqual(["Primeira consulta", "Consulta de retorno"]);
  });

  it("durações são placeholder de 50 min", () => {
    expect(SERVICES.every((s) => s.duration === 50)).toBe(true);
  });

  it("não inventa cidade nem endereço", () => {
    expect(CLINIC.city).toBeNull();
    expect(CLINIC.address).toBeNull();
    expect(CLINIC.founder).toBe("Dra. Vanessa Gonçalves");
    expect(CRM).toBe("CRM-SP 275.643");
    expect(INSTAGRAM_HANDLE).toBe("vanessagoncalves.psiq");
  });

  it("o conhecimento da Bia nunca traz preço nem cidade inventada", () => {
    const k = clinicKnowledge();
    expect(k).toContain("CRM-SP 275.643");
    expect(k).toContain("NUNCA informe valores");
    expect(k).not.toContain("R$");
    expect(k).not.toContain("Interlagos");
    expect(k).not.toContain("Leila");
  });
});

describe("Dra. Vanessa Gonçalves — pergunta de modalidade", () => {
  it("modalidade (Online/Presencial) vale para as duas consultas", () => {
    const q = VANESSA_QUESTIONS.find((x) => x.id === "modalidade")!;
    expect(q.options).toEqual(["Online", "Presencial"]);
    expect(q.services).toEqual(["primeira-consulta", "retorno"]);
    for (const s of SERVICES) {
      expect(visibleQuestions(s, {}).map((x) => x.id)).toContain("modalidade");
    }
  });

  it("starters não falam de salão nem da Leila", () => {
    expect(VANESSA_STARTERS.length).toBeGreaterThan(0);
    expect(VANESSA_STARTERS.join(" ")).not.toContain("Leila");
    expect(VANESSA_STARTERS.join(" ")).not.toContain("sobrancelha");
  });
});

describe("Dra. Vanessa Gonçalves — agenda seg–sex 9h–18h (PLACEHOLDER)", () => {
  it("inclui segunda-feira como dia de atendimento", () => {
    expect(isoDate(nextOpenDays(1, new Date(2026, 10, 9, 9, 0))[0]!)).toBe("2026-11-09");
  });

  it("pula sábado e domingo para a segunda", () => {
    expect(isoDate(nextOpenDays(1, new Date(2026, 10, 14, 9, 0))[0]!)).toBe("2026-11-16");
    expect(isoDate(nextOpenDays(1, new Date(2026, 10, 15, 9, 0))[0]!)).toBe("2026-11-16");
  });

  it("horários vão das 9h às 17h30, de 30 em 30 min", () => {
    const s = slotsFor(new Date(2026, 10, 10), [], 30, new Date(2026, 10, 10, 8, 0));
    expect(s.length).toBe(18);
    expect(s[0]!.time).toBe("09:00");
    expect(s[s.length - 1]!.time).toBe("17:30");
  });
});

describe("iluminação do texto ao rolar", () => {
  it("acende proporcionalmente ao progresso", () => {
    expect(illuminatedCount(10, 0)).toBe(0);
    expect(illuminatedCount(10, 0.5)).toBe(5);
    expect(illuminatedCount(10, 1)).toBe(10);
    expect(illuminatedCount(10, 2)).toBe(10);
    expect(illuminatedCount(10, -1)).toBe(0);
    expect(illuminatedCount(0, 0.5)).toBe(0);
  });
});
