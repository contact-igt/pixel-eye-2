import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/component/Blog/BlogFirstBanner", () => ({ default: () => null }));
vi.mock("@/common/Blog/BlogRenderer", () => ({ default: () => null }));
vi.mock("@/common/Blog/BlogSeo", () => ({ default: () => null }));

import BlogDetailPage from "./index";

afterEach(cleanup);

describe("BlogDetailPage", () => {
  it("does not append a related treatment information box", () => {
    const { container } = render(
      <BlogDetailPage blog={{ slug: "common-myths-about-eye-injections" }} />,
    );

    expect(container.textContent).not.toContain("Related information:");
    expect(container.querySelector('a[href="/service/retina"]')).toBeNull();
  });
});
