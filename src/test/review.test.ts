import { describe, expect, it } from "vitest";
import { reviewMessage, reviewWaLink } from "../lib/review";

const LINK = "https://g.page/r/exemplo";

describe("reviewMessage", () => {
  it("inclui o link de avaliação quando há link", () => {
    const msg = reviewMessage("Ana Souza", LINK);
    expect(msg).toContain("Oi, Ana!");
    expect(msg).toContain(LINK);
    expect(msg).toContain("Dra. Vanessa");
  });

  it("sai sem link quando não há link configurado", () => {
    const msg = reviewMessage("Ana Souza", "");
    expect(msg).toContain("Oi, Ana!");
    expect(msg).toContain("avaliação no Google");
    expect(msg).not.toContain("http");
  });

  it("ignora espaços em branco no link", () => {
    expect(reviewMessage("Ana", "   ")).not.toContain("http");
  });
});

describe("reviewWaLink", () => {
  it("monta o wa.me com o número e a mensagem codificada", () => {
    const href = reviewWaLink("Ana Souza", "(11) 98888-7777", LINK);
    expect(href.startsWith("https://wa.me/5511988887777?text=")).toBe(true);
    const text = decodeURIComponent(href.split("text=")[1]);
    expect(text).toContain(LINK);
    expect(text).toContain("Oi, Ana!");
  });

  it("sem link, a mensagem do wa.me não tem URL", () => {
    const href = reviewWaLink("Ana Souza", "11988887777", "");
    const text = decodeURIComponent(href.split("text=")[1]);
    expect(text).not.toContain("http");
  });
});
