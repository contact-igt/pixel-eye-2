import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AssetImage from "@/common/AssetImage";
import ASSET_MANIFEST from "@/lib/assetManifest";
import { getAssetObjectKey, getAssetUrl } from "@/lib/assets";

/* eslint-disable @next/next/no-img-element */
vi.mock("next/image", () => ({
  default: (props) => <img data-testid="next-image" {...props} alt={props.alt || ""} />,
}));

describe("asset CDN mapping", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("maps only explicitly approved asset paths", () => {
    expect(Object.keys(ASSET_MANIFEST)).toHaveLength(35);
    expect(getAssetObjectKey("/assets/Home/person1_1.png")).toBe(
      "pixel-eye-website/v1/home/person1_1.webp",
    );
    expect(getAssetObjectKey("/assets/Home/not-approved.png")).toBeNull();
  });

  it("renders a single responsive image request source for a mapped variant", () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_CDN_URL", "https://cdn.example.test");
    render(
      <AssetImage
        src="/assets/Header/brandlogo.png"
        sources={[
          {
            src: "/assets/Header/brandlogomb.png",
            fallbackSrc: "/assets/Header/brandlogomb.png",
            media: "(max-width: 991px)",
          },
        ]}
        alt="Pixel Eye Hospital"
      />,
    );

    expect(document.querySelectorAll("picture img")).toHaveLength(1);
    expect(document.querySelector("picture source")).toHaveAttribute(
      "srcset",
      "https://cdn.example.test/pixel-eye-website/v1/header/brandlogomb.webp",
    );
    expect(screen.getByRole("img", { name: "Pixel Eye Hospital" })).toHaveAttribute(
      "src",
      "https://cdn.example.test/pixel-eye-website/v1/header/brandlogo.webp",
    );
  });

  it("encodes object key path segments and supports a configurable origin", () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_CDN_URL", "https://cdn.example.test/");

    expect(getAssetUrl("/assets/Appointment/Clip path group.png")).toBe(
      "https://cdn.example.test/pixel-eye-website/v1/appointment/Clip%20path%20group.webp",
    );
    expect(getAssetUrl("/assets/Home/not-approved.png")).toBe(
      "/assets/Home/not-approved.png",
    );
  });

  it("keeps unmapped images on the Next image pipeline", () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_CDN_URL", "https://cdn.example.test");
    render(<AssetImage src="/assets/Home/not-approved.png" alt="Local image" />);

    expect(screen.getByTestId("next-image")).toHaveAttribute(
      "src",
      "/assets/Home/not-approved.png",
    );
  });

  it("falls back once to the original local asset when the CDN image fails", () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_CDN_URL", "https://cdn.example.test");
    render(<AssetImage src="/assets/Home/person1_1.png" alt="Patient" />);

    const cdnImage = screen.getByRole("img", { name: "Patient" });
    expect(cdnImage).toHaveAttribute(
      "src",
      "https://cdn.example.test/pixel-eye-website/v1/home/person1_1.webp",
    );

    fireEvent.error(cdnImage);

    expect(screen.getByRole("img", { name: "Patient" })).toHaveAttribute(
      "src",
      "/assets/Home/person1_1.png",
    );
    expect(screen.getByRole("img", { name: "Patient" })).toHaveAttribute(
      "data-asset-fallback",
      "true",
    );
  });

  it("detects a CDN image that failed before hydration attached its error handler", async () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_CDN_URL", "https://cdn.example.test");
    const complete = vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    const naturalWidth = vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);

    try {
      render(<AssetImage src="/assets/Home/person1_1.png" alt="Patient" />);

      await waitFor(() => {
        expect(screen.getByRole("img", { name: "Patient" })).toHaveAttribute(
          "src",
          "/assets/Home/person1_1.png",
        );
      });
    } finally {
      complete.mockRestore();
      naturalWidth.mockRestore();
    }
  });

  it("removes responsive CDN sources after failure and uses the local viewport variant", () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_CDN_URL", "https://cdn.example.test");
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true });

    try {
      render(
        <AssetImage
          src="/assets/Home/hero-banner-new.jpeg"
          sources={[
            {
              src: "/assets/Home/home-banner-mb-new.jpeg",
              fallbackSrc: "/assets/Home/home-banner-mb-new.jpeg",
              media: "(max-width: 767px)",
            },
          ]}
          alt="Hero"
        />,
      );

      fireEvent.error(screen.getByRole("img", { name: "Hero" }));

      expect(screen.getByRole("img", { name: "Hero" })).toHaveAttribute(
        "src",
        "/assets/Home/home-banner-mb-new.jpeg",
      );
      expect(document.querySelector("picture source")).toBeNull();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
