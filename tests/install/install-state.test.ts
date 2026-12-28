import { describe, expect, it } from "vitest";

import { isInsideApp, mayOffer, readPhone } from "@/features/install/use-install-state";

const DAY = 24 * 60 * 60_000;
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 Chrome/159.0.0.0";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";

describe("the offer to install", () => {
  it("is shown the first time, rests after it was closed, and gives up after the second time", () => {
    expect(mayOffer(null, 0)).toBe(true);
    expect(mayOffer("1000", 1000 + DAY)).toBe(false);
    expect(mayOffer("1000", 1000 + 4 * DAY)).toBe(true);
    expect(mayOffer(`1000,${4 * DAY}`, 400 * DAY)).toBe(false);
  });
  it("is never shown after the app was installed", () => {
    expect(mayOffer("done", 400 * DAY)).toBe(false);
  });
});

describe("the phone", () => {
  it("is known by the browser", () => {
    expect(readPhone(IPHONE, 5)).toBe("iphone");
    expect(readPhone(ANDROID, 5)).toBe("android");
    expect(readPhone(MAC, 5)).toBe("iphone"); // An iPad.
    expect(readPhone(MAC, 0)).toBeNull();
  });
  it("cannot install from the browser inside another app", () => {
    expect(isInsideApp(IPHONE)).toBe(false);
    expect(isInsideApp(`${IPHONE} Mobile/22H20 Instagram 400.0`)).toBe(true);
    expect(isInsideApp(`${ANDROID} [FB_IAB/FB4A;FBAV/500.0]`)).toBe(true);
  });
});
