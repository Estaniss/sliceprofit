#!/usr/bin/env python3
"""
Implementação de REFERÊNCIA do motor de precificação, independente do código TypeScript.

Escrita a partir das regras do prompt (docs/pricing-rules.md), com frações exatas (sem decimal.js,
sem ponto flutuante). Gera src/__fixtures__/golden.json: cenários de entrada + resultados esperados
que os testes do motor comparam campo a campo. Se motor e referência divergirem, um dos dois
tem um erro de regra.

Uso:  python3 reference/reference.py   (regrava src/__fixtures__/golden.json, seed fixa)
"""
import json
import math
import os
import random
from fractions import Fraction as F


def num(text):
    return F(text)  # "0.1" -> 1/10 exato


def half_up(x, places):
    """Arredonda para `places` casas, meio AFASTANDO de zero (igual ao ROUND_HALF_UP do decimal.js)."""
    scale = 10**places
    sign = -1 if x < 0 else 1
    return F(sign * math.floor(abs(x) * scale + F(1, 2)), scale)


def ceil_to(x, places):
    scale = 10**places
    return F(math.ceil(x * scale), scale)


def fixed(x, places):
    scaled = x * 10**places
    assert scaled.denominator == 1, f"{x} não cabe em {places} casas"
    n = int(scaled)
    if n == 0:
        return "0." + "0" * places if places else "0"
    sign = "-" if n < 0 else ""
    digits = str(abs(n)).rjust(places + 1, "0")
    return f"{sign}{digits[:-places]}.{digits[-places:]}" if places else f"{sign}{digits}"


def plain(x):
    """Representação decimal mínima exata (igual ao toString do decimal.js para estes casos)."""
    d = x.denominator
    places = 0
    while d != 1:
        if d % 10 == 0:
            d //= 10
        elif d % 2 == 0:
            d //= 2
        elif d % 5 == 0:
            d //= 5
        else:
            raise ValueError("fração não decimal")
        places += 1
    # `places` é limite superior; remove zeros à direita
    text = fixed(x, max(places, 0) + 2) if places else fixed(x, 0)
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text


def calculate(inp):
    q = inp["quantity"]
    n = F(q)
    pr, pf = inp["printer"], inp["profile"]
    tariff = num(pf["energyTariffKwh"])
    rate = num(pf["laborHourlyRate"])
    f = num(pf.get("failureRatePct", "0")) / 100

    dep_h = num(pr["purchasePrice"]) / num(pr["lifespanHours"])
    en_h = num(pr["averagePowerWatts"]) / 1000 * tariff
    mc = num(pr.get("maintenanceCost", "0"))
    mi = pr.get("maintenanceIntervalHours")
    mt_h = mc / num(mi) if mc > 0 else F(0)
    machine_h = dep_h + en_h + mt_h
    over_h = num(pf["monthlyFixedExpenses"]) / num(pf["productiveHoursPerMonth"])
    h_unit = num(inp["printTimeHours"])
    h_total = h_unit * n

    mats, mat_unit = [], F(0)
    for m in inp["materials"]:
        grams = num(m["grams"])
        cpg = num(m["purchasePrice"]) / (num(m["netWeight"]) * (1000 if m["weightUnit"] == "KG" else 1))
        wf = F(1) if m.get("wasteIncludedInConsumption") else 1 + num(m.get("wasteRatePct", "0")) / 100
        cpu = grams * cpg * wf
        mat_unit += cpu
        mats.append({
            "label": m["label"],
            "gramsPerUnit": plain(grams),
            "costPerGram": fixed(half_up(cpg, 6), 6),
            "wasteFactor": plain(wf),
            "costPerUnit": fixed(half_up(cpu, 4), 4),
        })

    def labor(scope):
        total = F(0)
        for l in inp.get("labor", []):
            if l.get("scope", "UNIT") != scope:
                continue
            total += num(l["minutes"]) / 60 * rate if l["billing"] == "TIME" else num(l["amount"])
        return total

    def extras(scope):
        return sum((num(e["quantity"]) * num(e["unitPrice"]) for e in inp.get("extras", []) if e.get("scope", "UNIT") == scope), F(0))

    r = lambda x: half_up(x, 2)
    L = {
        "materials": r(mat_unit * n),
        "machineDepreciation": r(dep_h * h_total),
        "machineEnergy": r(en_h * h_total),
        "machineMaintenance": r(mt_h * h_total),
        "overhead": r(over_h * h_total),
        "laborAttempt": r(labor("ATTEMPT") * n),
    }
    attempt_base = sum(L.values(), F(0))
    L["failureAllowance"] = r(attempt_base * f / (1 - f))
    L["laborUnit"] = r(labor("UNIT") * n)
    L["laborJob"] = r(labor("JOB"))
    L["extrasUnit"] = r(extras("UNIT") * n)
    L["extrasJob"] = r(extras("JOB"))
    total = sum(L.values(), F(0))

    fee = r(num(pf.get("fixedFeePerTransaction", "0")))
    margin, tax = num(pf["profitMarginPct"]), num(pf.get("taxPct", "0"))
    mkt, pay = num(pf.get("marketplaceFeePct", "0")), num(pf.get("paymentFeePct", "0"))
    var = (tax + mkt + pay) / 100
    min_unit = ceil_to((total + fee) / (1 - var) / n, 2)
    sug_unit = ceil_to((total + fee) / (1 - var - margin / 100) / n, 2)

    def evaluate(unit):
        revenue = unit * n
        taxes, mk, pa = r(revenue * tax / 100), r(revenue * mkt / 100), r(revenue * pay / 100)
        profit = revenue - taxes - mk - pa - fee - total
        pct = half_up(profit / revenue * 100, 2) if revenue > 0 else F(0)
        return {
            "unitPrice": fixed(unit, 2),
            "totalPrice": fixed(revenue, 2),
            "deductions": {"taxes": fixed(taxes, 2), "marketplaceFee": fixed(mk, 2), "paymentFee": fixed(pa, 2), "fixedFee": fixed(fee, 2)},
            "profit": fixed(profit, 2),
            "effectiveMarginPct": fixed(pct, 2),
            "belowMinimum": unit < min_unit,
        }

    return {
        "quantity": q,
        "rates": {
            "depreciationPerHour": fixed(half_up(dep_h, 6), 6),
            "energyPerHour": fixed(half_up(en_h, 6), 6),
            "maintenancePerHour": fixed(half_up(mt_h, 6), 6),
            "machinePerHour": fixed(half_up(machine_h, 6), 6),
            "overheadPerHour": fixed(half_up(over_h, 6), 6),
            "laborPerHour": fixed(half_up(rate, 6), 6),
        },
        "hours": {
            "printPerUnit": fixed(half_up(h_unit, 4), 4),
            "printTotal": fixed(half_up(h_total, 4), 4),
            "expectedPrintTotal": fixed(half_up(h_total / (1 - f), 4), 4),
        },
        "materials": mats,
        "costs": {k: fixed(v, 2) for k, v in L.items()},
        "totalCost": fixed(total, 2),
        "unitCost": fixed(r(total / n), 2),
        "pricing": {
            "profitMarginPct": fixed(half_up(margin, 2), 2),
            "taxPct": fixed(half_up(tax, 2), 2),
            "marketplaceFeePct": fixed(half_up(mkt, 2), 2),
            "paymentFeePct": fixed(half_up(pay, 2), 2),
            "fixedFee": fixed(fee, 2),
        },
        "minimum": evaluate(min_unit),
        "suggested": evaluate(sug_unit),
    }


