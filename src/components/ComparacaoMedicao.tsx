import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { Perfil } from "@/lib/bioimpedancia";
import { formatarValor, variacoes, type Variacao } from "@/lib/indicadores";

const estilo: Record<Variacao["tendencia"], string> = {
  melhorou: "border-accent/30 bg-accent/10 text-accent",
  piorou: "border-danger/30 bg-danger/10 text-danger",
  igual: "border-border bg-secondary/50 text-muted-foreground",
};

const legenda: Record<Variacao["tendencia"], string> = {
  melhorou: "melhorou",
  piorou: "piorou",
  igual: "sem mudança",
};

function Seta({ delta }: { delta: number }) {
  if (delta > 0) return <ArrowUpRight size={13} aria-hidden="true" className="shrink-0" />;
  if (delta < 0) return <ArrowDownRight size={13} aria-hidden="true" className="shrink-0" />;
  return <Minus size={13} aria-hidden="true" className="shrink-0" />;
}

/** Pílula compacta: "↘ −2,0 kg de gordura". */
export function VariacaoChip({ v }: { v: Variacao }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${estilo[v.tendencia]}`}
      title={`${v.indicador.label}: ${formatarValor(v.antes, v.indicador.unidade)} → ${formatarValor(v.atual, v.indicador.unidade)} (${legenda[v.tendencia]})`}
    >
      <Seta delta={v.delta} />
      {v.texto}
      <span className="sr-only"> ({legenda[v.tendencia]})</span>
    </span>
  );
}

/** Lista detalhada da última medição contra a anterior. */
export function ComparacaoDetalhada({ atual, anterior }: { atual: Perfil; anterior: Perfil | null }) {
  if (!anterior) {
    return (
      <p className="rounded-xl border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">
        Esta é a primeira medição. Na próxima, a comparação aparece aqui.
      </p>
    );
  }
  const lista = variacoes(atual, anterior);
  if (!lista.length) {
    return (
      <p className="rounded-xl border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">
        As duas últimas medições não têm indicadores em comum para comparar.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {lista.map((v) => (
        <div
          key={v.indicador.key}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border bg-surface px-3 py-2.5"
        >
          <span className="text-[12px] font-medium">{v.indicador.label}</span>
          <span className="ml-auto font-mono text-[11px] text-muted-foreground">
            {formatarValor(v.antes, v.indicador.unidade)} → {formatarValor(v.atual, v.indicador.unidade)}
          </span>
          <VariacaoChip v={v} />
        </div>
      ))}
    </div>
  );
}

/** Resumo curto para os cartões do histórico (só os indicadores principais). */
export function ComparacaoResumo({ atual, anterior }: { atual: Perfil; anterior: Perfil | null }) {
  if (!anterior) {
    return <p className="text-[11px] text-muted-foreground">Primeira medição registrada.</p>;
  }
  const principais = variacoes(atual, anterior).filter((v) =>
    ["peso", "massaGorda", "gorduraPerc", "musculo"].includes(v.indicador.key),
  );
  if (!principais.length) {
    return <p className="text-[11px] text-muted-foreground">Sem indicadores em comum com a medição anterior.</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {principais.map((v) => (
        <VariacaoChip key={v.indicador.key} v={v} />
      ))}
    </div>
  );
}
