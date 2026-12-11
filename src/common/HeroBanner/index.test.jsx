import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/common/BannerNav", () => ({ default: () => null }));
vi.mock("@/common/Button", () => ({ default: () => null }));

import HeroBanner from "./index";

afterEach(cleanup);

describe("HeroBanner layout", () => {
  it("reserves the source image aspect ratio for medium desktop banners", () => {
    const { container } = render(
      <HeroBanner
        image="/assets/About/about-banner-new.jpeg"
        title="About Pixel Eye"
      />,
    );

    const frame = container.querySelector('[class*="bannerFrame"]');
    expect(frame.style.getPropertyValue("--hero-aspect-ratio")).toBe("1390 / 618");
    expect(frame.style.aspectRatio).toBe("");
  });
});
