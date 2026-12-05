/* =========================================================================
   app.js — comportamento da página
   Fases: 1) utilidades  2) sons  3) fundo vivo  4) transmissão de abertura
          5) login  6) música  7) digitação  8) navegação  9) início
   Tudo fica dentro de { } para não "vazar" variáveis para o resto da página.
   ========================================================================= */
{
  'use strict';

  /* ================= 1. UTILIDADES ================= */
  const $ = (id) => document.getElementById(id);
  const CONFIG = window.CONFIG || { convidados: [], missao: null };
  const reduzMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

  // sessionStorage pode falhar (modo privado, iframe): sempre com try/catch
  const sessao = {
    ler() { try { return JSON.parse(sessionStorage.getItem('despedida')); } catch (e) { return null; } },
    salvar(v) { try { sessionStorage.setItem('despedida', JSON.stringify(v)); } catch (e) {} },
    apagar() { try { sessionStorage.removeItem('despedida'); } catch (e) {} }
  };

  // Troca de tela: tira a classe ativa de todas e põe na escolhida
  function mostrarTela(id) {
    document.querySelectorAll('.tela').forEach((t) => t.classList.remove('tela--ativa'));
    $(id).classList.add('tela--ativa');
    window.scrollTo(0, 0);
  }

  let timerToast;
  function toast(texto) {
    const t = $('toast');
    t.textContent = texto;
    t.classList.add('ver');
    clearTimeout(timerToast);
    timerToast = setTimeout(() => t.classList.remove('ver'), 2200);
  }

  /* ================= 2. SONS (sintetizados, sem arquivos de áudio) ================= */
  let audio = null;
  let somLigado = true;
  function bip(freq, dur = 0.06, tipo = 'square', vol = 0.04, atraso = 0) {
    if (!somLigado) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime + atraso;
      const osc = audio.createOscillator();
      const ganho = audio.createGain();
      osc.type = tipo;
      osc.frequency.setValueAtTime(freq, t0);
      ganho.gain.setValueAtTime(vol, t0);
      ganho.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(ganho).connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + dur);
    } catch (e) { /* navegador sem áudio: segue em silêncio */ }
  }
  const sons = {
    tecla: () => bip(1400 + Math.random() * 400, 0.025, 'square', 0.015),
    erro: () => { bip(180, 0.18, 'sawtooth', 0.05); bip(120, 0.25, 'sawtooth', 0.05, 0.12); },
    sucesso: () => [523, 659, 784, 1046].forEach((f, i) => bip(f, 0.22, 'triangle', 0.05, i * 0.09))
  };
  $('btnSom').addEventListener('click', () => {
    somLigado = !somLigado;
    $('btnSom').setAttribute('aria-pressed', String(somLigado));
    if (somLigado) sons.tecla();
  });

  /* ================= 3. FUNDO VIVO: parallax + partículas ================= */
  const imgFundo = document.querySelector('.fundo__img');
  if (!reduzMovimento) {
    window.addEventListener('pointermove', (e) => {
      const x = (e.clientX / innerWidth - 0.5) * -18;
      const y = (e.clientY / innerHeight - 0.5) * -18;
      imgFundo.style.setProperty('--px', x.toFixed(1) + 'px');
      imgFundo.style.setProperty('--py', y.toFixed(1) + 'px');
    });
  }

  // Partículas "do Vazio" subindo devagar
  const tela = $('particulas');
  const ctx = tela.getContext('2d');
  const cores = ['#d9ff1f', '#ff1f6e', '#b35cff', '#ffffff'];
  let parts = [];
  function redimensionar() {
    tela.width = innerWidth * devicePixelRatio;
    tela.height = innerHeight * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const qtd = Math.min(70, Math.round(innerWidth / 18));
    parts = Array.from({ length: qtd }, () => novaParticula(true));
  }
  function novaParticula(qualquerAltura) {
    return {
      x: Math.random() * innerWidth,
      y: qualquerAltura ? Math.random() * innerHeight : innerHeight + 10,
      r: Math.random() * 1.8 + 0.4,
      v: Math.random() * 0.4 + 0.15,
      a: Math.random() * 0.6 + 0.2,
      c: cores[Math.floor(Math.random() * cores.length)]
    };
  }
  function animar() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.y -= p.v;
      p.x += Math.sin(p.y / 40) * 0.2;
      if (p.y < -10) Object.assign(p, novaParticula(false));
      ctx.globalAlpha = p.a;
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x, p.y, p.r * 2, p.r * 2);   // quadradinhos = visual "digital"
    }
    requestAnimationFrame(animar);
  }
  const obsTamanho = new ResizeObserver(redimensionar);
  obsTamanho.observe(document.body);
  if (!reduzMovimento) requestAnimationFrame(animar);

  /* ================= 4. TRANSMISSÃO DE ABERTURA (efeito máquina de escrever) ================= */
  const linhasBoot = [
    'Estabelecendo link com o Orbiter…',
    'Sinal criptografado detectado: OPERAÇÃO DESPEDIDA.',
    'Alvo da missão: Ivan. Status: prestes a se casar.',
    'Somente Tenno autorizados. Identifique-se.'
  ];
  let bootPulado = false;

  async function rodarBoot() {
    const caixa = $('bootLinhas');
    for (const linha of linhasBoot) {
      if (bootPulado) return;
      const p = document.createElement('p');
      const cursor = document.createElement('span');
      cursor.className = 'cursor';
      caixa.appendChild(p);
      for (const letra of linha) {
        if (bootPulado) return;
        p.textContent += letra;
        p.appendChild(cursor);
        if (letra !== ' ') sons.tecla();
        await esperar(reduzMovimento ? 0 : 28);
      }
      cursor.remove();
      await esperar(reduzMovimento ? 0 : 380);
    }
    await esperar(700);
    if (!bootPulado) irParaLogin();
  }
  function irParaLogin() {
    bootPulado = true;
    mostrarTela('telaLogin');
    $('nome').focus();
  }
  $('btnPular').addEventListener('click', irParaLogin);

  /* ================= 5. LOGIN ================= */
  // Lista de Warframes (js/warframes.js) para o autocompletar: ajuda a digitar certo
  const warframes = window.WARFRAMES || [];
  $('listaWarframes').innerHTML = warframes.map((w) => `<option value="${w}"></option>`).join('');

  /* Corretor do Códex: se a pessoa digitar um Warframe que não existe
     ("Nekrons"), sugerimos o mais parecido ("Nekros"). Usa a distância de
     Levenshtein = quantas letras trocar/tirar/pôr para um virar o outro. */
  function distancia(a, b) {
    const linha = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let anterior = linha[0];
      linha[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const guardado = linha[j];
        linha[j] = Math.min(linha[j] + 1, linha[j - 1] + 1, anterior + (a[i - 1] === b[j - 1] ? 0 : 1));
        anterior = guardado;
      }
    }
    return linha[b.length];
  }
  function conferirGrafia(digitado) {
    const d = Cofre.normalizarFrame(digitado);
    if (!warframes.length || warframes.some((w) => Cofre.normalizarFrame(w) === d)) return { existe: true };
    let melhor = null, menor = Infinity;
    for (const w of warframes) {
      const dist = distancia(d, Cofre.normalizarFrame(w));
      if (dist < menor) { menor = dist; melhor = w; }
    }
    return { existe: false, sugestao: menor <= 3 ? melhor : null };
  }

  // Som de tecla nos campos (só um charme)
  document.querySelectorAll('.campo input').forEach((inp) => inp.addEventListener('input', sons.tecla));

  // Mensagens de erro que vão ficando mais "debochadas"
  const provocacoes = [
    'Acesso negado. As respostas não batem com o registro do clã.',
    'Negado de novo. Tem certeza que conhece o noivo?',
    'O Orbiter está começando a desconfiar de você…',
    'Última chance antes do bloqueio temporário.'
  ];
  const MAX_TENTATIVAS = 5;
  const BLOQUEIO_SEG = 30;
  let erros = 0;
  let bloqueadoAte = 0;

  const form = $('formLogin');
  const btn = $('btnEntrar');
  const msg = $('msgLogin');

  function avisar(texto, ok = false) {
    msg.textContent = texto;
    msg.classList.toggle('ok', ok);
  }

  function negar(texto) {
    sons.erro();
    avisar(texto);
    form.classList.remove('negado');
    void form.offsetWidth;            // "reinicia" a animação
    form.classList.add('negado');
    setTimeout(() => form.classList.remove('negado'), 950);   // limpa o glitch depois
  }

  function iniciarBloqueio() {
    bloqueadoAte = Date.now() + BLOQUEIO_SEG * 1000;
    btn.disabled = true;
    const tic = setInterval(() => {
      const falta = Math.ceil((bloqueadoAte - Date.now()) / 1000);
      if (falta <= 0) {
        clearInterval(tic);
        btn.disabled = false;
        btn.querySelector('.btn__texto').textContent = 'Iniciar missão';
        erros = 0;
        $('tentativas').textContent = '';
        avisar('Sistema liberado. Tente com calma.');
        return;
      }
      btn.querySelector('.btn__texto').textContent = `Bloqueado · ${falta}s`;
    }, 250);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();                       // não recarrega a página
    if (Date.now() < bloqueadoAte) return;

    const nome = $('nome').value.trim();
    const warframe = $('warframe').value.trim();

    // Validação: marca os campos vazios
    let vazio = null;
    for (const id of ['nome', 'warframe']) {
      const v = !$(id).value.trim();
      $(id).setAttribute('aria-invalid', String(v));
      if (v && !vazio) vazio = $(id);
    }
    if (vazio) { negar('Preencha os dois campos, Tenno.'); vazio.focus(); return; }

    // Warframe inexistente não gasta tentativa: só avisa e sugere a grafia
    const grafia = conferirGrafia(warframe);
    if (!grafia.existe) {
      $('warframe').setAttribute('aria-invalid', 'true');
      negar(grafia.sugestao
        ? `"${warframe}" não consta no Códex. Você quis dizer ${grafia.sugestao}?`
        : `"${warframe}" não consta no Códex. Confira a grafia.`);
      $('warframe').focus();
      return;
    }
    if (!CONFIG.missao) { negar('Missão não configurada (falta o js/config.js).'); return; }

    // Ainda dentro do clique: "destrava" a música (navegadores só deixam
    // tocar áudio logo depois de uma ação da pessoa). Ela começa muda.
    musica.preparar();

    // Estado "decifrando…"
    btn.disabled = true;
    btn.classList.add('carregando');
    btn.querySelector('.btn__texto').textContent = 'Decifrando…';
    avisar('');

    let resultado = null;
    try {
      resultado = await Cofre.destrancar(CONFIG.missao, nome, warframe);
    } catch (err) {
      console.error(err);
    }

    btn.classList.remove('carregando');
    btn.querySelector('.btn__texto').textContent = 'Iniciar missão';
    btn.disabled = false;

    if (!resultado) {
      musica.cancelar();
      erros++;
      const restantes = MAX_TENTATIVAS - erros;
      negar(provocacoes[Math.min(erros - 1, provocacoes.length - 1)]);
      $('tentativas').textContent = restantes > 0 ? `Tentativas restantes: ${restantes}` : '';
      if (restantes <= 0) iniciarBloqueio();
      return;
    }

    // Sucesso!
    sons.sucesso();
    avisar('Acesso concedido.', true);
    const dados = resultado;          // { convidado, briefing }
    sessao.salvar(dados);
    const flash = $('flash');
    flash.classList.add('ativo');
    await esperar(reduzMovimento ? 0 : 450);
    abrirBriefing(dados);
    musica.tocar();                   // The Second Dream entra na navegação
    setTimeout(() => flash.classList.remove('ativo'), 700);
  });

  /* ================= 6. MÚSICA (Somachord) =================
     Usamos o <audio> direto (sem Web Audio) porque assim a música também
     funciona abrindo o index.html direto do computador (file://). */
  const musica = (() => {
    const el = $('musica');
    const soma = $('soma');
    const botao = $('btnMusica');
    const vol = $('volMusica');
    let fade = null;
    let quebrada = false;

    // Arquivo não existe (ou formato não suportado): esconde o tocador
    el.addEventListener('error', () => { quebrada = true; soma.hidden = true; });

    function marcar(tocando) {
      botao.setAttribute('aria-pressed', String(tocando));
      botao.setAttribute('aria-label', tocando ? 'Pausar música' : 'Tocar música');
      soma.classList.toggle('tocando', tocando);
      if (tocando) soma.classList.remove('chamar');
    }
    el.addEventListener('play', () => marcar(true));
    el.addEventListener('pause', () => marcar(false));

    // Sobe o volume aos poucos (no iPhone o volume é do aparelho: ignora)
    function subirVolume() {
      clearInterval(fade);
      const alvo = Number(vol.value);
      el.volume = 0;
      fade = setInterval(() => {
        el.volume = Math.min(alvo, el.volume + 0.03);
        if (el.volume >= alvo) clearInterval(fade);
      }, 80);
    }

    return {
      preparar() {
        if (quebrada) return;
        el.muted = true;
        const p = el.play();
        if (p) p.catch(() => {});
      },
      cancelar() {
        el.pause();
        el.muted = false;
        try { el.currentTime = 0; } catch (e) {}
      },
      tocar() {
        if (quebrada) return;
        soma.hidden = false;
        el.muted = false;
        try { el.currentTime = 0; } catch (e) {}
        subirVolume();
        const p = el.play();
        // Sem permissão (ex.: página recarregada): o botão fica piscando
        if (p) p.catch(() => soma.classList.add('chamar'));
      },
      mostrarParado() {
        if (quebrada) return;
        soma.hidden = false;
        soma.classList.add('chamar');
      },
      parar() {
        el.pause();
        soma.hidden = true;
      },
      iniciarControles() {
        botao.addEventListener('click', () => {
          if (el.paused) { el.muted = false; subirVolume(); el.play().catch(() => {}); }
          else el.pause();
        });
        vol.addEventListener('input', () => { clearInterval(fade); el.volume = Number(vol.value); });
      }
    };
  })();
  musica.iniciarControles();

  /* ================= 7. DIGITAÇÃO COM SOM (reaproveitada na Lotus) ================= */
  let digitacaoId = 0;
  async function digitar(elemento, texto, velocidade = 24) {
    const meu = ++digitacaoId;           // se começar outra digitação, esta para
    elemento.textContent = '';
    const cursor = document.createElement('span');
    cursor.className = 'cursor';
    for (const letra of texto) {
      if (meu !== digitacaoId) return;
      cursor.remove();
      elemento.append(letra);
      elemento.appendChild(cursor);
      if (letra !== ' ') sons.tecla();
      await esperar(reduzMovimento ? 0 : velocidade);
    }
    await esperar(1200);
    if (meu === digitacaoId) cursor.remove();
  }

  /* ================= 8. NAVEGAÇÃO (tela após o login) ================= */
  let tickContagem;
  let nosAtuais = [];
  let textoLotus = '';

  /* ---- A Terra: gira, desacelera e trava no Brasil ----
     A folha terra-quadros.webp tem 60 quadros (1 volta) de 300px em 10 colunas.
     No quadro 10 o Brasil está de frente; é nele que o planeta para. */
  const terra = (() => {
    const QUADROS = 60, COLUNAS = 10, LADO = 300, ALVO = 10;
    const canvas = $('terra');
    const ctx = canvas.getContext('2d');
    const folha = new Image();
    let pronta = false;
    let quadro = 0;
    let animacao = null;
    folha.onload = () => { pronta = true; desenhar(quadro); };
    folha.src = 'assets/terra-quadros.webp';

    function desenhar(q) {
      quadro = ((Math.round(q) % QUADROS) + QUADROS) % QUADROS;
      const lado = canvas.clientWidth * devicePixelRatio;
      if (!lado) return;
      if (canvas.width !== lado) { canvas.width = lado; canvas.height = lado; }
      ctx.clearRect(0, 0, lado, lado);
      if (!pronta) return;
      const sx = (quadro % COLUNAS) * LADO;
      const sy = Math.floor(quadro / COLUNAS) * LADO;
      ctx.drawImage(folha, sx, sy, LADO, LADO, 0, 0, lado, lado);
    }

    // Gira ~1,5 volta freando (easeOutCubic) e termina exatamente no ALVO
    function travar(aoTravar) {
      cancelAnimationFrame(animacao);
      const inicio = performance.now();
      const duracao = reduzMovimento ? 0 : 3200;
      const de = ALVO - QUADROS * 1.5;             // começa uma volta e meia "antes"
      const passo = (agora) => {
        const t = duracao ? Math.min(1, (agora - inicio) / duracao) : 1;
        const suave = 1 - Math.pow(1 - t, 3);
        desenhar(de + (ALVO - de) * suave);
        if (t < 1) animacao = requestAnimationFrame(passo);
        else aoTravar();
      };
      animacao = requestAnimationFrame(passo);
    }
    return { desenhar: () => desenhar(quadro), travar };
  })();

  // Monta os nós do mapa. Posições (u, v) RELATIVAS AO PLANETA:
  // 0,0 = canto superior esquerdo do planeta; 1,1 = canto inferior direito.
  // Belo Horizonte fica em u 0,517 / v 0,872 no quadro em que o planeta trava.
  function montarNos(b) {
    return [
      { id: 'orbiter', estado: 'feito', u: -0.1, v: 0.1, um: -0.12, vm: 0.6, nome: 'Seu Orbiter', sub: 'Ponto de partida' },
      { id: 'missao', estado: 'ativo', u: 0.517, v: 0.872, nome: b.local || 'Missão', sub: b.regiao || '' },
      { id: 'ressaca', estado: 'bloq', u: 1.08, v: 0.62, um: 1.05, vm: 0.36, nome: 'Recuperação', sub: '13/12 · Sobrevivência',
        req: `Requer: concluir ${b.local || 'a despedida'}`,
        desc: 'Missão de sobrevivência no domingo seguinte. Água, Advil e silêncio absoluto. Liberada só depois da extração.' },
      { id: 'juncao', estado: 'bloq', u: 1.0, v: 0.12, um: 0.95, vm: 0.0, nome: 'Junção: Altar', sub: '15/07/2027',
        req: 'Requer: concluir a Recuperação',
        desc: 'A junção final do noivo. Nesta, o Ivan entra sozinho e sai com esquadrão para a vida toda.' }
    ];
  }

  function desenharMapa() {
    const caixa = $('nos');
    caixa.textContent = '';
    nosAtuais.forEach((n) => {
      const bt = document.createElement('button');
      bt.type = 'button';
      bt.className = `no no--${n.estado}`;
      bt.dataset.id = n.id;
      bt.setAttribute('aria-pressed', 'false');
      const icone = document.createElement('span');
      icone.className = 'no__icone';
      const rotulo = document.createElement('span');
      rotulo.className = 'no__rotulo';
      const b = document.createElement('b');
      b.textContent = n.nome;
      const small = document.createElement('small');
      small.textContent = n.sub;
      rotulo.append(b, small);
      bt.append(icone, rotulo);
      bt.addEventListener('click', () => { sons.tecla(); selecionarNo(n.id); });
      caixa.appendChild(bt);
    });
    posicionarNos();
  }

  // Converte (u, v) do planeta em % do mapa. Roda de novo a cada redimensionamento.
  function posicionarNos() {
    const mapa = $('mapa').getBoundingClientRect();
    const pl = document.querySelector('.planeta').getBoundingClientRect();
    if (!mapa.width) return;
    const celular = innerWidth <= 600;      // no celular alguns nós mudam de lugar (um, vm)
    nosAtuais.forEach((n) => {
      const u = celular && n.um != null ? n.um : n.u;
      const v = celular && n.vm != null ? n.vm : n.v;
      n.x = ((pl.left - mapa.left) + u * pl.width) / mapa.width * 100;
      n.y = ((pl.top - mapa.top) + v * pl.height) / mapa.height * 100;
      const bt = document.querySelector(`.no[data-id="${n.id}"]`);
      bt.style.left = n.x + '%';
      bt.style.top = n.y + '%';
      bt.classList.toggle('no--esq', n.x > (celular ? 45 : 58));   // perto da borda direita: rótulo à esquerda
    });
    // Rotas: Orbiter -> missão (feita, verde) e missão -> próximos (tracejada)
    const pt = (id) => { const n = nosAtuais.find((x) => x.id === id); return `${n.x.toFixed(2)},${n.y.toFixed(2)}`; };
    $('rotaFeita').setAttribute('points', [pt('orbiter'), pt('missao')].join(' '));
    $('rotaBloq').setAttribute('points', [pt('missao'), pt('ressaca'), pt('juncao')].join(' '));
  }
  const obsMapa = new ResizeObserver(() => { if (nosAtuais.length) posicionarNos(); terra.desenhar(); });
  obsMapa.observe($('mapa'));

  // Sequência de chegada: planeta gira, trava no Brasil e o alvo aparece
  function travarAlvo(regiao) {
    const mapa = $('mapa');
    mapa.classList.remove('travado');
    $('mapaStatus').textContent = 'Localizando alvo…';
    terra.travar(() => {
      mapa.classList.add('travado');
      $('mapaStatus').textContent = 'Alvo travado · ' + (regiao || 'Terra');
      [880, 1175].forEach((f, i) => bip(f, 0.12, 'triangle', 0.04, i * 0.1));
    });
  }

  function selecionarNo(id) {
    const n = nosAtuais.find((x) => x.id === id);
    if (!n) return;
    document.querySelectorAll('.no').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.id === id)));
    const ativo = n.id === 'missao' || n.id === 'orbiter';
    $('infoAtiva').hidden = !ativo;
    $('infoBloq').hidden = ativo;
    if (!ativo) {
      $('bRegiao').textContent = 'Terra · ' + n.sub;
      $('bNome').textContent = n.nome;
      $('bReq').textContent = n.req;
      $('bDesc').textContent = n.desc;
    }
  }
  $('btnVoltarNo').addEventListener('click', () => selecionarNo('missao'));

  function abrirBriefing({ convidado: c, briefing: b }) {
    document.body.classList.add('em-nav');
    // textContent (e não innerHTML) = nada do que vem dos dados vira código
    const nome = c.nome.split(/\s+/)[0];
    $('nomeTenno').textContent = nome;
    $('frameTenno').textContent = c.warframe;
    $('avisoDemo').textContent = b.aviso || '';
    $('avisoDemo').hidden = !b.aviso;
    $('mRegiao').textContent = 'Terra · ' + (b.regiao || '');
    $('mNome').textContent = b.local || 'A definir';
    $('dLocal').textContent = b.local || '';
    $('dEndereco').textContent = b.endereco || 'A definir';
    $('btnCopiar').hidden = !b.endereco;

    // Esquadrão: cartões com retrato. A lista vem de dentro do cofre,
    // então só quem já entrou vê quem joga com qual Warframe.
    const ul = $('listaEsquadrao');
    ul.textContent = '';
    let meuRetrato = '';
    (b.esquadrao || []).forEach((m) => {
      const li = document.createElement('li');
      const souEu = Cofre.normalizar(m.nome) === Cofre.normalizar(nome);
      li.className = [souEu ? 'eu' : '', m.noivo ? 'noivo' : ''].join(' ').trim();
      if (m.img) {
        const img = document.createElement('img');
        img.src = m.img;
        img.alt = m.frame;
        img.loading = 'lazy';
        li.appendChild(img);
        if (souEu) meuRetrato = m.img;
      }
      const bNome = document.createElement('b');
      bNome.textContent = m.nome;
      const sFrame = document.createElement('small');
      sFrame.textContent = m.frame;
      li.append(bNome, sFrame);
      ul.appendChild(li);
    });
    $('retratoTenno').hidden = !meuRetrato;
    if (meuRetrato) { $('retratoTenno').src = meuRetrato; $('retratoTenno').alt = c.warframe; }

    // Data/hora no fuso de Brasília (BR sem horário de verão desde 2019)
    const inicio = new Date(`${b.data}T${b.hora || '00:00'}:00-03:00`);
    const valido = !isNaN(inicio);
    const opcData = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' };
    $('dData').textContent = valido ? inicio.toLocaleDateString('pt-BR', opcData) : 'A definir';
    const horaTexto = b.hora ? b.hora.replace(':00', 'h').replace(':', 'h') : '';
    $('dHora').textContent = horaTexto || 'A definir';

    // Links de navegação (só aparecem quando já existe endereço)
    $('lnkMaps').hidden = $('lnkWaze').hidden = !b.endereco;
    const destino = encodeURIComponent(`${b.local ? b.local + ', ' : ''}${b.endereco || ''}`);
    $('lnkMaps').href = b.mapa || `https://www.google.com/maps/dir/?api=1&destination=${destino}`;
    $('lnkWaze').href = `https://waze.com/ul?q=${destino}&navigate=yes`;

    // Google Agenda (funciona em qualquer celular, sem baixar arquivo)
    if (valido && b.hora) {
      const fim = new Date(inicio.getTime() + (b.duracaoHoras || 5) * 3600000);
      const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
      const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: 'Despedida de solteiro do Ivan',
        dates: `${fmt(inicio)}/${fmt(fim)}`,
        location: `${b.local || ''} — ${b.endereco || ''}`,
        details: 'Operação despedida. Não conte para ninguém fora do clã.'
      });
      $('lnkAgenda').href = `https://calendar.google.com/calendar/render?${params}`;
      $('lnkAgenda').hidden = false;
    } else {
      $('lnkAgenda').hidden = true;
    }

    // Confirmar presença no WhatsApp (só aparece se o número foi configurado)
    const zap = String(b.whatsapp || '').replace(/\D/g, '');
    $('lnkZap').hidden = !zap;
    if (zap) {
      const texto = encodeURIComponent(`Fala, Ivan! Aqui é ${nome} (${c.warframe}): missão aceita, estarei na despedida!`);
      $('lnkZap').href = `https://wa.me/${zap}?text=${texto}`;
    }

    // Contagem regressiva
    clearInterval(tickContagem);
    const dois = (n) => String(n).padStart(2, '0');
    $('contagemDias').hidden = true;
    const atualizar = () => {
      const ms = inicio - Date.now();
      $('contagem').hidden = !valido || ms <= 0;
      $('contagemFim').hidden = !valido || ms > 0;
      if (!valido || ms <= 0) { clearInterval(tickContagem); return; }
      $('cDias').textContent = dois(Math.floor(ms / 86400000));
      $('cHoras').textContent = dois(Math.floor(ms / 3600000) % 24);
      $('cMin').textContent = dois(Math.floor(ms / 60000) % 60);
      $('cSeg').textContent = dois(Math.floor(ms / 1000) % 60);
    };
    atualizar();
    tickContagem = setInterval(atualizar, 1000);

    // Mapa
    nosAtuais = montarNos(b);
    mostrarTela('telaMissao');        // primeiro mostra (o mapa precisa ter tamanho)
    desenharMapa();
    selecionarNo('missao');
    travarAlvo(b.regiao ? b.regiao.split('·').pop().trim() : '');

    // Transmissão da Lotus, digitada com som
    const dia = valido ? inicio.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }) : '';
    textoLotus = `${nome}, aqui é a Lotus. ${c.frase ? c.frase + ' ' : ''}`
      + `Seu alvo: ${b.local}${b.regiao ? ', ' + b.regiao.split('·')[0].trim() : ''}. `
      + (dia ? `${dia}${horaTexto ? ', às ' + horaTexto : ''}. ` : '')
      + 'Reúna o esquadrão e não se atrase, Tenno.';
    setTimeout(() => digitar($('transTexto'), textoLotus), reduzMovimento ? 0 : 900);
  }
  $('btnRepetir').addEventListener('click', () => digitar($('transTexto'), textoLotus));

  // Copiar endereço
  $('btnCopiar').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('dEndereco').textContent);
      toast('Endereço copiado');
    } catch (e) {
      toast('Não deu para copiar: segure o texto para copiar');
    }
  });

  // Sair: apaga a sessão, para a música e volta ao login
  $('btnSair').addEventListener('click', () => {
    sessao.apagar();
    clearInterval(tickContagem);
    digitacaoId++;
    musica.parar();
    document.body.classList.remove('em-nav');
    form.reset();
    avisar('');
    mostrarTela('telaLogin');
  });

  /* ================= 9. INÍCIO ================= */
  const salvo = sessao.ler();
  if (salvo && salvo.briefing && salvo.convidado) {
    abrirBriefing(salvo);             // recarregou a página: não pede login de novo
    musica.mostrarParado();           // sem clique, o navegador não deixa tocar sozinho
  } else {
    rodarBoot();
  }
}
