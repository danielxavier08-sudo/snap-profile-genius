import { faixaDeIdade } from "@/lib/bioimpedancia";
import { valorDe } from "@/lib/indicadores";
import type { MedicaoAdmin, PainelAdmin, PerfilAdmin, UsuarioAdmin } from "@/lib/admin.functions";

const DIA = 86400000;

function diasAtras(n: number) {
  return Date.now() - n * DIA;
}

/** Data no fuso de São Paulo no formato AAAA-MM-DD. */
export function diaLocal(d: Date) {
  return d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

function mesLocal(d: Date) {
  return diaLocal(d).slice(0, 7);
}

export type ClienteResumo = {
  id: string;
  email: string;
  nome: string | null;
  idade: number | null;
  sexo: string | null;
  cadastrado_em: string;
  ultimo_acesso: string | null;
  email_confirmado: boolean;
  medicoes: number;
  ultimaMedicao: string | null;
  /** Variação de peso entre a primeira e a última medição (kg). */
  deltaPeso: number | null;
  deltaGordura: number | null;
  deltaMusculo: number | null;
};

export function montarClientes(p: PainelAdmin): ClienteResumo[] {
  const perfis = new Map<string, PerfilAdmin>(p.perfis.map((x) => [x.id, x]));
  const porUsuario = new Map<string, MedicaoAdmin[]>();
  for (const m of p.medicoes) {
    const lista = porUsuario.get(m.user_id) ?? [];
    lista.push(m);
    porUsuario.set(m.user_id, lista);
  }

  const delta = (lista: MedicaoAdmin[], chave: "peso" | "massaGorda" | "musculo") => {
    const comValor = lista.filter((m) => valorDe(m.dados, chave) !== null);
    if (comValor.length < 2) return null;
    const ultima = valorDe(comValor[0]!.dados, chave)!; // lista vem da mais recente
    const primeira = valorDe(comValor[comValor.length - 1]!.dados, chave)!;
    return Math.round((ultima - primeira) * 10) / 10;
  };

  return p.usuarios.map((u: UsuarioAdmin) => {
    const perfil = perfis.get(u.id);
    const lista = porUsuario.get(u.id) ?? [];
    return {
      id: u.id,
      email: u.email,
      nome: perfil?.nome ?? null,
      idade: perfil?.idade ?? null,
      sexo: perfil?.sexo ?? null,
      cadastrado_em: u.cadastrado_em,
      ultimo_acesso: u.ultimo_acesso,
      email_confirmado: u.email_confirmado,
      medicoes: lista.length,
      ultimaMedicao: lista[0]?.medido_em ?? null,
      deltaPeso: delta(lista, "peso"),
      deltaGordura: delta(lista, "massaGorda"),
      deltaMusculo: delta(lista, "musculo"),
    };
  });
}

export type Resumo = {
  usuarios: number;
  novos7: number;
  novos30: number;
  ativos30: number;
  medicoes: number;
  medicoes30: number;
  clientesComMedicao: number;
  mediaMedicoesPorCliente: number;
  acessos7: number;
  acessos30: number;
  visitantes7: number | null;
  visitantes30: number | null;
  recomendacoes30: number;
  leituras30: number;
  impressoes30: number;
  reduziramGordura: number;
  ganharamMusculo: number;
  comEvolucao: number;
};

export function resumir(p: PainelAdmin, clientes: ClienteResumo[]): Resumo {
  const t30 = diasAtras(30);
  const t7 = diasAtras(7);
  const desde = (iso: string | null, t: number) => (iso ? new Date(iso).getTime() >= t : false);

  const ativos = new Set<string>();
  for (const c of clientes) if (desde(c.ultimo_acesso, t30)) ativos.add(c.id);
  for (const m of p.medicoes) if (desde(m.medido_em, t30)) ativos.add(m.user_id);

  const somaEventos = (tipo: string, dias: number) => {
    const limite = diaLocal(new Date(diasAtras(dias - 1)));
    return p.eventos.filter((e) => e.tipo === tipo && e.dia >= limite).reduce((s, e) => s + e.total, 0);
  };

  const comMedicao = clientes.filter((c) => c.medicoes > 0);
  const comEvolucao = clientes.filter((c) => c.medicoes >= 2);

  return {
    usuarios: clientes.length,
    novos7: clientes.filter((c) => desde(c.cadastrado_em, t7)).length,
    novos30: clientes.filter((c) => desde(c.cadastrado_em, t30)).length,
    ativos30: ativos.size,
    medicoes: p.medicoes.length,
    medicoes30: p.medicoes.filter((m) => desde(m.medido_em, t30)).length,
    clientesComMedicao: comMedicao.length,
    mediaMedicoesPorCliente: comMedicao.length
      ? Math.round((p.medicoes.length / comMedicao.length) * 10) / 10
      : 0,
    acessos7: somaEventos("acesso", 7),
    acessos30: somaEventos("acesso", 30),
    visitantes7: p.visitantes7,
    visitantes30: p.visitantes30,
    recomendacoes30: somaEventos("recomendacao", 30),
    leituras30: somaEventos("leitura_foto", 30),
    impressoes30: somaEventos("impressao", 30),
    reduziramGordura: comEvolucao.filter((c) => c.deltaGordura !== null && c.deltaGordura < 0).length,
    ganharamMusculo: comEvolucao.filter((c) => c.deltaMusculo !== null && c.deltaMusculo > 0).length,
    comEvolucao: comEvolucao.length,
  };
}

/** Série diária dos últimos `dias` dias para os tipos de evento pedidos. */
export function serieDiaria(p: PainelAdmin, dias: number, tipos: string[]) {
  const pontos: Record<string, number | string>[] = [];
  for (let i = dias - 1; i >= 0; i--) {
    const dia = diaLocal(new Date(diasAtras(i)));
    const ponto: Record<string, number | string> = { dia };
    for (const t of tipos) {
      ponto[t] = p.eventos.filter((e) => e.dia === dia && e.tipo === t).reduce((s, e) => s + e.total, 0);
    }
    pontos.push(ponto);
  }
  return pontos;
}

/** Cadastros e medições por mês nos últimos `meses` meses. */
export function serieMensal(p: PainelAdmin, meses: number) {
  const agora = new Date();
  const pontos: { mes: string; cadastros: number; medicoes: number }[] = [];
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 15);
    pontos.push({ mes: mesLocal(d), cadastros: 0, medicoes: 0 });
  }
  const idx = new Map(pontos.map((x, i) => [x.mes, i]));
  for (const u of p.usuarios) {
    const i = idx.get(mesLocal(new Date(u.cadastrado_em)));
    if (i !== undefined) pontos[i]!.cadastros++;
  }
  for (const m of p.medicoes) {
    const i = idx.get(mesLocal(new Date(m.medido_em)));
    if (i !== undefined) pontos[i]!.medicoes++;
  }
  return pontos;
}

