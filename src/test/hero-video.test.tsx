import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeroVideo } from "@/components/HeroVideo";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe("Background video recovery", () => {
  it("restarts interrupted playback within three seconds", async () => {
    vi.useFakeTimers();
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    render(<HeroVideo poster="/photo.jpg" />);
    await act(async () => {});
    const initialCalls = play.mock.calls.length;
    expect(initialCalls).toBeGreaterThan(0);
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(play.mock.calls.length).toBeGreaterThan(initialCalls);
  });

  it("retries blocked autoplay when the client touches the page", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play")
      .mockRejectedValueOnce(new Error("Autoplay blocked"))
      .mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    render(<HeroVideo poster="/photo.jpg" />);
    await act(async () => {});
    expect(play).toHaveBeenCalledTimes(1);
    await act(async () => { document.dispatchEvent(new Event("touchstart")); });
    expect(play).toHaveBeenCalledTimes(2);
  });

  it.each(["touchstart", "touchmove", "touchend", "pointerdown", "click", "scroll", "wheel"])(
    "immediately retries on %s even while initial play is pending",
    async (gesture) => {
      const play = vi.spyOn(HTMLMediaElement.prototype, "play")
        .mockImplementationOnce(() => new Promise<void>(() => {}))
        .mockResolvedValue();
      vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
      render(<HeroVideo poster="/photo.jpg" />);
      expect(play).toHaveBeenCalledTimes(1);
      await act(async () => { window.dispatchEvent(new Event(gesture)); });
      expect(play).toHaveBeenCalledTimes(2);
    },
  );
});