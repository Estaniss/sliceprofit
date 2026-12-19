import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

let pathname = "/app";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import { AppNav, type NavItem } from "./app-nav";

const items: NavItem[] = [
  { href: "/app", label: "Início", icon: "home" },
  { href: "/app/impressoras", label: "Impressoras", icon: "printers" },
  { href: "/app/materiais", label: "Materiais", icon: "materials" },
];

describe("AppNav", () => {
  it("marca só a página atual (Início é exato, não prefixo)", () => {
    pathname = "/app";
    const { unmount } = render(<AppNav items={items} orientation="vertical" />);
    expect(screen.getByRole("link", { name: "Início" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Impressoras" })).not.toHaveAttribute("aria-current");
    unmount();

    pathname = "/app/impressoras/abc";
    render(<AppNav items={items} orientation="horizontal" />);
    expect(screen.getByRole("link", { name: "Impressoras" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Início" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("navigation", { name: "Principal" })).toBeInTheDocument();
  });
});
