import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, ShieldAlert } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { GraficoEvolucao } from "@/components/GraficoEvolucao";
import { ComparacaoDetalhada, ComparacaoResumo } from "@/components/ComparacaoMedicao";
import { ResumoImpressao } from "@/components/ResumoImpressao";
import {
  carregarClienteAdmin,
  excluirMedicaoAdmin,
  salvarPerfilAdmin,
  verificarAdmin,
} from "@/lib/admin.functions";
import { formatarValor, indicadores, valorDe } from "@/lib/indicadores";

export const Route = createFileRoute("/_authenticated/admin/cliente/$userId")({
  head: () => ({ meta: [{ title: "Cliente — Administração" }, { name: "robots", content: "noindex" }] }),
  component: ClienteAdmin,
});

const dataHora = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

function ClienteAdmin() {
  const { userId } = Route.useParams();
  const verificar = useServerFn(verificarAdmin);
  const carregar = useServerFn(carregarClienteAdmin);
  const gravar = useServerFn(salvarPerfilAdmin);
  const apagar = useServerFn(excluirMedicaoAdmin);

  const acesso = useQuery({ queryKey: ["admin", "acesso"], queryFn: () => verificar() });
  const cliente = useQuery({
    queryKey: ["admin", "cliente", userId],
    queryFn: () => carregar({ data: { userId } }),
    enabled: acesso.data?.admin === true,
  });

  const [form, setForm] = useState({ nome: "", idade: "", sexo: "feminino", altura: "", cadencia: "mensal" });
  const [status, setStatus] = useState<"idle" | "salvando" | "ok" | "erro">("idle");
  const [apagando, setApagando] = useState<string | null>(null);
  const [paraImprimir, setParaImprimir] = useState<string | null>(null);

  useEffect(() => {
    const p = cliente.data?.perfil;
    if (!p) return;
    setForm({
      nome: p.nome ?? "",
      idade: p.idade?.toString() ?? "",
      sexo: p.sexo === "masculino" ? "masculino" : "feminino",
      altura: p.altura?.toString() ?? "",
      cadencia: p.cadencia ?? "mensal",
    });
  }, [cliente.data?.perfil]);

  useEffect(() => {
    if (!paraImprimir) return;
    const limpar = () => setParaImprimir(null);
    window.addEventListener("afterprint", limpar);
    const t = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("afterprint", limpar);
    };
  }, [paraImprimir]);

  if (acesso.isLoading || (acesso.data?.admin && cliente.isLoading)) {
    return (
      <Moldura>
        <div className="flex items-center justify-center gap-2 py-20 text-[13px] text-muted-foreground">
          <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Carregando cliente…
        </div>
      </Moldura>
    );
  }
  if (!acesso.data?.admin) {
    return (
      <Moldura>
        <div className="py-16 text-center">
          <ShieldAlert className="mx-auto text-danger" size={32} aria-hidden="true" />
          <h1 className="mt-3 font-display text-[24px] text-primary">Acesso restrito</h1>
        </div>
      </Moldura>
    );
  }
  if (cliente.isError || !cliente.data) {
    return (
      <Moldura>
        <p className="rounded-xl border border-danger/30 bg-danger/5 p-5 text-center text-[13px]" role="alert">
          Não foi possível carregar este cliente.
        </p>
      </Moldura>
    );
  }

  const { usuario, perfil, medicoes } = cliente.data;
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

  const salvar = async () => {
    setStatus("salvando");
    try {
      await gravar({
        data: {
          userId,
          perfil: {
            nome: form.nome.trim() || null,
            idade: num(form.idade),
            sexo: form.sexo,
            altura: num(form.altura),
            cadencia: form.cadencia,
          },
        },
      });
      setStatus("ok");
      void cliente.refetch();
    } catch {
      setStatus("erro");
    }
  };

  const excluir = async (id: string) => {
    if (!window.confirm("Apagar esta medição? Essa ação não pode ser desfeita.")) return;
    setApagando(id);
    try {
      await apagar({ data: { id } });
      await cliente.refetch();
    } finally {
      setApagando(null);
    }
  };

  const idxImpressao = paraImprimir ? medicoes.findIndex((m) => m.id === paraImprimir) : -1;
  const medicaoImpressao = idxImpressao >= 0 ? medicoes[idxImpressao] : undefined;

  return (
    <>
      <Moldura>
        <Link to="/admin" className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-primary">
          <ArrowLeft size={14} aria-hidden="true" /> Todos os clientes
        </Link>

        <section className="pb-4 pt-4">
          <h1 className="font-display text-[30px] leading-tight text-primary">{perfil?.nome || "Cliente sem nome"}</h1>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            {usuario?.email ?? "e-mail indisponível"}
            {usuario && !usuario.email_confirmado ? " · e-mail não confirmado" : ""}
          </p>
          <p className="mt-0.5 text-[11.5px] text-muted-foreground">
            Cadastro: {dataHora(usuario?.cadastrado_em ?? null)} · Último acesso: {dataHora(usuario?.ultimo_acesso ?? null)} ·{" "}
            {medicoes.length} {medicoes.length === 1 ? "medição" : "medições"}
          </p>
        </section>

        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <section className="h-fit rounded-xl border border-border bg-secondary/35 p-4">
            <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">Perfil</div>
            <div className="space-y-3">
              <Campo rotulo="Nome">
                <input className="field" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
              </Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo rotulo="Idade">
                  <input inputMode="numeric" className="field" value={form.idade} onChange={(e) => setForm({ ...form, idade: e.target.value })} />
                </Campo>
                <Campo rotulo="Altura (cm)">
                  <input inputMode="decimal" className="field" value={form.altura} onChange={(e) => setForm({ ...form, altura: e.target.value })} />
                </Campo>
              </div>
              <Campo rotulo="Sexo">
                <select className="field" value={form.sexo} onChange={(e) => setForm({ ...form, sexo: e.target.value })}>
                  <option value="feminino">Feminino</option>
                  <option value="masculino">Masculino</option>
                </select>
              </Campo>
              <Campo rotulo="Medir novamente">
                <select className="field" value={form.cadencia} onChange={(e) => setForm({ ...form, cadencia: e.target.value })}>
                  <option value="semanal">Toda semana</option>
                  <option value="quinzenal">A cada 15 dias</option>
                  <option value="mensal">Todo mês</option>
                </select>
              </Campo>
            </div>
            <button
              type="button"
              onClick={() => void salvar()}
              disabled={status === "salvando"}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground disabled:opacity-70"
            >
              {status === "salvando" ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
              {status === "salvando" ? "Salvando…" : status === "ok" ? "Perfil salvo ✓" : "Salvar perfil"}
            </button>
            {status === "erro" ? (
              <p className="mt-2 text-[12px] text-danger" role="alert">Não foi possível salvar. Tente de novo.</p>
            ) : null}
          </section>

          <div className="min-w-0">
            {medicoes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-[13px] text-muted-foreground">
                Este cliente ainda não salvou medições.
              </p>
            ) : (
              <>
                <section>
                  <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                    Última medição vs. anterior
                  </div>
                  <ComparacaoDetalhada atual={medicoes[0]!.dados} anterior={medicoes[1]?.dados ?? null} />
                </section>
                <GraficoEvolucao medicoes={medicoes} />
                <section className="mt-8">
                  <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">Medições</div>
                  <div className="space-y-3">
                    {medicoes.map((m, i) => (
                      <div key={m.id} className="rounded-2xl border border-border bg-surface p-4">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-display text-[16px]">{dataHora(m.medido_em)}</span>
                          <div className="flex items-center gap-4">
                            <button type="button" onClick={() => setParaImprimir(m.id)} className="font-mono text-[9px] uppercase tracking-[0.14em] text-primary">
                              Imprimir
                            </button>
                            <button
                              type="button"
                              onClick={() => void excluir(m.id)}
                              disabled={apagando !== null}
                              className="font-mono text-[9px] uppercase tracking-[0.14em] text-danger disabled:opacity-50"
                            >
                              {apagando === m.id ? "Apagando…" : "Apagar"}
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-muted-foreground">
                          {indicadores.map((ind) => {
                            const v = valorDe(m.dados, ind.key);
                            return v === null ? null : (
                              <span key={ind.key}>
                                {ind.label}: {formatarValor(v, ind.unidade)}
                              </span>
                            );
                          })}
                        </div>
                        <div className="mt-2.5">
                          <ComparacaoResumo atual={m.dados} anterior={medicoes[i + 1]?.dados ?? null} />
                        </div>
                        {m.recomendacoes.length ? (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {m.recomendacoes.map((r) => (
                              <span key={r.nome} className="rounded-lg border border-primary/15 bg-primary/5 px-2 py-1 text-[10.5px] text-primary">
                                {r.nome}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </Moldura>
      {medicaoImpressao ? (
        <ResumoImpressao
          nomeCliente={perfil?.nome ?? null}
          data={new Date(medicaoImpressao.medido_em)}
          dados={medicaoImpressao.dados}
          anterior={medicoes[idxImpressao + 1]?.dados ?? null}
          recomendacoes={medicaoImpressao.recomendacoes}
        />
      ) : null}
    </>
  );
}

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground print:hidden">
      <Cabecalho direita="Administração" />
      <main className="mx-auto max-w-[1100px] px-4 pb-16 pt-6 sm:px-6">{children}</main>
    </div>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-medium">{rotulo}</span>
      {children}
    </label>
  );
}
