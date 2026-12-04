/* =========================================================================
   cripto.js — "Cofre" da missão
   -------------------------------------------------------------------------
   POR QUE EXISTE: numa página estática (sem servidor), qualquer pessoa pode
   abrir o código-fonte. Se o endereço estivesse escrito no JS, o login seria
   só decoração. Aqui o endereço fica CRIPTOGRAFADO (AES-256-GCM) e a chave
   só nasce do par certo: NOME do convidado + WARFRAME favorito dele.

   COMO FUNCIONA (envelopes):
   1. Sorteamos uma "chave de dados" aleatória e trancamos o briefing com ela.
   2. Para CADA convidado (e para cada jeito de escrever o nome dele:
      só o primeiro nome ou o nome completo), derivamos uma chave com PBKDF2
      a partir de "nome|warframe" e trancamos dentro de um "envelope":
      a chave de dados + o nome bonitinho + o Warframe + a frase dele.
   3. No login, derivamos a chave a partir do que a pessoa digitou e
      tentamos abrir os envelopes. O AES-GCM recusa chave errada, então
      só o par certo abre o cofre. Nem os Warframes aparecem no código.
   ========================================================================= */
(function (global) {
  'use strict';

  const ITERACOES = 250000;          // custo do PBKDF2: deixa "chutar" lento
  const subtle = global.crypto.subtle;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  /* Normaliza texto: tira acentos, maiúsculas, espaços e símbolos.
     "João  Fredelli" -> "joaofredelli"   |   "NEKROS" -> "nekros" */
  function normalizar(texto) {
    return String(texto || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  /* Warframe: igual ao normalizar, mas "Rhino Prime" conta como "Rhino" */
  function normalizarFrame(texto) {
    return normalizar(texto).replace(/prime$/, '');
  }

  /* Jeitos aceitos de escrever um nome: primeiro nome e nome completo.
     "Pedro Jaworski" -> ["pedro", "pedrojaworski"] */
  function variantesNome(nome) {
    const limpo = String(nome || '').trim();
    const primeiro = normalizar(limpo.split(/\s+/)[0]);
    return [...new Set([primeiro, normalizar(limpo)].filter(Boolean))];
  }

  /* Base64 <-> bytes (o JSON do config só aceita texto) */
  function paraB64(bytes) {
    let s = '';
    new Uint8Array(bytes).forEach((b) => { s += String.fromCharCode(b); });
    return btoa(s);
  }
  function deB64(b64) {
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  }

  /* PBKDF2 transforma "nome|warframe" numa chave AES de 256 bits */
  async function derivarChave(senha, sal) {
    const base = await subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'PBKDF2', salt: sal, iterations: ITERACOES, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function cifrar(chave, bytes) {
    const iv = global.crypto.getRandomValues(new Uint8Array(12));
    const dados = await subtle.encrypt({ name: 'AES-GCM', iv }, chave, bytes);
    return { iv: paraB64(iv), dados: paraB64(dados) };
  }

  async function decifrar(chave, pacote) {
    return subtle.decrypt({ name: 'AES-GCM', iv: deB64(pacote.iv) }, chave, deB64(pacote.dados));
  }

  /* ---- USADO PELO GERADOR: tranca o briefing ----
     convidados = [{ nome: 'Pedro Jaworski', warframe: 'Rhino', frase: '...' }, ...] */
  async function trancar(briefing, convidados) {
    if (!convidados || !convidados.length) throw new Error('Informe ao menos um convidado.');
    const sal = global.crypto.getRandomValues(new Uint8Array(16));
    const bruta = global.crypto.getRandomValues(new Uint8Array(32));
    const chaveDados = await subtle.importKey('raw', bruta, 'AES-GCM', false, ['encrypt']);
    const cofre = await cifrar(chaveDados, enc.encode(JSON.stringify(briefing)));

    const envelopes = [];
    for (const c of convidados) {
      const frame = normalizarFrame(c.warframe);
      if (!frame) throw new Error('Falta o Warframe de ' + c.nome);
      // O que vai DENTRO do envelope: a chave + quem é o convidado
      const conteudo = enc.encode(JSON.stringify({
        k: paraB64(bruta), nome: c.nome.trim(), warframe: c.warframe.trim(), frase: c.frase || ''
      }));
      for (const n of variantesNome(c.nome)) {
        const kek = await derivarChave(n + '|' + frame, sal);
        envelopes.push(await cifrar(kek, conteudo));
      }
    }
    // Embaralha para a ordem não revelar nada
    envelopes.sort(() => Math.random() - 0.5);
    return { v: 2, sal: paraB64(sal), envelopes, cofre };
  }

  /* ---- USADO NO LOGIN: tenta abrir ----
     Retorna { convidado, briefing } ou null */
  async function destrancar(missao, nome, warframe) {
    const sal = deB64(missao.sal);
    const frame = normalizarFrame(warframe);
    // Tenta "joao" e "joaofredelli": quem digitou o nome completo também entra
    for (const n of variantesNome(nome)) {
      const kek = await derivarChave(n + '|' + frame, sal);
      for (const env of missao.envelopes) {
        try {
          const convidado = JSON.parse(dec.decode(await decifrar(kek, env)));
          const chave = await subtle.importKey('raw', deB64(convidado.k), 'AES-GCM', false, ['decrypt']);
          const briefing = JSON.parse(dec.decode(await decifrar(chave, missao.cofre)));
          delete convidado.k;   // a chave não precisa sair daqui
          return { convidado, briefing };
        } catch (e) { /* envelope de outra pessoa: tenta o próximo */ }
      }
    }
    return null;
  }

  global.Cofre = { normalizar, normalizarFrame, trancar, destrancar };
})(typeof window !== 'undefined' ? window : globalThis);
