import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Loader2, Search, ShieldAlert } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { carregarPainelAdmin, verificarAdmin } from "@/lib/admin.functions";
import {
  distribuicaoIdade,
  distribuicaoSexo,
  mediasAtuais,
  montarClientes,
  resumir,
  serieDiaria,
  serieMensal,
  topSuplementos,
  type ClienteResumo,
} from "@/lib/estatisticas";
import { formatarNumero } from "@/lib/indicadores";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Administração — Recomendador Sempre Bem" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

const dataCurta = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "2-digit" }) : "—";
const diaCurto = (dia: string) => {
  const [, m, d] = dia.split("-");
  return `${d}/${m}`;
};
const mesCurto = (mes: string) => {
  const [a, m] = mes.split("-");
  return new Date(Number(a), Number(m) - 1, 1).toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
};

function Titulo({ children }: { children: React.ReactNode }) {
  return <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">{children}</div>;
}

function Kpi({ rotulo, valor, detalhe }: { rotulo: string; valor: React.ReactNode; detalhe?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <div className="text-[10.5px] font-medium text-muted-foreground">{rotulo}</div>
      <div className="mt-1 font-display text-[26px] leading-none text-primary">{valor}</div>
      {detalhe ? <div className="mt-1.5 text-[10.5px] text-muted-foreground">{detalhe}</div> : null}
    </div>
  );
}

function Delta({ v, melhor }: { v: number | null; melhor: "menor" | "maior" }) {
  if (v === null) return <span className="text-muted-foreground">—</span>;
  const bom = melhor === "menor" ? v < 0 : v > 0;
  const cor = v === 0 ? "text-muted-foreground" : bom ? "text-accent" : "text-danger";
  return (
    <span className={`font-mono ${cor}`}>
      {v > 0 ? "+" : v < 0 ? "−" : ""}
      {formatarNumero(Math.abs(v))}
    </span>
  );
}

function Admin() {
  const verificar = useServerFn(verificarAdmin);
  const carregar = useServerFn(carregarPainelAdmin);

  const acesso = useQuery({ queryKey: ["admin", "acesso"], queryFn: () => verificar() });
  const painel = useQuery({
    queryKey: ["admin", "painel"],
    queryFn: () => carregar(),
    enabled: acesso.data?.admin === true,
  });

  if (acesso.isLoading || (acesso.data?.admin && painel.isLoading)) {
    return (
      <Moldura>
        <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-muted-foreground">
          <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Carregando painel…
        </div>
      </Moldura>
    );
  }

  if (!acesso.data?.admin) {
    return (
      <Moldura>
        <div className="mx-auto max-w-[420px] py-16 text-center">
          <ShieldAlert className="mx-auto text-danger" size={32} aria-hidden="true" />
          <h1 className="mt-3 font-display text-[24px] text-primary">Acesso restrito</h1>
          <p className="mt-2 text-[13px] text-muted-foreground">
            Esta área é só para o administrador. Entre com a conta de administrador para continuar.
          </p>
          <Link to="/" className="mt-4 inline-block font-mono text-[10px] uppercase tracking-[0.16em] text-primary">
            Voltar ao recomendador
          </Link>
        </div>
      </Moldura>
    );
  }

  if (painel.isError || !painel.data) {
    return (
      <Moldura>
        <div className="rounded-2xl border border-danger/30 bg-danger/5 p-5 text-center" role="alert">
          <p className="text-[13px]">Não foi possível carregar o painel agora.</p>
          <button
            type="button"
            onClick={() => void painel.refetch()}
            className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-primary"
          >
            Tentar de novo
          </button>
        </div>
      </Moldura>
    );
  }

  return <PainelConteudo dados={painel.data} />;
}

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <Cabecalho direita="Administração" />
      <main className="mx-auto max-w-[1100px] px-4 pb-16 pt-6 sm:px-6">{children}</main>
    </div>
  );
}

