import { describe, expect, it } from "vitest";
import { awayClients, clientInsights, phoneKey, rankClients, type BookingLike } from "@/lib/clients";
import { slotsFor } from "@/lib/salon";

const b = (o: Partial<BookingLike>): BookingLike => ({ client_name: "Ana", phone: "11999990000", service: "Escova", price: 77, booking_date: "2026-10-01", status: "concluido", ...o });
const TODAY = "2026-10-29";

describe("client insights", () => {
  it("treats the same phone with +55 and formatting as one client", () => {
    expect(phoneKey("+55 (11) 99999-0000")).toBe(phoneKey("11999990000"));
    const list = clientInsights([b({}), b({ phone: "+55 11 99999-0000", booking_date: "2026-10-10" })], TODAY);
    expect(list).toHaveLength(1);
    expect(list[0]!.visits).toBe(2);
  });

  it("does not count cancelled, pending or future bookings as visits", () => {
    const [c] = clientInsights([b({ status: "cancelado" }), b({ status: "pendente" }), b({ booking_date: "2026-11-05", status: "confirmado" }), b({ booking_date: "2026-10-20" })], TODAY);
    expect(c!.visits).toBe(1);
    expect(c!.cancellations).toBe(1);
    expect(c!.nextBooking).toBe("2026-11-05");
  });

  it("ranks the client with most visits first", () => {
    const list = clientInsights([b({ phone: "1", client_name: "Bia" }), b({ phone: "2", client_name: "Carla" }), b({ phone: "2", client_name: "Carla", booking_date: "2026-10-15" })], TODAY);
    expect(rankClients(list).map((c) => c.name)).toEqual(["Carla", "Bia"]);
  });

  it("lists clients away 45+ days without a future booking", () => {
    const list = clientInsights([
      b({ phone: "1", client_name: "Sumida", booking_date: "2026-08-01" }),
      b({ phone: "2", client_name: "Recente", booking_date: "2026-10-20" }),
      b({ phone: "3", client_name: "Voltando", booking_date: "2026-07-01" }),
      b({ phone: "3", client_name: "Voltando", booking_date: "2026-11-10", status: "pendente" }),
    ], TODAY);
    expect(awayClients(list, 45).map((c) => c.name)).toEqual(["Sumida"]);
    expect(awayClients(list, 45)[0]!.daysAway).toBe(89);
  });
});

describe("availability", () => {
  const tue = new Date("2026-11-03T12:00:00");
  it("opens every time when nothing is booked", () => {
    expect(slotsFor(tue).every((s) => s.free)).toBe(true);
  });
  it("blocks the times covered by an existing booking", () => {
    const s = slotsFor(tue, [{ time: "10:00", duration: 90 }]);
    const free = (t: string) => s.find((x) => x.time === t)!.free;
    expect([free("10:00"), free("10:30"), free("11:00")]).toEqual([false, false, false]);
    expect(free("11:30")).toBe(true);
  });
  it("blocks a start time whose service would run into a later booking", () => {
    const s = slotsFor(tue, [{ time: "14:00", duration: 60 }], 120);
    expect(s.find((x) => x.time === "12:30")!.free).toBe(false);
    expect(s.find((x) => x.time === "12:00")!.free).toBe(true);
  });
});
