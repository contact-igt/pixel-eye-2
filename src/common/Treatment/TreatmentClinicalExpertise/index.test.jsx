import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TreatmentClinicalExpertise from "@/common/Treatment/TreatmentClinicalExpertise";

describe("TreatmentClinicalExpertise CDN assets", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("serves a mapped specialist image from the CDN", () => {
    vi.stubEnv("NEXT_PUBLIC_ASSET_CDN_URL", "https://cdn.example.test");
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );

    render(
      <TreatmentClinicalExpertise
        data={{
          title: "Our specialists",
          intro: "Meet our team.",
          doctors: [
            {
              name: "Dr. Abdul Rasheed",
              description: "Eye surgeon.",
              image: "/assets/Home/specialist1.png",
            },
          ],
        }}
      />,
    );

    expect(screen.getByRole("img", { name: "Dr. Abdul Rasheed" })).toHaveAttribute(
      "src",
      "https://cdn.example.test/pixel-eye-website/v1/home/specialist1.webp",
    );
  });
});
