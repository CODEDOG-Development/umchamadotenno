/* =========================================================================
   app.js — comportamento da página
   Fases: 1) utilidades  2) sons  3) fundo vivo  4) transmissão de abertura
          5) login  6) briefing  7) sessão e início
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
    setTimeout(() => flash.classList.remove('ativo'), 700);
  });

  /* ================= 6. BRIEFING ================= */
  let tickContagem;

  function abrirBriefing({ convidado: c, briefing: b }) {
    // textContent (e não innerHTML) = nada do que vem dos dados vira código
    const nome = c.nome.split(/\s+/)[0];
    $('nomeTenno').textContent = nome;
    $('frameTenno').textContent = c.warframe;
    $('fraseTenno').textContent = c.frase || '';
    $('fraseTenno').hidden = !c.frase;
    $('avisoDemo').textContent = b.aviso || '';
    $('avisoDemo').hidden = !b.aviso;
    $('dLocal').textContent = b.local || 'A definir';
    $('dEndereco').textContent = b.endereco || 'A definir';
    $('btnCopiar').hidden = !b.endereco;

    // Data/hora no fuso de Brasília (BR sem horário de verão desde 2019)
    const inicio = new Date(`${b.data}T${b.hora || '00:00'}:00-03:00`);
    const valido = !isNaN(inicio);
    $('dData').textContent = valido
      ? inicio.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })
      : 'A definir';
    $('dHora').textContent = b.hora ? b.hora.replace(':', 'h') : 'A definir';

    // Links de navegação (só aparecem quando já existe endereço)
    $('lnkMaps').hidden = $('lnkWaze').hidden = !b.endereco;
    const q = encodeURIComponent(b.endereco || '');
    $('lnkMaps').href = b.mapa || `https://www.google.com/maps/search/?api=1&query=${q}`;
    $('lnkWaze').href = `https://waze.com/ul?q=${q}&navigate=yes`;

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

    // Lista de recomendações
    const obs = (b.observacoes || []).filter(Boolean);
    $('blocoObs').hidden = !obs.length;
    const ul = $('listaObs');
    ul.textContent = '';
    obs.forEach((o) => { const li = document.createElement('li'); li.textContent = o; ul.appendChild(li); });

    // Contagem regressiva
    clearInterval(tickContagem);
    const dois = (n) => String(n).padStart(2, '0');
    // Sem horário definido: mostra só "faltam X dias"
    $('contagemDias').hidden = true;
    if (valido && !b.hora) {
      $('contagem').hidden = true;
      $('contagemFim').hidden = true;
      const hoje = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) + 'T00:00:00-03:00');
      const dias = Math.round((inicio - hoje) / 86400000);
      $('contagemDias').hidden = false;
      $('contagemDias').textContent = dias > 1 ? `Faltam ${dias} dias para a missão` : dias === 1 ? 'A missão é amanhã!' : dias === 0 ? 'A missão é hoje!' : 'Missão cumprida.';
      mostrarTela('telaMissao');
      return;
    }
    const atualizar = () => {
      const caixa = $('contagem');
      const ms = inicio - Date.now();
      caixa.hidden = !valido || ms <= 0;
      $('contagemFim').hidden = !valido || ms > 0;
      if (!valido || ms <= 0) { clearInterval(tickContagem); return; }
      $('cDias').textContent = dois(Math.floor(ms / 86400000));
      $('cHoras').textContent = dois(Math.floor(ms / 3600000) % 24);
      $('cMin').textContent = dois(Math.floor(ms / 60000) % 60);
      $('cSeg').textContent = dois(Math.floor(ms / 1000) % 60);
    };
    atualizar();
    tickContagem = setInterval(atualizar, 1000);

    mostrarTela('telaMissao');
  }

  // Copiar endereço
  $('btnCopiar').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('dEndereco').textContent);
      toast('Endereço copiado');
    } catch (e) {
      toast('Não deu para copiar: segure o texto para copiar');
    }
  });

  // Sair: apaga a sessão e volta ao login
  $('btnSair').addEventListener('click', () => {
    sessao.apagar();
    clearInterval(tickContagem);
    form.reset();
    avisar('');
    mostrarTela('telaLogin');
  });

  /* ================= 7. INÍCIO ================= */
  const salvo = sessao.ler();
  if (salvo && salvo.briefing && salvo.convidado) {
    abrirBriefing(salvo);             // recarregou a página: não pede login de novo
  } else {
    rodarBoot();
  }
}
