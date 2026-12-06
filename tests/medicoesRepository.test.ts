// Testes unitários do Repository (RF06/RF07 da ERS) com dublê do Supabase.
// Nenhum teste acessa o banco real.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MedicoesRepository } from "../src/lib/repositories/medicoesRepository.ts";

type Chamada = { metodo: string; args: unknown[] };

/** Dublê do cliente Supabase: registra as chamadas (mock) e devolve uma resposta pronta (stub). */
function criarSupabaseFalso(resposta: { data?: unknown; error?: { message: string } | null }) {
  const chamadas: Chamada[] = [];
  const consulta: any = {};
  for (const metodo of ["select", "eq", "order", "limit", "insert", "upsert", "delete", "maybeSingle"]) {
    consulta[metodo] = (...args: unknown[]) => {
      chamadas.push({ metodo, args });
      return consulta;
    };
  }
  consulta.then = (ok: (v: unknown) => unknown) => ok({ data: resposta.data ?? null, error: resposta.error ?? null });
  const cliente: any = {
    from: (tabela: string) => {
      chamadas.push({ metodo: "from", args: [tabela] });
      return consulta;
    },
  };
  return { cliente, chamadas };
}

describe("MedicoesRepository", () => {
  it("listarMedicoes filtra pelo id do usuário logado (um cliente não vê dados de outro)", async () => {
    // Arrange (stub devolve lista vazia; mock registra as chamadas)
    const { cliente, chamadas } = criarSupabaseFalso({ data: [] });
    const repo = new MedicoesRepository(cliente);
    // Act
    await repo.listarMedicoes("usuario-A");
    // Assert
    assert.deepEqual(chamadas.find((c) => c.metodo === "from")?.args, ["medicoes"]);
    assert.deepEqual(chamadas.find((c) => c.metodo === "eq")?.args, ["user_id", "usuario-A"]);
  });

  it("listarMedicoes usa o limite padrão de 60 medições, da mais recente para a mais antiga", async () => {
    const { cliente, chamadas } = criarSupabaseFalso({ data: [] });
    await new MedicoesRepository(cliente).listarMedicoes("u1");
    assert.deepEqual(chamadas.find((c) => c.metodo === "limit")?.args, [60]);
    assert.deepEqual(chamadas.find((c) => c.metodo === "order")?.args, ["medido_em", { ascending: false }]);
  });

  it("excluirMedicao exige o id da medição E o id do dono (não apaga medição de outra pessoa)", async () => {
    const { cliente, chamadas } = criarSupabaseFalso({});
    await new MedicoesRepository(cliente).excluirMedicao("usuario-A", "medicao-1");
    const filtros = chamadas.filter((c) => c.metodo === "eq").map((c) => c.args);
    assert.deepEqual(filtros, [["id", "medicao-1"], ["user_id", "usuario-A"]]);
  });

  it("buscarPerfil devolve null quando o usuário ainda não tem perfil", async () => {
    const { cliente } = criarSupabaseFalso({ data: null });
    const perfil = await new MedicoesRepository(cliente).buscarPerfil("novo");
    assert.equal(perfil, null);
  });

  it("salvarPerfil grava só os campos enviados (salvar medição não apaga nome nem cadência)", async () => {
    // Arrange: salvar uma medição manda só idade, sexo e altura
    const { cliente, chamadas } = criarSupabaseFalso({});
    // Act
    await new MedicoesRepository(cliente).salvarPerfil("u1", { idade: 40, sexo: "masculino", altura: 175 });
    // Assert
    const linha = chamadas.find((c) => c.metodo === "upsert")?.args[0] as Record<string, unknown>;
    assert.equal(linha["id"], "u1");
    assert.equal(linha["idade"], 40);
    assert.equal("nome" in linha, false);
    assert.equal("cadencia" in linha, false);
  });

  it("erro do banco vira exceção com a mensagem original", async () => {
    const { cliente } = criarSupabaseFalso({ error: { message: "falha de conexão" } });
    await assert.rejects(new MedicoesRepository(cliente).listarMedicoes("u1"), /falha de conexão/);
  });
});
