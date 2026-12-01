import type { Perfil } from "@/lib/bioimpedancia";

export type ChaveIndicador = "peso" | "imc" | "gorduraPerc" | "massaGorda" | "musculo" | "visceral" | "agua";

export type Indicador = {
  key: ChaveIndicador;
  label: string;
  /** Nome curto usado em frases como "−2,0 kg de gordura". */
  nome: string;
  unidade: string;
  melhor: "maior" | "menor";
};

export const indicadores: Indicador[] = [
  { key: "peso", label: "Peso", nome: "peso", unidade: "kg", melhor: "menor" },
  { key: "imc", label: "IMC", nome: "IMC", unidade: "", melhor: "menor" },
  { key: "gorduraPerc", label: "Gordura (%)", nome: "gordura", unidade: "%", melhor: "menor" },
  { key: "massaGorda", label: "Gordura (kg)", nome: "gordura", unidade: "kg", melhor: "menor" },
  { key: "musculo", label: "Massa muscular", nome: "músculo", unidade: "kg", melhor: "maior" },
  { key: "visceral", label: "Gordura visceral", nome: "gordura visceral", unidade: "", melhor: "menor" },
  { key: "agua", label: "Água corporal", nome: "água", unidade: "kg", melhor: "maior" },
];

/** Indicadores que podem ser escolhidos no gráfico de evolução. */
export const indicadoresDoGrafico: ChaveIndicador[] = ["peso", "gorduraPerc", "massaGorda", "musculo"];

export function valorDe(dados: Perfil | null | undefined, key: ChaveIndicador): number | null {
  const v = (dados as unknown as Record<string, unknown> | null | undefined)?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

const numero = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function formatarNumero(v: number) {
  return numero.format(v);
}

export function formatarValor(v: number | null, unidade: string) {
  if (v === null) return "—";
  return `${formatarNumero(v)}${unidade ? ` ${unidade}` : ""}`;
}

export type Variacao = {
  indicador: Indicador;
  antes: number;
  atual: number;
  delta: number;
  tendencia: "melhorou" | "piorou" | "igual";
  /** Ex.: "−2,0 kg de gordura" */
  texto: string;
};

export function variacao(indicador: Indicador, atual: Perfil, anterior: Perfil): Variacao | null {
  const a = valorDe(atual, indicador.key);
  const b = valorDe(anterior, indicador.key);
  if (a === null || b === null) return null;
  const delta = Math.round((a - b) * 10) / 10;
  const tendencia =
    delta === 0 ? "igual" : (indicador.melhor === "menor" ? delta < 0 : delta > 0) ? "melhorou" : "piorou";
  const sinal = delta > 0 ? "+" : delta < 0 ? "−" : "";
  const unidade = indicador.unidade ? ` ${indicador.unidade}` : "";
  const texto =
    delta === 0
      ? `${indicador.label} estável`
      : `${sinal}${formatarNumero(Math.abs(delta))}${unidade} de ${indicador.nome}`;
  return { indicador, antes: b, atual: a, delta, tendencia, texto };
}

export function variacoes(atual: Perfil, anterior: Perfil): Variacao[] {
  return indicadores.map((i) => variacao(i, atual, anterior)).filter((v): v is Variacao => v !== null);
}
