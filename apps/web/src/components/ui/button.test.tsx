import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("renderiza com type=button por padrão (não envia formulários por acidente)", () => {
    render(<Button>Salvar</Button>);
    expect(screen.getByRole("button", { name: "Salvar" })).toHaveAttribute("type", "button");
  });

  it("dispara onClick e respeita disabled", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Calcular</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Calcular" }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled>
        Calcular
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Calcular" })).toBeDisabled();
  });

  it("aplica a variante solicitada", () => {
    render(<Button variant="destructive">Excluir</Button>);
    expect(screen.getByRole("button", { name: "Excluir" })).toHaveClass("bg-destructive");
  });
});
