// Testes unitários da regra de recomendação (RF04/RF05 da ERS).
// Executar: node --experimental-transform-types --test tests/
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { faixaDeIdade, recomendar, perfilVazio, produtos, type Perfil } from "../src/lib/bioimpedancia.ts";

const perfil = (dados: Partial<Perfil>): Perfil => ({ ...perfilVazio, ...dados });

describe("faixaDeIdade: escolhe a estratégia de recomendação pela idade", () => {
  it("sem idade informada não escolhe faixa (retorna null)", () => {
    // Arrange
    const idade = null;
    // Act
    const faixa = faixaDeIdade(idade);
    // Assert
    assert.equal(faixa, null);
  });

  it("idade inválida (NaN, ex.: texto digitado no campo) não escolhe faixa (retorna null)", () => {
    assert.equal(faixaDeIdade(Number("abc")), null);
  });

  it("idade comum de adulto jovem (25) cai em 18–29 anos", () => {
    assert.equal(faixaDeIdade(25), "18–29 anos");
  });

  // Fronteira 30: vizinhos 29 e 31
  it("limite 29/30/31: 29 ainda é 18–29, 30 e 31 já são 30–44", () => {
    assert.equal(faixaDeIdade(29), "18–29 anos");
    assert.equal(faixaDeIdade(30), "30–44 anos");
    assert.equal(faixaDeIdade(31), "30–44 anos");
  });

  // Fronteira 45
  it("limite 44/45/46: 44 é 30–44, 45 e 46 são 45–59", () => {
    assert.equal(faixaDeIdade(44), "30–44 anos");
    assert.equal(faixaDeIdade(45), "45–59 anos");
    assert.equal(faixaDeIdade(46), "45–59 anos");
  });

  // Fronteira 60
  it("limite 59/60/61: 59 é 45–59, 60 e 61 são 60+", () => {
    assert.equal(faixaDeIdade(59), "45–59 anos");
    assert.equal(faixaDeIdade(60), "60+ anos");
    assert.equal(faixaDeIdade(61), "60+ anos");
  });
});

describe("recomendar: regra de negócio da recomendação de suplementos", () => {
  it("menor de idade (17) é bloqueado e não recebe nenhuma recomendação", () => {
    // Arrange
    const p = perfil({ idade: 17, gorduraPerc: 35, gorduraPercMax: 28 });
    // Act
    const r = recomendar(p);
    // Assert
    assert.equal(r.bloqueadoMenorIdade, true);
    assert.equal(r.recomendacoes.length, 0);
  });

  it("limite 18 anos: com 18 a pessoa já não é bloqueada", () => {
    const r = recomendar(perfil({ idade: 18 }));
    assert.equal(r.bloqueadoMenorIdade, false);
  });

  it("gordura acima da faixa normal indica o produto de controle de peso (Picolinato de Cromo) com prioridade 1", () => {
    const r = recomendar(perfil({ idade: 35, gorduraPerc: 35, gorduraPercMax: 28 }));
    const cromo = r.recomendacoes.find((x) => x.nome === produtos.cromo.nome);
    assert.ok(cromo, `recebido: ${r.recomendacoes.map((x) => x.nome).join(", ")}`);
    assert.equal(cromo.prioridade, 1);
  });

  it("segurança: gordura alta mas IMC abaixo do mínimo NÃO indica produto de emagrecimento", () => {
    const r = recomendar(perfil({ idade: 35, gorduraPerc: 35, gorduraPercMax: 28, imc: 17, imcMin: 18.5 }));
    const nomes = r.recomendacoes.map((x) => x.nome);
    assert.ok(!nomes.includes(produtos.cromo.nome) && !nomes.includes(produtos.psylax.nome), `recebido: ${nomes.join(", ")}`);
  });

  it("gordura exatamente no limite máximo (28 com máx 28) não é considerada alta", () => {
    const r = recomendar(perfil({ idade: 35, gorduraPerc: 28, gorduraPercMax: 28 }));
    assert.ok(!r.leituras.some((l) => l.rotulo === "Relação de gordura"));
  });

  it("o mesmo produto nunca aparece duas vezes na lista", () => {
    const r = recomendar(perfil({ idade: 65, sexo: "masculino", gorduraPerc: 35, gorduraPercMax: 25, visceral: 16 }));
    const nomes = r.recomendacoes.map((x) => x.nome);
    assert.equal(new Set(nomes).size, nomes.length);
  });
});