function PainelConteudo({ dados }: { dados: NonNullable<Awaited<ReturnType<typeof carregarPainelAdmin>>> }) {
  const clientes = useMemo(() => montarClientes(dados), [dados]);
  const r = useMemo(() => resumir(dados, clientes), [dados, clientes]);
  const diario = useMemo(() => serieDiaria(dados, 30, ["acesso", "recomendacao", "leitura_foto"]), [dados]);
  const mensal = useMemo(() => serieMensal(dados, 12), [dados]);
  const sexo = useMemo(() => distribuicaoSexo(clientes), [clientes]);
  const idade = useMemo(() => distribuicaoIdade(clientes), [clientes]);
  const top = useMemo(() => topSuplementos(dados, 10), [dados]);
  const medias = useMemo(() => mediasAtuais(dados), [dados]);

  const cfgDiario = {
    acesso: { label: "Acessos", color: "var(--primary)" },
    recomendacao: { label: "Recomendações", color: "var(--accent)" },
    leitura_foto: { label: "Fotos lidas", color: "oklch(70% 0.15 70)" },
  } satisfies ChartConfig;
  const cfgMensal = {
    cadastros: { label: "Cadastros", color: "var(--primary)" },
    medicoes: { label: "Medições", color: "var(--accent)" },
  } satisfies ChartConfig;
  const cfgBarra = { total: { label: "Clientes", color: "var(--primary)" } } satisfies ChartConfig;

  return (
    <Moldura>
      <section className="pb-5">
        <Titulo>Administração</Titulo>
        <h1 className="font-display text-[32px] leading-tight text-primary">Visão geral</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Atualizado agora · {r.usuarios} {r.usuarios === 1 ? "pessoa cadastrada" : "pessoas cadastradas"}
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi rotulo="Usuários cadastrados" valor={r.usuarios} detalhe={`+${r.novos7} em 7 dias · +${r.novos30} em 30 dias`} />
        <Kpi rotulo="Ativos (30 dias)" valor={r.ativos30} detalhe="entraram ou mediram no período" />
        <Kpi rotulo="Medições salvas" valor={r.medicoes} detalhe={`${r.medicoes30} nos últimos 30 dias`} />
        <Kpi
          rotulo="Clientes com medição"
          valor={r.clientesComMedicao}
          detalhe={`média de ${formatarNumero(r.mediaMedicoesPorCliente)} por cliente`}
        />
        <Kpi
          rotulo="Visitantes únicos (30 dias)"
          valor={r.visitantes30 ?? "—"}
          detalhe={r.visitantes7 !== null ? `${r.visitantes7} nos últimos 7 dias` : undefined}
        />
        <Kpi rotulo="Acessos (30 dias)" valor={r.acessos30} detalhe={`${r.acessos7} nos últimos 7 dias`} />
        <Kpi rotulo="Recomendações geradas" valor={r.recomendacoes30} detalhe="nos últimos 30 dias, com ou sem login" />
        <Kpi rotulo="Fotos lidas / impressões" valor={`${r.leituras30} / ${r.impressoes30}`} detalhe="nos últimos 30 dias" />
      </section>

      {!dados.estatisticasDisponiveis ? (
        <p className="mt-3 rounded-lg bg-secondary p-3 text-[12px] text-muted-foreground">
          As estatísticas de acesso começam a ser contadas a partir da ativação do painel.
        </p>
      ) : null}

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-4">
          <Titulo>Uso do site · últimos 30 dias</Titulo>
          <ChartContainer config={cfgDiario} className="aspect-auto h-[240px] w-full">
            <LineChart data={diario} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="dia" tickFormatter={diaCurto} tickLine={false} axisLine={false} minTickGap={20} />
              <YAxis width={32} allowDecimals={false} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => diaCurto(String(v))} />} />
              <ChartLegend content={<ChartLegendContent />} />
              {Object.keys(cfgDiario).map((k) => (
                <Line key={k} dataKey={k} type="monotone" stroke={`var(--color-${k})`} strokeWidth={2} dot={false} isAnimationActive={false} />
              ))}
            </LineChart>
          </ChartContainer>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4">
          <Titulo>Cadastros e medições por mês</Titulo>
          <ChartContainer config={cfgMensal} className="aspect-auto h-[240px] w-full">
            <BarChart data={mensal} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="mes" tickFormatter={mesCurto} tickLine={false} axisLine={false} minTickGap={8} />
              <YAxis width={32} allowDecimals={false} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => mesCurto(String(v))} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="cadastros" fill="var(--color-cadastros)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="medicoes" fill="var(--color-medicoes)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4">
          <Titulo>Clientes por faixa etária</Titulo>
          <ChartContainer config={cfgBarra} className="aspect-auto h-[200px] w-full">
            <BarChart data={idade} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="nome" tickLine={false} axisLine={false} interval={0} fontSize={10} />
              <YAxis width={28} allowDecimals={false} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent hideIndicator />} />
              <Bar dataKey="total" fill="var(--color-total)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4">
          <Titulo>Perfil dos clientes</Titulo>
          <div className="space-y-2">
            {sexo.map((s) => (
              <Barra key={s.nome} rotulo={s.nome} valor={s.total} total={clientes.length} />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
            <Media rotulo="Peso médio" valor={medias.peso} unidade="kg" />
            <Media rotulo="Gordura média" valor={medias.gorduraPerc} unidade="%" />
            <Media rotulo="Massa muscular média" valor={medias.musculo} unidade="kg" />
            <Media rotulo="IMC médio" valor={medias.imc} unidade="" />
          </div>
          <p className="mt-3 text-[11.5px] text-muted-foreground">
            Entre {r.comEvolucao} clientes com 2+ medições: {r.reduziramGordura} reduziram gordura e{" "}
            {r.ganharamMusculo} ganharam massa muscular.
          </p>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-border bg-surface p-4">
        <Titulo>Suplementos mais recomendados</Titulo>
        {top.length ? (
          <div className="space-y-2">
            {top.map((t) => (
              <Barra
                key={t.nome}
                rotulo={t.nome}
                valor={t.total}
                total={top[0]!.total}
                detalhe={`${t.categoria}${t.alta ? ` · ${t.alta}× prioridade alta` : ""}`}
              />
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-muted-foreground">Ainda não há medições salvas com recomendações.</p>
        )}
      </section>

      <TabelaClientes clientes={clientes} />
    </Moldura>
  );
}

function Barra({ rotulo, valor, total, detalhe }: { rotulo: string; valor: number; total: number; detalhe?: string }) {
  const pct = total ? Math.round((valor / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[12px]">
        <span className="min-w-0 truncate font-medium">{rotulo}</span>
        <span className="shrink-0 font-mono text-muted-foreground">{valor}</span>
      </div>
      {detalhe ? <div className="text-[10.5px] text-muted-foreground">{detalhe}</div> : null}
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(pct, 2)}%` }} />
      </div>
    </div>
  );
}

function Media({ rotulo, valor, unidade }: { rotulo: string; valor: number | null; unidade: string }) {
  return (
    <div className="rounded-lg bg-secondary/60 p-2">
      <div className="text-[10.5px] text-muted-foreground">{rotulo}</div>
      <div className="font-mono font-medium">{valor === null ? "—" : `${formatarNumero(valor)}${unidade ? ` ${unidade}` : ""}`}</div>
    </div>
  );
}

type Ordem = "cadastro" | "ultimaMedicao" | "medicoes" | "nome";

function TabelaClientes({ clientes }: { clientes: ClienteResumo[] }) {
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("cadastro");

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const filtrados = termo
      ? clientes.filter((c) => `${c.nome ?? ""} ${c.email}`.toLowerCase().includes(termo))
      : clientes;
    const tempo = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);
    return [...filtrados].sort((a, b) => {
      if (ordem === "nome") return (a.nome ?? a.email).localeCompare(b.nome ?? b.email, "pt-BR");
      if (ordem === "medicoes") return b.medicoes - a.medicoes;
      if (ordem === "ultimaMedicao") return tempo(b.ultimaMedicao) - tempo(a.ultimaMedicao);
      return tempo(b.cadastrado_em) - tempo(a.cadastrado_em);
    });
  }, [clientes, busca, ordem]);

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Titulo>Clientes</Titulo>
          <p className="-mt-2 text-[12px] text-muted-foreground">
            {lista.length} de {clientes.length}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:w-64">
            <span className="sr-only">Buscar cliente</span>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              className="field pl-9"
              placeholder="Buscar por nome ou e-mail"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </label>
          <select className="field w-auto" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} aria-label="Ordenar por">
            <option value="cadastro">Mais recentes</option>
            <option value="ultimaMedicao">Última medição</option>
            <option value="medicoes">Mais medições</option>
            <option value="nome">Nome (A–Z)</option>
          </select>
        </div>
      </div>

      {lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-[13px] text-muted-foreground">
          {clientes.length ? "Nenhum cliente encontrado para essa busca." : "Ainda não há usuários cadastrados."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full min-w-[760px] text-left text-[12px]">
            <thead className="border-b border-border bg-secondary/50 text-[10.5px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">Cliente</th>
                <th className="px-3 py-2 font-semibold">Idade / sexo</th>
                <th className="px-3 py-2 text-right font-semibold">Medições</th>
                <th className="px-3 py-2 font-semibold">Última medição</th>
                <th className="px-3 py-2 text-right font-semibold">Δ peso</th>
                <th className="px-3 py-2 text-right font-semibold">Δ gordura</th>
                <th className="px-3 py-2 text-right font-semibold">Δ músculo</th>
                <th className="px-3 py-2 font-semibold">Cadastro</th>
                <th className="px-3 py-2 font-semibold">Último acesso</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id} className="border-b border-border last:border-0 hover:bg-secondary/40">
                  <td className="px-3 py-2">
                    <Link to="/admin/cliente/$userId" params={{ userId: c.id }} className="block">
                      <span className="font-semibold text-primary">{c.nome || "Sem nome"}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {c.email}
                        {!c.email_confirmado ? " · e-mail não confirmado" : ""}
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {c.idade ?? "—"} · {c.sexo === "masculino" ? "M" : c.sexo === "feminino" ? "F" : "—"}
                  </td>
                  <td className="px-3 py-2 text-right font-mono">{c.medicoes}</td>
                  <td className="px-3 py-2 text-muted-foreground">{dataCurta(c.ultimaMedicao)}</td>
                  <td className="px-3 py-2 text-right"><Delta v={c.deltaPeso} melhor="menor" /></td>
                  <td className="px-3 py-2 text-right"><Delta v={c.deltaGordura} melhor="menor" /></td>
                  <td className="px-3 py-2 text-right"><Delta v={c.deltaMusculo} melhor="maior" /></td>
                  <td className="px-3 py-2 text-muted-foreground">{dataCurta(c.cadastrado_em)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{dataCurta(c.ultimo_acesso)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