# ---------------------------------------------------------------- cenários
def scenario_a():
    return {
        "quantity": 1,
        "printer": {"technology": "FDM", "purchasePrice": "2400", "lifespanHours": "6000", "averagePowerWatts": "200", "maintenanceCost": "300", "maintenanceIntervalHours": "500"},
        "printTimeHours": "5",
        "materials": [{"label": "PLA", "grams": "50", "purchasePrice": "100", "netWeight": "1", "weightUnit": "KG"}],
        "labor": [],
        "extras": [],
        "profile": {"profitMarginPct": "30", "failureRatePct": "0", "laborHourlyRate": "30", "energyTariffKwh": "0.80", "monthlyFixedExpenses": "0", "productiveHoursPerMonth": "160", "taxPct": "6", "marketplaceFeePct": "0", "paymentFeePct": "4", "fixedFeePerTransaction": "0"},
    }


def scenario_b(quantity):
    return {
        "quantity": quantity,
        "printer": {"technology": "FDM", "purchasePrice": "3000", "lifespanHours": "10000", "averagePowerWatts": "250", "maintenanceCost": "0", "maintenanceIntervalHours": None},
        "printTimeHours": "4",
        "materials": [
            {"label": "PLA", "grams": "40", "purchasePrice": "120", "netWeight": "1", "weightUnit": "KG", "wasteRatePct": "5", "wasteIncludedInConsumption": False},
            {"label": "PETG suporte", "grams": "10", "purchasePrice": "80", "netWeight": "500", "weightUnit": "G", "wasteRatePct": "10", "wasteIncludedInConsumption": True},
        ],
        "labor": [
            {"label": "Preparação", "scope": "JOB", "billing": "TIME", "minutes": "30"},
            {"label": "Remover da mesa", "scope": "ATTEMPT", "billing": "TIME", "minutes": "6"},
            {"label": "Lixamento", "scope": "UNIT", "billing": "TIME", "minutes": "12"},
            {"label": "Embalagem", "scope": "UNIT", "billing": "FIXED", "amount": "2.50"},
        ],
        "extras": [
            {"label": "Parafuso", "scope": "UNIT", "quantity": "4", "unitPrice": "0.25"},
            {"label": "Caixa de envio", "scope": "JOB", "quantity": "1", "unitPrice": "3.50"},
        ],
        "profile": {"profitMarginPct": "25", "failureRatePct": "10", "laborHourlyRate": "30", "energyTariffKwh": "1.00", "monthlyFixedExpenses": "800", "productiveHoursPerMonth": "160", "taxPct": "6", "marketplaceFeePct": "12", "paymentFeePct": "2", "fixedFeePerTransaction": "3.00"},
    }


