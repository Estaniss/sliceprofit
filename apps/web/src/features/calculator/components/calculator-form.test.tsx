import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ID, calculationData, options } from "../test-data";

const calculateAction = vi.fn();
vi.mock("@/server/actions/calculator", () => ({
  calculateAction: (...a: unknown[]) => calculateAction(...a),
}));

import { CalculatorForm } from "./calculator-form";

const fill = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const calculate = () => fireEvent.click(screen.getByRole("button", { name: "Calcular" }));

function fillValid() {
  fill("Horas de impressão", "4");
  fill("Minutos de impressão", "30");
  fill("Material 1", ID.material);
  fill("Consumo total por unidade (g)", "40,5");
}

const basePayload = {
  partName: "",
  quantity: 1,
  printerId: ID.printer,
  printTime: { hours: 4, minutes: 30 },
  materials: [{ materialId: ID.material, grams: "40.5", wasteIncludedInConsumption: false }],
  operations: [],
  extras: [],
  profileId: ID.profile,
  batchQuantities: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  calculateAction.mockResolvedValue({ ok: true, data: calculationData() });
});

describe("CalculatorForm: estrutura", () => {
  it("mostra as cinco seções do formulário, com impressora e perfil já escolhidos", () => {
    render(<CalculatorForm options={options} />);
    for (const title of [
      "1. Dados da peça",
      "2. Impressora e tempo",
      "3. Materiais",
      "4. Acabamentos e extras",
      "5. Configurações comerciais",
    ]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Impressora")).toHaveValue(ID.printer);
    expect(screen.getByLabelText("Perfil de precificação")).toHaveValue(ID.profile);
    expect(screen.getByLabelText("Quantidade")).toHaveValue("1");
  });

  it("impressoras não FDM aparecem desabilitadas", () => {
    render(<CalculatorForm options={options} />);
    expect(screen.getByRole("option", { name: /Mars 4 \(MSLA, não suportada\)/ })).toBeDisabled();
    expect(screen.getByRole("option", { name: "Ender 3" })).toBeEnabled();
  });

  it("resume o perfil escolhido e as despesas fixas mensais", () => {
    render(<CalculatorForm options={options} />);
    const summary = screen.getByTestId("profile-summary");
    expect(summary).toHaveTextContent("Margem 30%");
    expect(summary).toHaveTextContent("mão de obra R$ 30,00/h");
    expect(summary).toHaveTextContent("energia R$ 0,80/kWh");
    expect(summary).toHaveTextContent("Despesas fixas mensais: R$ 800,00");
  });
});

describe("CalculatorForm: validação", () => {
  it("campos obrigatórios aparecem como erro e nada é enviado", async () => {
    render(<CalculatorForm options={options} />);
    calculate();
    expect(await screen.findByText("Escolha o material.")).toBeInTheDocument();
    expect(screen.getByText("Informe o tempo de impressão.")).toBeInTheDocument();
    expect(screen.getByLabelText("Material 1")).toHaveAttribute("aria-invalid", "true");
    expect(calculateAction).not.toHaveBeenCalled();
  });

  it("sem nenhum material aparece o aviso da seção", async () => {
    render(<CalculatorForm options={options} />);
    fireEvent.click(screen.getByRole("button", { name: "Remover material 1" }));
    fill("Horas de impressão", "1");
    calculate();
    expect(await screen.findByText("Adicione ao menos um material.")).toBeInTheDocument();
    expect(calculateAction).not.toHaveBeenCalled();
  });

  it("valor ambíguo (1.800) é recusado com orientação", async () => {
    render(<CalculatorForm options={options} />);
    fillValid();
    fill("Consumo total por unidade (g)", "1.800");
    calculate();
    expect(await screen.findByText(/Valor ambíguo/)).toBeInTheDocument();
    expect(calculateAction).not.toHaveBeenCalled();
  });

  it("quantidades de simulação inválidas são recusadas", async () => {
    render(<CalculatorForm options={options} />);
    fillValid();
    fill("Simular outras quantidades (opcional)", "1, dez");
    calculate();
    expect(await screen.findByText(/inteiros separados por vírgula/)).toBeInTheDocument();
    expect(calculateAction).not.toHaveBeenCalled();
  });
});

describe("CalculatorForm: cálculo", () => {
  it("envia só IDs e quantidades (pt-BR convertido) e mostra o resultado na mesma página", async () => {
    render(<CalculatorForm options={options} />);
    fillValid();
    calculate();

    await waitFor(() => expect(calculateAction).toHaveBeenCalledTimes(1));
    expect(calculateAction).toHaveBeenCalledWith(basePayload);
    expect(await screen.findByRole("heading", { name: "Resultado" })).toBeInTheDocument();
    expect(screen.getByText("Preço sugerido").parentElement).toHaveTextContent("R$ 18,00");
  });

  it("operações, extras, simulação e perfil entram no pedido", async () => {
    render(<CalculatorForm options={options} />);
    fillValid();
    fireEvent.click(screen.getByRole("button", { name: "Adicionar operação" }));
    fill("Operação 1", ID.sanding);
    fill("Minutos da operação", "20");
    fireEvent.click(screen.getByRole("button", { name: "Adicionar item extra" }));
    fill("Item 1", ID.screw);
    fill(/^Quantidade \(un\)$/, "4");
    fill("Simular outras quantidades (opcional)", "1, 5, 10");
    calculate();

    await waitFor(() => expect(calculateAction).toHaveBeenCalledTimes(1));
    expect(calculateAction).toHaveBeenCalledWith({
      ...basePayload,
      operations: [{ operationId: ID.sanding, scope: "UNIT", minutes: "20" }],
      extras: [{ extraItemId: ID.screw, scope: "UNIT", quantity: "4" }],
      batchQuantities: [1, 5, 10],
    });
  });

  it("marcar 'perda já incluída' vai para o pedido", async () => {
    render(<CalculatorForm options={options} />);
    fillValid();
    fireEvent.click(screen.getByRole("checkbox"));
    calculate();
    await waitFor(() => expect(calculateAction).toHaveBeenCalledTimes(1));
    expect(calculateAction.mock.calls[0]?.[0].materials[0].wasteIncludedInConsumption).toBe(true);
  });

  it("adicionar e remover linhas de material", () => {
    render(<CalculatorForm options={options} />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar material" }));
    expect(screen.getByLabelText("Material 2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remover material 2" }));
    expect(screen.queryByLabelText("Material 2")).toBeNull();
  });
});

describe("CalculatorForm: linha de operação", () => {
  const addOperation = () => {
    render(<CalculatorForm options={options} />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar operação" }));
  };

  it("operação por tempo: campo de minutos com o tempo padrão como dica", () => {
    addOperation();
    fill("Operação 1", ID.sanding);
    expect(screen.getByLabelText("Minutos da operação")).toHaveAttribute("placeholder", "12");
    expect(screen.getByLabelText("Quando acontece")).toHaveValue("UNIT");
  });

  it("operação de valor fixo: mostra o valor e não pede minutos", () => {
    addOperation();
    fill("Operação 1", ID.packing);
    expect(screen.getByText("R$ 2,50")).toBeInTheDocument();
    expect(screen.queryByLabelText("Minutos da operação")).toBeNull();
  });

  it("'Preparação' já vem como uma vez no pedido", () => {
    addOperation();
    fill("Operação 1", ID.prep);
    expect(screen.getByLabelText("Quando acontece")).toHaveValue("JOB");
  });
});

describe("CalculatorForm: erros do servidor", () => {
  it("mapeia erros por campo (inclusive aninhados) e o erro geral", async () => {
    calculateAction.mockResolvedValue({
      ok: false,
      error: "Algo geral deu errado.",
      fieldErrors: {
        printerId: ["A impressora X usa SLA; só FDM é suportada."],
        "materials.0.grams": ["Consumo muito alto."],
        "printTime.hours": ["Tempo inválido."],
      },
    });
    render(<CalculatorForm options={options} />);
    fillValid();
    calculate();
    expect(await screen.findByText("Algo geral deu errado.")).toBeInTheDocument();
    expect(screen.getByText("A impressora X usa SLA; só FDM é suportada.")).toBeInTheDocument();
    expect(screen.getByText("Consumo muito alto.")).toBeInTheDocument();
    expect(screen.getByText("Tempo inválido.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Resultado" })).toBeNull();
  });
});

describe("CalculatorForm: recalcular sem sair da página", () => {
  it("mudar o formulário marca o resultado como desatualizado; calcular de novo limpa o aviso", async () => {
    render(<CalculatorForm options={options} />);
    fillValid();
    calculate();
    await screen.findByRole("heading", { name: "Resultado" });
    expect(screen.queryByText(/Você alterou o formulário/)).toBeNull();

    fill("Quantidade", "5");
    expect(await screen.findByText(/Você alterou o formulário/)).toBeInTheDocument();

    calculateAction.mockResolvedValue({ ok: true, data: calculationData({ quantity: 5 }) });
    calculate();
    await waitFor(() => expect(screen.queryByText(/Você alterou o formulário/)).toBeNull());
    expect(screen.getByText(/5 unidades/)).toBeInTheDocument();
  });

  it("aplicar desconto reenvia o MESMO pedido do último cálculo, com o desconto", async () => {
    render(<CalculatorForm options={options} />);
    fillValid();
    calculate();
    await screen.findByRole("heading", { name: "Resultado" });

    calculateAction.mockResolvedValue({
      ok: true,
      data: calculationData({ discount: { type: "PERCENT", value: "10" } }),
    });
    fill("Valor do desconto", "10");
    fireEvent.click(screen.getByRole("button", { name: "Aplicar desconto" }));

    await waitFor(() => expect(calculateAction).toHaveBeenCalledTimes(2));
    expect(calculateAction).toHaveBeenLastCalledWith({
      ...basePayload,
      discount: { type: "PERCENT", value: "10" },
    });
    expect(await screen.findByText(/Preço final:/)).toBeInTheDocument();

    // remover o desconto volta ao pedido sem a chave "discount"
    calculateAction.mockResolvedValue({ ok: true, data: calculationData() });
    const remove = screen.getByRole("button", { name: "Remover desconto" });
    await waitFor(() => expect(remove).toBeEnabled());
    fireEvent.click(remove);
    await waitFor(() => expect(calculateAction).toHaveBeenCalledTimes(3));
    expect(calculateAction).toHaveBeenLastCalledWith(basePayload);
  });

  it("erro do servidor no desconto aparece no bloco de desconto, sem perder o resultado", async () => {
    render(<CalculatorForm options={options} />);
    fillValid();
    calculate();
    await screen.findByRole("heading", { name: "Resultado" });

    calculateAction.mockResolvedValue({
      ok: false,
      fieldErrors: { "discount.value": ["O percentual não pode passar de 100%."] },
    });
    fill("Valor do desconto", "150");
    fireEvent.click(screen.getByRole("button", { name: "Aplicar desconto" }));
    const alert = await screen.findByText("O percentual não pode passar de 100%.");
    expect(
      within(alert.closest("section") as HTMLElement).getByText("Preço sugerido"),
    ).toBeInTheDocument();
  });
});
