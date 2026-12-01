import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import {
  formatarNumero,
  formatarValor,
  indicadores,
  indicadoresDoGrafico,
  valorDe,
  type ChaveIndicador,
} from "@/lib/indicadores";
import type { MedicaoSalva } from "@/lib/medicoes.functions";

function dataCurta(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function dataComHora(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function dataLonga(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function GraficoEvolucao({ medicoes }: { medicoes: MedicaoSalva[] }) {
  const opcoes = indicadores.filter((i) => indicadoresDoGrafico.includes(i.key));
  const [chave, setChave] = useState<ChaveIndicador>("peso");
  const indicador = opcoes.find((i) => i.key === chave) ?? opcoes[0]!;

  // listarMedicoes vem da mais recente para a mais antiga; o gráfico usa ordem crescente.
  const pontos = useMemo(
    () =>
      [...medicoes]
        .sort((a, b) => new Date(a.medido_em).getTime() - new Date(b.medido_em).getTime())
        .map((m) => ({ id: m.id, data: m.medido_em, valor: valorDe(m.dados, chave) }))
        .filter((p): p is { id: string; data: string; valor: number } => p.valor !== null),
    [medicoes, chave],
  );

  // Se houver mais de uma medição no mesmo dia, o eixo mostra também a hora.
  const repeteDia = new Set(pontos.map((p) => dataCurta(p.data))).size < pontos.length;

  const config = {
    valor: { label: indicador.label, color: "var(--primary)" },
  } satisfies ChartConfig;

  return (
    <section className="mt-8">
      <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
        Evolução ao longo do tempo
      </div>
      <div className="rounded-xl border border-border bg-surface p-3 sm:p-4">
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Indicador do gráfico">
          {opcoes.map((o) => (
            <button
              key={o.key}
              type="button"
              role="tab"
              aria-selected={o.key === chave}
              onClick={() => setChave(o.key)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                o.key === chave
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-primary/40"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>

        {pontos.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-border p-5 text-center text-[13px] text-muted-foreground">
            Nenhuma medição salva tem {indicador.label.toLowerCase()} preenchido ainda.
          </p>
        ) : pontos.length === 1 ? (
          <div className="mt-3 flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border px-5 py-8 text-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Primeira medição · {dataLonga(pontos[0]!.data)}
            </span>
            <span className="font-display text-[32px] leading-tight text-primary">
              {formatarValor(pontos[0]!.valor, indicador.unidade)}
            </span>
            <span className="text-[12.5px] text-muted-foreground">
              {indicador.label}. A linha de evolução aparece a partir da segunda medição.
            </span>
          </div>
        ) : (
          <>
            <ChartContainer config={config} className="mt-3 aspect-auto h-[220px] w-full">
              <LineChart data={pontos} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="data"
                  tickFormatter={repeteDia ? dataComHora : dataCurta}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={16}
                  padding={{ left: 8, right: 8 }}
                />
                <YAxis
                  width={44}
                  tickLine={false}
                  axisLine={false}
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) => formatarNumero(v)}
                />
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      labelFormatter={(_, payload) => {
                        const p = payload?.[0]?.payload as { data?: string } | undefined;
                        return p?.data ? dataLonga(p.data) : "";
                      }}
                      formatter={(v) => (
                        <span className="font-mono font-medium">
                          {indicador.label}: {formatarValor(Number(v), indicador.unidade)}
                        </span>
                      )}
                    />
                  }
                />
                <Line
                  dataKey="valor"
                  type="monotone"
                  stroke="var(--color-valor)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "var(--color-valor)", strokeWidth: 0 }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ChartContainer>
          </>
        )}
      </div>
    </section>
  );
}
