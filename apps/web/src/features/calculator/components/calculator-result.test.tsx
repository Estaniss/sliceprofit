import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculationData } from "../test-data";
import { CalculatorResult } from "./calculator-result";

const onDiscount = vi.fn();
const renderResult = (
  data = calculationData(),
  extra: Partial<Parameters<typeof CalculatorResult>[0]> = {},
) =>
  render(
    <CalculatorResult
      data={data}
      stale={false}
      discountPending={false}
      onDiscount={onDiscount}
      {...extra}
    />,
  );

const figure = (label: string) => screen.getByText(label).parentElement as HTMLElement;

beforeEach(() => vi.clearAllMocks());

describe("CalculatorResult", () => {
  it("mostra os cinco números principais do cenário A (feito à mão), em pt-BR", () => {
    renderResult();
    expect(figure("Custo de fabricação")).toHaveTextContent("R$ 10,80");
    expect(figure("Preço mínimo")).toHaveTextContent("R$ 12,00");
    expect(figure("Preço sugerido")).toHaveTextContent("R$ 18,00");
    expect(figure("Lucro estimado")).toHaveTextContent("R$ 5,40");
    expect(figure("Margem efetiva")).toHaveTextContent("30,00%");
    expect(figure("Margem efetiva")).toHaveTextContent("Alvo: 30,00%");
    expect(
      screen.getByText(/Suporte de fone · Ender 3 · perfil Venda direta · 1 unidade/),
    ).toBeInTheDocument();
  });

  it("composição do custo mostra só linhas com valor e o total", () => {
    renderResult();
    const table = screen.getByRole("table", { name: /Composição do custo/ });
    expect(within(table).getByRole("row", { name: /Depreciação da impressora/ })).toHaveTextContent(
      "R$ 2,00",
    );
    expect(within(table).getByRole("row", { name: /Energia elétrica/ })).toHaveTextContent(
      "R$ 0,80",
    );
    expect(within(table).getByRole("row", { name: /Manutenção da impressora/ })).toHaveTextContent(
      "R$ 3,00",
    );
    expect(within(table).getByRole("row", { name: /Materiais/ })).toHaveTextContent("R$ 5,00");
    expect(within(table).getByRole("row", { name: /Custo total/ })).toHaveTextContent("R$ 10,80");
    expect(within(table).queryByText(/Falhas de impressão/)).toBeNull();
    expect(within(table).queryByText(/Extras do pedido/)).toBeNull();
  });

  it("impostos e taxas sobre o preço sugerido (só os que existem)", () => {
    renderResult();
    const table = screen.getByRole("table", { name: /Impostos e taxas/ });
    expect(within(table).getByRole("row", { name: /Impostos/ })).toHaveTextContent("R$ 1,08");
    expect(within(table).getByRole("row", { name: /Taxa de pagamento/ })).toHaveTextContent(
      "R$ 0,72",
    );
    expect(within(table).queryByText(/marketplace/)).toBeNull();
  });

  it("vários itens: mostra unitário e total do pedido; um item: não repete", () => {
    const { unmount } = renderResult(calculationData({ quantity: 5 }));
    expect(figure("Preço sugerido")).toHaveTextContent("Total do pedido");
    expect(figure("Custo de fabricação")).toHaveTextContent("por unidade");
    unmount();
    renderResult(calculationData({ quantity: 1 }));
    expect(figure("Preço sugerido")).not.toHaveTextContent("Total do pedido");
  });

  it("tabela de simulação por quantidade", () => {
    renderResult(calculationData({ batches: [1, 10, 100] }));
    const table = screen.getByRole("table", { name: /Simulação por quantidade/ });
    expect(within(table).getAllByRole("row")).toHaveLength(4); // cabeçalho + 3 quantidades
    expect(within(table).getByRole("row", { name: /^10\b/ })).toHaveTextContent("R$");
  });

  it("aviso de resultado desatualizado", () => {
    renderResult(calculationData(), { stale: true });
    expect(screen.getByRole("status")).toHaveTextContent(/Clique em Calcular/);
  });

  describe("desconto", () => {
    const type = (value: string) =>
      fireEvent.change(screen.getByLabelText("Valor do desconto"), { target: { value } });
    const apply = () => fireEvent.click(screen.getByRole("button", { name: "Aplicar desconto" }));

    it("converte pt-BR e pede o desconto ao servidor", () => {
      renderResult();
      type("12,5");
      apply();
      expect(onDiscount).toHaveBeenCalledWith({ type: "PERCENT", value: "12.5" });
    });

    it("valor em reais", () => {
      renderResult();
      fireEvent.change(screen.getByLabelText("Tipo de desconto"), { target: { value: "AMOUNT" } });
      type("1,50");
      apply();
      expect(onDiscount).toHaveBeenCalledWith({ type: "AMOUNT", value: "1.50" });
    });

    it("não chama o servidor com valor vazio ou ambíguo", () => {
      renderResult();
      apply();
      expect(screen.getByRole("alert")).toHaveTextContent("Informe o valor do desconto.");
      type("1.000");
      apply();
      expect(screen.getByRole("alert")).toHaveTextContent(/ambíguo/);
      expect(onDiscount).not.toHaveBeenCalled();
    });

    it("mostra o preço final, lucro e margem após o desconto", () => {
      renderResult(calculationData({ discount: { type: "PERCENT", value: "10" } }));
      // 18,00 − 10% = 16,20; lucro 16,20 − 0,97 (6%) − 0,65 (4%) − 10,80 = 3,78
      expect(screen.getByText(/Preço final:/).parentElement).toHaveTextContent("R$ 16,20");
      expect(screen.getByText(/Preço final:/).parentElement).toHaveTextContent("R$ 3,78");
      expect(screen.queryByText(/foi\s+limitado ao mínimo/)).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Remover desconto" }));
      expect(onDiscount).toHaveBeenCalledWith(null);
    });

    it("avisa quando o desconto foi limitado ao preço mínimo", () => {
      renderResult(calculationData({ discount: { type: "PERCENT", value: "60" } }));
      expect(screen.getByText(/foi\s+limitado ao mínimo/)).toHaveTextContent("R$ 7,20");
      expect(screen.getByText(/Preço final:/).parentElement).toHaveTextContent("R$ 12,00");
    });

    it("mostra erro do servidor e desabilita o botão enquanto aplica", () => {
      renderResult(calculationData(), {
        discountError: "Desconto inválido.",
        discountPending: true,
      });
      expect(screen.getByRole("alert")).toHaveTextContent("Desconto inválido.");
      expect(screen.getByRole("button", { name: "Aplicando…" })).toBeDisabled();
    });
  });
});