def money_text(rng, max_int, places):
    value = rng.randint(0, max_int * 10**places)
    return fixed(F(value, 10**places), places)


def positive_text(rng, max_int, places):
    value = rng.randint(1, max_int * 10**places)
    return fixed(F(value, 10**places), places)


def random_scenario(rng):
    margin = rng.choice([0, 5, 10, 15, 20, 25, 30, 40])
    tax = rng.choice([0, 0, 4, 6, 8.5])
    mkt = rng.choice([0, 0, 10, 12, 16])
    pay = rng.choice([0, 1.99, 2, 4.5])
    pct = lambda v: fixed(F(str(v)), 2)
    maint_cost = rng.choice(["0", "0", positive_text(rng, 800, 2)])
    materials = []
    for i in range(rng.randint(1, 3)):
        materials.append({
            "label": f"Material {i + 1}",
            "grams": positive_text(rng, 400, rng.choice([0, 1, 2])),
            "purchasePrice": money_text(rng, 300, 2),
            "netWeight": rng.choice(["1", "0.5", "0.75", "2", "250", "500", "1000"]),
            "weightUnit": "KG" if rng.random() < 0.5 else "G",
            "wasteRatePct": pct(rng.choice([0, 3, 5, 7.5, 10])),
            "wasteIncludedInConsumption": rng.random() < 0.3,
        })
    for m in materials:  # unidade coerente com o peso para valores realistas
        if m["weightUnit"] == "KG" and F(m["netWeight"]) > 5:
            m["weightUnit"] = "G"
    labor = []
    for i in range(rng.randint(0, 4)):
        scope = rng.choice(["JOB", "ATTEMPT", "UNIT"])
        if rng.random() < 0.6:
            labor.append({"label": f"Op {i}", "scope": scope, "billing": "TIME", "minutes": positive_text(rng, 90, rng.choice([0, 1]))})
        else:
            labor.append({"label": f"Op {i}", "scope": scope, "billing": "FIXED", "amount": money_text(rng, 20, 2)})
    extras = []
    for i in range(rng.randint(0, 3)):
        extras.append({"label": f"Extra {i}", "scope": rng.choice(["JOB", "UNIT"]), "quantity": positive_text(rng, 8, rng.choice([0, 1])), "unitPrice": money_text(rng, 12, rng.choice([2, 4]))})
    return {
        "quantity": rng.choice([1, 1, 2, 3, 5, 7, 10, 25, 100]),
        "printer": {
            "technology": "FDM",
            "purchasePrice": money_text(rng, 9000, 2),
            "lifespanHours": positive_text(rng, 12000, 0),
            "averagePowerWatts": positive_text(rng, 500, rng.choice([0, 1])),
            "maintenanceCost": maint_cost,
            "maintenanceIntervalHours": None if maint_cost == "0" else positive_text(rng, 1500, 0),
        },
        "printTimeHours": positive_text(rng, 30, rng.choice([1, 2])),
        "materials": materials,
        "labor": labor,
        "extras": extras,
        "profile": {
            "profitMarginPct": pct(margin),
            "failureRatePct": pct(rng.choice([0, 0, 2, 5, 10, 12.5, 20])),
            "laborHourlyRate": money_text(rng, 90, 2),
            "energyTariffKwh": money_text(rng, 2, 4),
            "monthlyFixedExpenses": rng.choice(["0", money_text(rng, 3000, 2)]),
            "productiveHoursPerMonth": positive_text(rng, 400, rng.choice([0, 2])),
            "taxPct": pct(tax),
            "marketplaceFeePct": pct(mkt),
            "paymentFeePct": pct(pay),
            "fixedFeePerTransaction": rng.choice(["0", money_text(rng, 8, 2)]),
        },
    }


def main():
    rng = random.Random(20261219)
    scenarios = [("A: máquina, sem falha nem indiretos", scenario_a())]
    scenarios += [(f"B: completo, quantidade {q}", scenario_b(q)) for q in (1, 5, 10)]
    scenarios += [(f"aleatório {i + 1:02d}", random_scenario(rng)) for i in range(60)]
    out = [{"name": name, "input": inp, "expected": calculate(inp)} for name, inp in scenarios]
    path = os.path.join(os.path.dirname(__file__), "..", "src", "__fixtures__", "golden.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print(f"{len(out)} cenários gravados")


if __name__ == "__main__":
    main()