export function distribuicaoSexo(clientes: ClienteResumo[]) {
  const masc = clientes.filter((c) => c.sexo === "masculino").length;
  const fem = clientes.filter((c) => c.sexo === "feminino").length;
  return [
    { nome: "Feminino", total: fem },
    { nome: "Masculino", total: masc },
    { nome: "Não informado", total: clientes.length - masc - fem },
  ].filter((x) => x.total > 0);
}

export function distribuicaoIdade(clientes: ClienteResumo[]) {
  const faixas = ["18–29 anos", "30–44 anos", "45–59 anos", "60+ anos"];
  const contagem = new Map<string, number>(faixas.map((f) => [f, 0]));
  let semIdade = 0;
  let menores = 0;
  for (const c of clientes) {
    if (c.idade === null) semIdade++;
    else if (c.idade < 18) menores++;
    else {
      const f = faixaDeIdade(c.idade)!;
      contagem.set(f, (contagem.get(f) ?? 0) + 1);
    }
  }
  const saida = faixas.map((f) => ({ nome: f, total: contagem.get(f) ?? 0 }));
  if (menores) saida.unshift({ nome: "Menor de 18", total: menores });
  if (semIdade) saida.push({ nome: "Sem idade", total: semIdade });
  return saida;
}

/** Suplementos mais recomendados nas medições salvas. */
export function topSuplementos(p: PainelAdmin, limite = 10) {
  const contagem = new Map<string, { nome: string; categoria: string; total: number; alta: number }>();
  for (const m of p.medicoes) {
    for (const r of m.recomendacoes ?? []) {
      const atual = contagem.get(r.nome) ?? { nome: r.nome, categoria: r.categoria, total: 0, alta: 0 };
      atual.total++;
      if (r.prioridade === 1) atual.alta++;
      contagem.set(r.nome, atual);
    }
  }
  return [...contagem.values()].sort((a, b) => b.total - a.total).slice(0, limite);
}

/** Médias dos indicadores na última medição de cada cliente. */
export function mediasAtuais(p: PainelAdmin) {
  const vistos = new Set<string>();
  const ultimas: MedicaoAdmin[] = [];
  for (const m of p.medicoes) {
    if (vistos.has(m.user_id)) continue;
    vistos.add(m.user_id);
    ultimas.push(m);
  }
  const media = (chave: "peso" | "gorduraPerc" | "musculo" | "imc") => {
    const v = ultimas.map((m) => valorDe(m.dados, chave)).filter((x): x is number => x !== null);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  };
  return { peso: media("peso"), gorduraPerc: media("gorduraPerc"), musculo: media("musculo"), imc: media("imc") };
}
