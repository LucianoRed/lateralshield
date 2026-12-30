// Mission Control do LateralShield: seção "Mitigação imediata".
//
// Mostra a lista de CVEs críticas com filtros e a atualiza. Quem consulta a API da
// Red Hat, valida e guarda é o servidor, no cves.php; daqui sai só o pedido. A validação
// deste arquivo vale para a lista importada: serve ao modo local e avisa antes do envio.
(function () {
  'use strict';
  const FORMATO = 'lateralshield-cves', CORRIGIDO = 'Correção publicada', SEM_COMPONENTE = 'Sem componente informado';
  const ORDEM = ['corrigido', 'mitigado', 'exposto', 'nao-avaliado', 'nao-se-aplica'];
  const F = { tec: '', st: '', cor: '', comp: '', q: '' };
  let C = null, aviso = null, ocupado = false;

  // ---------------------------------------------------------------- validação
  function validar(j, produtos) {
    const recusar = motivo => { throw new Error('Lista recusada: ' + motivo + '. Nada foi alterado.'); };
    const data = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x));
    const textos = (x, re) => Array.isArray(x) && x.every(t => typeof t === 'string' && t && (!re || re.test(t)));
    const nota = x => typeof x === 'number' && x >= 0 && x <= 10;
    if (!j || j.formato !== FORMATO || j.versao !== 1) recusar('o arquivo não é uma lista de CVEs do LateralShield que esta versão reconheça');
    if (!data(j.gerada) || Date.parse(j.gerada) > Date.now() + 864e5) recusar('a data da lista é inválida ou está no futuro');
    if (!Number.isInteger(j.janela_dias) || j.janela_dias < 1 || !nota(j.nota_minima) || !Array.isArray(j.cves)) recusar('conteúdo fora do formato');
    const vistas = new Set();
    const cves = j.cves.map(v => {
      if (!v || !/^CVE-\d{4}-\d{4,7}$/.test(v.id) || vistas.has(v.id)) recusar('identificador inválido ou repetido');
      vistas.add(v.id);
      const tecs = x => textos(x) && x.every(t => produtos.includes(t));
      if (!nota(v.nota) || !data(v.publicada) || typeof v.descricao !== 'string' || !v.descricao || !tecs(v.tecnologias) || !Array.isArray(v.grupos) || !v.grupos.length
        || !v.grupos.every(g => g && tecs([g.tecnologia]) && typeof g.situacao === 'string' && textos(g.produtos) && textos(g.advisories, /^RH[SBE]A-\d{4}:\d{1,7}$/))) recusar('dados inesperados em ' + v.id);
      return {
        id: v.id, nota: v.nota, publicada: v.publicada, descricao: v.descricao, tecnologias: v.tecnologias,
        grupos: v.grupos.map(g => ({ tecnologia: g.tecnologia, situacao: g.situacao, produtos: g.produtos, advisories: g.advisories }))
      };
    });
    return { gerada: j.gerada, janela_dias: j.janela_dias, nota_minima: j.nota_minima, cves: cves };
  }

  // ---------------------------------------------------------------- filtros
  // A descrição da Red Hat começa pelo componente: "kernel: …", "chromium-browser: …".
  function componente(v) {
    const i = v.descricao.indexOf(': ');
    return i > 0 ? v.descricao.slice(0, i) : SEM_COMPONENTE;
  }
  const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function passa(id) {
    const v = C.CVE[id], it = C.item(id);
    if (F.st && it.status !== F.st) return false;
    // Uma CVE que saiu da lista só tem o registro: não há como saber tecnologia, correção ou componente.
    if (!v && (F.tec || F.cor || F.comp)) return false;
    if (v) {
      if (F.comp && componente(v) !== F.comp) return false;
      // Com uma tecnologia escolhida, a correção é avaliada só nos produtos dela.
      const grupos = v.grupos.filter(g => !F.tec || g.tecnologia === F.tec);
      if (F.tec && !v.tecnologias.includes(F.tec)) return false;
      if (F.cor === 'com' && !grupos.some(g => g.situacao === CORRIGIDO)) return false;
      if (F.cor === 'sem' && !grupos.some(g => g.situacao !== CORRIGIDO)) return false;
    }
    const alvo = semAcento([id, it.responsavel, it.nota].concat(v ? [v.descricao].concat(v.grupos.map(g => g.situacao + ' ' + g.produtos.join(' ') + ' ' + g.advisories.join(' '))) : []).join(' '));
    return semAcento(F.q).split(/\s+/).every(p => alvo.includes(p));
  }
  const filtrando = () => Object.keys(F).some(k => F[k].trim());
  function limpar() { Object.keys(F).forEach(k => { F[k] = ''; }); }
  const todas = () => C.naJanela().concat(C.antigas());

  function chips(rotulo, chave, opcoes) {
    return '<div class="bar"><span class="lb">' + rotulo + '</span>' + opcoes.map(o =>
      '<button type="button" class="chip' + (F[chave] === o[0] ? ' on' : '') + '" aria-pressed="' + (F[chave] === o[0]) + '" data-cve-filtro="' + chave + '" data-valor="' + o[0] + '">' + C.esc(o[1]) + (o[2] != null ? '<small>' + o[2] + '</small>' : '') + '</button>').join('') + '</div>';
  }
  function desenharFiltros() {
    const ids = todas(), comDados = ids.map(id => C.CVE[id]).filter(Boolean), comps = {};
    comDados.forEach(v => { const c = componente(v); comps[c] = (comps[c] || 0) + 1; });
    // Uma lista nova pode não ter mais o componente escolhido.
    if (F.comp && !comps[F.comp]) F.comp = '';
    const nomes = Object.keys(comps).sort((a, b) => comps[b] - comps[a] || a.localeCompare(b));
    const st = C.contar(ids), curto = s => s.length > 60 ? s.slice(0, 59) + '…' : s;
    C.el.querySelector('#cv-filtros').innerHTML =
      chips('Tecnologia', 'tec', [['', 'Todas', ids.length]].concat(C.produtos.map(t => [t, C.TEC[t].curto, comDados.filter(v => v.tecnologias.includes(t)).length])))
      + chips('Situação', 'st', [['', 'Todas']].concat(C.situacoes.map(s => [s, C.ROT[s], st[s] || 0])))
      + chips('Correção', 'cor', [['', 'Todas'], ['com', 'Com correção publicada'], ['sem', 'Com produto sem correção']])
      + '<div class="bar"><label class="lb" for="cv-comp">Componente</label><select class="sel" id="cv-comp"><option value="">Todos</option>'
      + nomes.map(n => '<option value="' + C.esc(n) + '"' + (F.comp === n ? ' selected' : '') + '>' + C.esc(curto(n)) + ' (' + comps[n] + ')</option>').join('') + '</select>'
      + '<input class="q" id="cv-q" type="search" aria-label="Buscar CVEs" placeholder="Buscar por CVE ou texto" value="' + C.esc(F.q) + '"></div>';
  }
  function desenharLista() {
    const ids = C.naJanela(), antigas = C.antigas(), a = ids.filter(passa), b = antigas.filter(passa), f = filtrando();
    const quantas = (n, total) => (f ? n + ' de ' : '') + total + (total === 1 ? ' CVE' : ' CVEs');
    let h = f ? '<p class="muted" role="status">' + (a.length + b.length) + ' de ' + (ids.length + antigas.length) + ' CVEs com esses filtros. <button type="button" class="chip" data-cve-acao="limpar">Limpar filtros</button></p>' : '';
    h += '<h3 class="grp">Na janela de ' + C.MIT.janela_dias + ' dias<small>' + quantas(a.length, ids.length) + '</small></h3>'
      + (a.length ? a.map(C.linha).join('') : '<p class="muted">' + (ids.length ? 'Nenhuma CVE da janela com esses filtros.' : 'Nenhuma CVE atende aos critérios na data da lista.') + '</p>');
    if (b.length) {
      h += '<h3 class="grp">Fora da janela, com registro<small>' + quantas(b.length, antigas.length) + '</small></h3><div class="grpsub">CVEs que saíram da janela ou da lista. O registro continua aqui, e as que não foram corrigidas seguem no plano de ação.</div>' + b.map(C.linha).join('');
    }
    C.el.querySelector('#cv-lista').innerHTML = h;
  }

  // ---------------------------------------------------------------- atualização da lista
  function desenharFonte() {
    const M = C.MIT, dias = M.gerada ? C.diasDesde(M.gerada) : 0, ligada = !!M.consulta_ligada, parado = ocupado ? ' disabled' : '';
    const quem = M.instalada_em && M.instalada_por ? ' (' + C.esc(M.instalada_por) + ')' : '';
    C.el.querySelector('#cv-fonte').innerHTML = '<div class="card" style="margin-bottom:16px">'
      + (dias > 10 ? '<div class="aviso"><b>A lista tem ' + dias + ' dias.</b> A Red Hat publica e revisa CVEs todos os dias: atualize a lista.</div>' : '')
      + (M.falha ? '<div class="aviso"><b>A consulta automática de hoje falhou.</b> ' + C.esc(M.falha) + '</div>' : '')
      + '<p class="sub">Última consulta à base da Red Hat: <b>' + C.dataBR(M.gerada) + '</b>' + quem + '. '
      + (ligada ? 'O Mission Control consulta a API de segurança da Red Hat sozinho, uma vez por dia, quando alguém abre o painel. O botão consulta na hora.'
        : 'Esta instalação não consulta a Red Hat. Para atualizar, importe um arquivo salvo por um Mission Control com acesso à internet.')
      + ' O que já foi registrado não muda.</p><div class="btns">'
      + (ligada ? '<button type="button" class="btn pri" data-cve-acao="consultar"' + parado + '>' + (ocupado ? 'Consultando…' : 'Consultar a Red Hat agora') + '</button>' : '')
      + '<button type="button" class="btn" data-cve-acao="arquivo"' + parado + '>Importar arquivo</button><button type="button" class="btn" data-cve-acao="salvar"' + parado + '>Salvar em arquivo</button>'
      + '<input type="file" id="cv-arquivo" accept="application/json,.json" hidden></div>'
      + (ligada ? '<p class="muted" style="margin:10px 0 0">Os arquivos servem para ambientes sem internet: salve a lista aqui e importe lá.</p>' : '')
      + '<p role="status" style="margin:10px 0 0;font-weight:700">' + (aviso ? C.esc(aviso) : '') + '</p></div>';
  }
  const mudanca = (novas, sairam) => novas + (novas === 1 ? ' CVE nova' : ' CVEs novas') + ' e ' + sairam + (sairam === 1 ? ' que saiu' : ' que saíram') + ' da lista.';
  // Uma ação por vez. O texto devolvido, ou o erro, aparece no cartão.
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true; aviso = null; desenharFonte();
    try { aviso = await acao(); } catch (e) { aviso = e.message; }
    ocupado = false;
    // A seção pode ter sido trocada durante a espera: redesenhá-la escondida não atrapalha.
    desenhar(C);
  }
  async function consultar() {
    const r = await C.consultar(false);
    return 'Lista atualizada com a base da Red Hat: ' + mudanca(r.novas, r.sairam);
  }
  async function importar(arquivo) {
    const v = validar(lerJson(await arquivo.text()), C.produtos), M = C.MIT;
    if (v.gerada < M.gerada) return 'A lista em uso, de ' + C.dataBR(M.gerada) + ', é mais nova que essa, de ' + C.dataBR(v.gerada) + '. Nada foi alterado.';
    const antes = M.cves.map(x => x.id), depois = v.cves.map(x => x.id);
    await C.instalar(Object.assign({ formato: FORMATO, versao: 1 }, v));
    return 'Lista de ' + C.dataBR(v.gerada) + ' instalada: ' + mudanca(depois.filter(id => !antes.includes(id)).length, antes.filter(id => !depois.includes(id)).length);
  }
  function salvar() {
    const M = C.MIT;
    C.baixar('lateralshield-cves-' + M.gerada + '.json', 'application/json', JSON.stringify({ formato: FORMATO, versao: 1, gerada: M.gerada, janela_dias: M.janela_dias, nota_minima: M.nota_minima, cves: M.cves }, null, 1) + '\n');
  }
  function lerJson(texto) {
    try { return JSON.parse(texto); } catch (e) { throw new Error('O conteúdo não é um JSON válido. Nada foi alterado.'); }
  }

  // ---------------------------------------------------------------- seção
  function resumo() {
    const el = C && C.el.querySelector('#cv-resumo');
    if (!el) return;
    const ids = C.naJanela(), x = C.contar(ids);
    el.innerHTML = '<div class="tpr"><div><span class="big">' + (x.corrigido || 0) + ' de ' + (ids.length - (x['nao-se-aplica'] || 0)) + '</span><span class="s">CVEs corrigidas</span></div><div>'
      + (ids.length ? C.barra(ORDEM.map(s => [s, x[s] || 0, C.ROT[s]]), 'CVEs críticas') + C.legenda(ORDEM.map(s => [s, C.ROT[s], x[s] || 0])) : '') + '</div>'
      + '<div class="r"><span class="big">' + (x.exposto || 0) + '</span><span class="s">' + ((x.exposto || 0) === 1 ? 'exposta' : 'expostas') + '</span></div></div>';
    // Depois de salvar, só as contagens mudam: a linha aberta continua na tela, mesmo que saia do filtro.
    const st = C.contar(todas());
    C.el.querySelectorAll('[data-cve-filtro="st"]').forEach(b => { const n = b.querySelector('small'); if (n) n.textContent = st[b.dataset.valor] || 0; });
  }
  function desenhar(contexto) {
    if (!C) ouvir(contexto.el);
    C = contexto;
    const M = C.MIT;
    C.el.innerHTML = C.cabecalho('Quarto pilar · Mitigar', 'Mitigação <em>imediata</em>', 'CVEs da Red Hat com nota CVSS ' + C.notaBR(M.nota_minima) + ' ou mais, publicadas nos últimos ' + M.janela_dias + ' dias, que afetam as tecnologias do projeto. Para cada uma: o ambiente é afetado? Há correção? Registre a situação, quem responde por ela e até quando.')
      + '<div id="cv-fonte"></div><div class="card" style="margin-bottom:16px" id="cv-resumo"></div>'
      + '<details class="card dobra"><summary>Como tratar cada CVE</summary><div class="prosa">' + C.md(M.como_usar) + '</div></details>'
      + '<details class="card dobra" style="margin:10px 0 18px"><summary>Quando não há correção</summary><div class="prosa">' + C.md(M.sem_correcao) + '</div></details>'
      + '<div id="cv-filtros"></div><div id="cv-lista"></div>'
      + '<p class="muted" style="margin-top:16px">O resultado deste pilar não entra no nível de proteção, que mede só os controles do catálogo. A situação registrada é a informada pela equipe, e não o resultado de uma varredura do ambiente.</p>';
    desenharFonte(); desenharFiltros(); desenharLista(); resumo();
  }
  function ouvir(el) {
    el.addEventListener('click', ev => {
      const filtro = ev.target.closest('[data-cve-filtro]'), acao = ev.target.closest('[data-cve-acao]');
      if (filtro) {
        const chave = filtro.dataset.cveFiltro, valor = filtro.dataset.valor;
        F[chave] = valor;
        desenharFiltros(); desenharLista();
        el.querySelector('[data-cve-filtro="' + chave + '"][data-valor="' + valor + '"]').focus();
      }
      if (!acao) return;
      if (acao.dataset.cveAcao === 'limpar') { limpar(); desenharFiltros(); desenharLista(); }
      if (acao.dataset.cveAcao === 'consultar') executar(consultar);
      if (acao.dataset.cveAcao === 'salvar') salvar();
      if (acao.dataset.cveAcao === 'arquivo') el.querySelector('#cv-arquivo').click();
    });
    el.addEventListener('change', ev => {
      if (ev.target.id === 'cv-comp') { F.comp = ev.target.value; desenharLista(); }
      if (ev.target.id === 'cv-arquivo' && ev.target.files[0]) { const f = ev.target.files[0]; executar(() => importar(f)); }
    });
    el.addEventListener('input', ev => {
      if (ev.target.id === 'cv-q') { F.q = ev.target.value; desenharLista(); }
    });
  }

  window.LS_CVES = { desenhar: desenhar, resumo: resumo, limpar: limpar, validar: validar };
})();
