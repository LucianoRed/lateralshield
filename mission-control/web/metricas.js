// Métricas de sucesso do Mission Control: a seção que mostra, ao longo do tempo, os valores que a equipe envia.
//
// Componente opcional. A página (index.html) chama LS_METRICAS.desenhar(ctx) quando a seção é aberta;
// sem este arquivo, a seção não aparece no menu. Os dados vêm de /api/metricas, em metricas.php.
//
// Nome, descrição e unidade de uma métrica são texto livre: tudo passa por esc() antes de ir para a página.
(function () {
  'use strict';
  let C = null;                      // contexto recebido da página: api, esc, cabecalho, link, controles
  let raiz = null, relogio = null, pedido = 0;
  const S = { janela: '30d', de: '', ate: '', agrupar: 'auto', sel: '', lista: null, detalhe: null, erro: '', token: null, sujo: false, editar: '', focar: false };
  const AZUL = '#3B6FE0';
  const JANELAS = [['24h', '24 horas'], ['7d', '7 dias'], ['30d', '30 dias'], ['90d', '90 dias'], ['1a', '1 ano'], ['tudo', 'Tudo']];
  const AGRUPAR = [['auto', 'Automático'], ['bruto', 'Como chegou'], ['minuto', 'Por minuto'], ['hora', 'Por hora'], ['dia', 'Por dia'], ['mes', 'Por mês']];
  const RESOLUCAO = { bruto: 'cada valor como chegou', minuto: 'média por minuto', hora: 'média por hora', dia: 'média por dia (UTC)', mes: 'média por mês (UTC)' };
  const MELHOR = [['', 'Indiferente'], ['menor', 'Quanto menor, melhor'], ['maior', 'Quanto maior, melhor']];
  const BASE_API = location.origin + location.pathname.replace(/[^/]*$/, '') + 'api/';

  const esc = s => C.esc(s);
  const num = (n, casas) => n == null ? '–' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas == null ? (Math.abs(n) >= 1000 ? 0 : Math.abs(n) >= 100 ? 1 : 2) : casas });
  const data = t => new Date(t.replace(' ', 'T') + 'Z');
  const dataHora = t => data(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  const utc = d => d.toISOString().slice(0, 19).replace('T', ' ');
  const pill = (classe, texto) => '<span class="pill ' + classe + '">' + esc(texto) + '</span>';
  const comUnidade = (v, m) => num(v) + (m.unidade ? ' ' + esc(m.unidade) : '');
  const kpi = (rotulo, valor, sub, cor) => '<div class="kpi"><div class="l">' + rotulo + '</div><div class="v' + (cor ? ' ' + cor : '') + '">' + valor + '</div><div class="s">' + sub + '</div></div>';

  function estilo() {
    if (document.getElementById('met-css')) return;
    const el = document.createElement('style');
    el.id = 'met-css';
    el.textContent = '.mg svg{display:block;width:100%;height:auto}.mg .gr{stroke:#ECECEC}.mg .ax{font-size:10.5px;fill:#8A8A8A}'
      + '.mg .ln{fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.mg .mk{stroke:#151515;stroke-width:1;stroke-dasharray:3 3}'
      + '.mg .mkt{font-size:10px;font-weight:700;fill:#fff}.mg .mz .cx{stroke:#8A8A8A;stroke-width:1;opacity:0}.mg .mz .pt{opacity:0}.mg .mz:hover .cx,.mg .mz:hover .pt{opacity:1}'
      + '.mg .mz rect{fill:transparent}.mvazio{padding:26px 0;text-align:center;color:#8A8A8A;font-size:13px}'
      + '.mcard{cursor:pointer;display:flex;flex-direction:column;gap:6px}.mcard:hover{border-color:#8A8A8A}.mcard h3{margin:0;display:flex;gap:8px;align-items:center;justify-content:space-between}'
      + '.mcard .mv{font-family:"Red Hat Display",sans-serif;font-size:30px;font-weight:900;line-height:1.1}.mcard .mv small{font-size:15px;color:#8A8A8A;font-weight:700}'
      + '.mcard .mid{font-family:ui-monospace,Menlo,monospace;font-size:11.5px;color:#8A8A8A}'
      + '.mform{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.mform label,.mcampo label{display:block;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#8A8A8A}'
      + '.mform input,.mform select,.mcampo input,.mcampo select{display:block;width:100%;margin-top:5px;font:inherit;font-size:13.5px;border:1.5px solid #D2D2D2;border-radius:8px;padding:7px 10px;background:#fff;color:#151515;letter-spacing:0;text-transform:none;font-weight:400}'
      + '.mform small{display:block;font-size:11.5px;font-weight:400;letter-spacing:0;text-transform:none;color:#8A8A8A;margin-top:3px}.mform .larga{grid-column:1/-1}'
      + '.mcampo{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}.mcampo>label{flex:1;min-width:170px}'
      + '.mtoken{background:#E6F4F3;border:1px solid #BFE3E1;border-radius:10px;padding:12px 14px;margin:0 0 16px;font-size:13px}'
      + '.mcanto{display:flex;gap:8px;align-items:center;flex:none;align-self:flex-start}.mcanto .btn{padding:4px 10px;font-size:11.5px;white-space:nowrap}'
      + '.mcard .btn.feito,.mtoken .btn.feito{background:#118A6E;border-color:#118A6E;color:#fff}.mcard .btn.falhou,.mtoken .btn.falhou{background:#A30000;border-color:#A30000;color:#fff}.mtoken .btn:active{transform:translateY(1px)}'
      + '.mcard .macoes{margin-top:auto;padding-top:8px;gap:8px}.mcard .macoes .btn{padding:5px 12px;font-size:12px}.mcab{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-start;justify-content:space-between}.mcab .btns{flex:none}'
      + '.mbar input{font:inherit;font-size:12.5px;border:1.5px solid #D2D2D2;border-radius:999px;padding:4px 10px;background:#fff;color:#4A4A4A}'
      + 'table.t td.r,table.t th.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}table.t td.mono{font-family:ui-monospace,Menlo,monospace;font-size:12.5px}'
      + '@media (max-width:1000px){.mform{grid-template-columns:1fr 1fr}}';
    document.head.appendChild(el);
  }

  // ---------------------------------------------------------------- gráficos
  // Eixo vertical em números redondos. Começa no zero quando os valores ficam perto dele; se não, acompanha os valores.
  function eixo(lo, hi) {
    if (lo === hi) {
      if (lo >= 0) { hi = lo * 2 || 1; lo = 0; } else { hi = 0; lo = lo * 2; }
    }
    if (lo >= 0 && lo < 0.6 * hi) lo = 0;
    if (hi <= 0 && hi > 0.6 * lo) hi = 0;
    const bruto = (hi - lo) / 4, potencia = Math.pow(10, Math.floor(Math.log10(bruto))), f = bruto / potencia;
    const passo = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * potencia;
    const a = Math.floor(lo / passo + 1e-9) * passo, b = Math.ceil(hi / passo - 1e-9) * passo;
    const marcas = [];
    for (let v = a; v <= b + passo / 2; v += passo) marcas.push(Math.abs(v) < passo * 1e-6 ? 0 : v);
    return { lo: a, hi: b, marcas: marcas, casas: Math.max(0, -Math.floor(Math.log10(passo))) };
  }
  // pontos: [[instante UTC, média, mínimo, máximo, valores]]. O eixo horizontal é o tempo, e não a ordem de chegada.
  function grafico(pontos, periodo, o) {
    o = o || {};
    const L = 920, A = 260, me = 58, md = 16, mt = 16, mb = 26;
    const t0 = data(periodo.de).getTime(), t1 = data(periodo.ate).getTime();
    if (!pontos.length) return '<div class="mvazio">Nenhum valor recebido neste período.</div>';
    let lo = Infinity, hi = -Infinity;
    pontos.forEach(p => { lo = Math.min(lo, p[2]); hi = Math.max(hi, p[3]); });
    const e = eixo(lo, hi);
    const x = t => me + (L - me - md) * Math.max(0, Math.min(1, (t - t0) / (t1 - t0 || 1)));
    const y = v => mt + (A - mt - mb) * (1 - (v - e.lo) / (e.hi - e.lo));
    const xs = pontos.map(p => x(data(p[0]).getTime()));
    let h = '<svg viewBox="0 0 ' + L + ' ' + A + '" role="img" aria-label="' + esc(o.titulo || 'Gráfico') + '">';
    e.marcas.forEach(v => {
      h += '<line class="gr" x1="' + me + '" x2="' + (L - md) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/><text class="ax" x="' + (me - 6) + '" y="' + (y(v) + 3.5).toFixed(1) + '" text-anchor="end">' + num(v, e.casas) + '</text>';
    });
    const dias = (t1 - t0) / 86400000;
    for (let i = 0; i <= 6; i++) {
      const d = new Date(t0 + (t1 - t0) * i / 6);
      const texto = dias <= 2 ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        : dias <= 10 ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit' }) + 'h'
          : dias <= 400 ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : d.toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' });
      h += '<text class="ax" x="' + (me + (L - me - md) * i / 6).toFixed(1) + '" y="' + (A - 6) + '" text-anchor="' + (i === 0 ? 'start' : i === 6 ? 'end' : 'middle') + '">' + texto + '</text>';
    }
    // Faixa entre o mínimo e o máximo de cada balde, quando os valores foram agrupados.
    if (pontos.some(p => p[2] !== p[3])) {
      h += '<path d="M' + pontos.map((p, i) => xs[i].toFixed(1) + ' ' + y(p[3]).toFixed(1)).join('L') + 'L' + pontos.map((p, i) => xs[i].toFixed(1) + ' ' + y(p[2]).toFixed(1)).reverse().join('L') + 'Z" fill="' + AZUL + '" opacity=".13"/>';
    }
    h += '<path class="ln" d="M' + pontos.map((p, i) => xs[i].toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('L') + '" stroke="' + AZUL + '"/>';
    if (pontos.length <= 60) pontos.forEach((p, i) => { h += '<circle cx="' + xs[i].toFixed(1) + '" cy="' + y(p[1]).toFixed(1) + '" r="2.5" fill="' + AZUL + '"/>'; });
    (o.marcos || []).forEach((m, k) => {
      const t = data(m.ts).getTime();
      if (t < t0 || t > t1) return;
      h += '<g data-tip="' + esc(dataHora(m.ts) + '\n' + m.titulo) + '"><line class="mk" x1="' + x(t).toFixed(1) + '" x2="' + x(t).toFixed(1) + '" y1="' + mt + '" y2="' + (A - mb) + '"/>'
        + '<circle cx="' + x(t).toFixed(1) + '" cy="' + mt + '" r="8" fill="#151515"/><text class="mkt" x="' + x(t).toFixed(1) + '" y="' + (mt + 3.5) + '" text-anchor="middle">' + (k + 1) + '</text></g>';
    });
    // Camada de passagem do mouse: uma faixa por ponto, com a linha vertical e o valor.
    pontos.forEach((p, i) => {
      const esq = i ? (xs[i - 1] + xs[i]) / 2 : me, dir = i < pontos.length - 1 ? (xs[i] + xs[i + 1]) / 2 : L - md;
      const dica = dataHora(p[0]) + '\n' + num(p[1]) + (o.unidade ? ' ' + o.unidade : '') + (p[4] > 1 ? '\nmédia de ' + p[4] + ' valores · mín. ' + num(p[2]) + ' · máx. ' + num(p[3]) : '');
      h += '<g class="mz" data-tip="' + esc(dica) + '"><line class="cx" x1="' + xs[i].toFixed(1) + '" x2="' + xs[i].toFixed(1) + '" y1="' + mt + '" y2="' + (A - mb) + '"/>'
        + '<circle class="pt" cx="' + xs[i].toFixed(1) + '" cy="' + y(p[1]).toFixed(1) + '" r="4" fill="' + AZUL + '" stroke="#fff" stroke-width="2"/>'
        + '<rect x="' + esq.toFixed(1) + '" y="' + mt + '" width="' + Math.max(1, dir - esq).toFixed(1) + '" height="' + (A - mt - mb) + '"/></g>';
    });
    return '<div class="mg">' + h + '</svg></div>';
  }
  // Miniatura do cartão: só a linha, sem eixos.
  function miniatura(pontos, periodo) {
    if (!pontos.length) return '<div class="mvazio" style="padding:14px 0">Sem valores no período</div>';
    const L = 300, A = 56, m = 4;
    const t0 = data(periodo.de).getTime(), t1 = data(periodo.ate).getTime();
    let lo = Infinity, hi = -Infinity;
    pontos.forEach(p => { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    const x = p => m + (L - 2 * m) * Math.max(0, Math.min(1, (data(p[0]).getTime() - t0) / (t1 - t0 || 1)));
    const y = p => hi === lo ? A / 2 : m + (A - 2 * m) * (1 - (p[1] - lo) / (hi - lo));
    const fim = pontos[pontos.length - 1];
    return '<div class="mg"><svg viewBox="0 0 ' + L + ' ' + A + '" aria-hidden="true"><path class="ln" d="M' + pontos.map(p => x(p).toFixed(1) + ' ' + y(p).toFixed(1)).join('L') + '" stroke="' + AZUL + '"/>'
      + '<circle cx="' + x(fim).toFixed(1) + '" cy="' + y(fim).toFixed(1) + '" r="3" fill="' + AZUL + '"/></svg></div>';
  }

  // ---------------------------------------------------------------- comparação
  // Variação da média entre dois períodos. Diz se o número subiu ou desceu; só chama de melhora quando a métrica diz o que é melhor.
  function variacao(antes, depois, melhor) {
    if (antes == null || depois == null) return null;
    const delta = depois - antes;
    const rel = antes !== 0 ? delta / Math.abs(antes) : (delta === 0 ? 0 : null);
    const texto = (delta > 0 ? '+' : '') + (rel == null ? num(delta) : num(100 * rel, Math.abs(rel) < 0.1 ? 1 : 0) + '%');
    if (rel != null && Math.abs(rel) < 0.01) return { classe: '', rotulo: 'Estável', texto: texto };
    if (!melhor) return { classe: 'em-andamento', rotulo: delta > 0 ? 'Subiu' : 'Desceu', texto: texto };
    const bom = (melhor === 'menor') === (delta < 0);
    return { classe: bom ? 'aplicado' : 'exposto', rotulo: bom ? 'Melhorou' : 'Piorou', texto: texto };
  }
  const selo = v => v ? pill(v.classe, v.rotulo + ' ' + v.texto) : '';
  // Média dos valores de uma série entre dois instantes, com o peso de quantos valores cada ponto reúne.
  function mediaEntre(pontos, de, ate) {
    let soma = 0, n = 0;
    pontos.forEach(p => { const t = data(p[0]).getTime(); if (t >= de && t < ate) { soma += p[1] * p[4]; n += p[4]; } });
    return n ? soma / n : null;
  }

  // ---------------------------------------------------------------- dados
  function consulta(extra) {
    const p = S.janela === 'periodo' ? { de: S.de, ate: S.ate } : { janela: S.janela };
    Object.assign(p, extra || {});
    return Object.keys(p).filter(k => p[k] !== '' && p[k] != null).map(k => k + '=' + encodeURIComponent(p[k])).join('&');
  }
  async function carregar() {
    const meu = ++pedido;
    S.erro = '';
    try {
      if (S.sel) S.detalhe = await C.api('GET', 'metricas/' + encodeURIComponent(S.sel) + '/serie?' + consulta({ agrupar: S.agrupar }));
      else S.lista = await C.api('GET', 'metricas?' + consulta());
    } catch (e) {
      // A métrica aberta foi excluída em outra aba: volta para a lista.
      if (e.status === 404 && S.sel) { ir(''); return; }
      S.erro = e.message || 'Não foi possível carregar os dados.';
    }
    if (meu === pedido) { S.sujo = false; pintar(); }
  }
  function agendar() {
    clearInterval(relogio);
    // A seção se atualiza sozinha enquanto está aberta, a não ser que alguém esteja preenchendo um campo ou lendo um token.
    relogio = setInterval(() => {
      if (raiz && raiz.classList.contains('on') && !document.hidden && !S.sujo && !S.token && !S.editar && !raiz.querySelector('input:focus,textarea:focus,select:focus')) carregar();
    }, 60000);
  }

  // ---------------------------------------------------------------- partes comuns
  function barra() {
    const local = t => { const d = data(t); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
    return '<div class="bar mbar"><span class="lb">Período</span>' + JANELAS.map(j => '<button type="button" class="chip' + (S.janela === j[0] ? ' on' : '') + '" data-mjanela="' + j[0] + '">' + j[1] + '</button>').join('')
      + '<input type="datetime-local" id="m-de" aria-label="Início do período" value="' + (S.janela === 'periodo' ? local(S.de) : '') + '"><input type="datetime-local" id="m-ate" aria-label="Fim do período" value="' + (S.janela === 'periodo' ? local(S.ate) : '') + '">'
      + '<button type="button" class="chip' + (S.janela === 'periodo' ? ' on' : '') + '" data-macao="periodo">Aplicar período</button>'
      + '<button type="button" class="btn" data-macao="atualizar" style="margin-left:auto">Atualizar</button></div>';
  }
  function comoEnviar(id, token) {
    return 'curl -sS -X POST \'' + BASE_API + 'metricas/coleta\' \\\n  -H \'Authorization: Bearer ' + token + '\' \\\n  -H \'Content-Type: application/json\' \\\n  -d \'{"id_metrica": "' + id + '", "valor": 12}\'';
  }
  function caixaDoToken() {
    if (!S.token) return '';
    return '<div class="mtoken"><b>Token da métrica ' + esc(S.token.id) + '.</b> Copie agora: ele não será mostrado de novo. No banco fica só o hash.'
      + '<pre class="code" style="margin:8px 0">' + esc(S.token.token) + '</pre>Para enviar um valor:<pre class="code" style="margin:8px 0">' + esc(comoEnviar(S.token.id, S.token.token)) + '</pre>'
      + '<div class="btns"><button type="button" class="btn" data-macao="copiar-token">Copiar o token</button><button type="button" class="btn" data-macao="copiar-comando">Copiar o comando</button><button type="button" class="btn" data-macao="fechar-token">Já guardei o token</button></div>'
      + '<p class="muted" id="m-copiado" role="status" aria-live="polite" style="margin-top:8px;min-height:1.4em"></p></div>';
  }
  const opcoesMelhor = atual => MELHOR.map(x => '<option value="' + x[0] + '"' + (x[0] === atual ? ' selected' : '') + '>' + x[1] + '</option>').join('');
  function formularioDeMarco(metrica) {
    return '<div class="mcampo" style="margin-top:12px"><label>Data e hora<input type="datetime-local" id="m-mts"></label>'
      + '<label>Controle (opcional)<select id="m-mcontrole"><option value="">Nenhum</option>' + C.controles.map(x => '<option value="' + esc(x.id) + '">' + esc(x.id + ' · ' + x.titulo) + '</option>').join('') + '</select></label>'
      + '<label>Descrição<input id="m-mtitulo" maxlength="200" placeholder="O que mudou e onde"></label>'
      + '<button type="button" class="btn" data-macao="criar-marco" data-metrica="' + esc(metrica) + '">Criar marcador</button></div>';
  }
  function tabelaDeMarcos(marcos, nomes) {
    if (!marcos.length) return '<p class="muted">Nenhum marcador criado.</p>';
    return '<div class="tw"><table class="t"><tr><th>Quando</th><th>Marcador</th><th>Vale para</th><th></th></tr>' + marcos.map(m => '<tr><td class="nw">' + dataHora(m.ts) + '</td><td>' + esc(m.titulo) + '</td><td>' + (m.metrica ? esc(nomes[m.metrica] || m.metrica) : 'Todas as métricas')
      + '</td><td class="nw"><button type="button" class="btn" data-macao="apagar-marco" data-id="' + m.id + '">Remover</button></td></tr>').join('') + '</table></div>';
  }

  // ---------------------------------------------------------------- lista de métricas
  function lista() {
    const l = S.lista;
    if (!l) return '<p class="muted">Carregando…</p>';
    let h = caixaDoToken();
    if (l.metricas.length) {
      h += '<div class="grid g3">' + l.metricas.map(m => {
        const v = m.anterior && m.anterior.n && m.resumo.n ? variacao(m.anterior.media, m.resumo.media, m.melhor) : null;
        return '<div class="card mcard" data-mabrir="' + esc(m.id) + '" tabindex="0" role="button" aria-label="Abrir a métrica ' + esc(m.nome) + '"><h3><span>' + esc(m.nome) + '</span><span class="mcanto">' + selo(v) + '<button type="button" class="btn" data-macao="copiar-envio" data-id="' + esc(m.id) + '" title="Copia o curl que envia um valor de exemplo para esta métrica. Se o token não estiver na tela, oferece gerar um novo." aria-label="Copiar o comando de envio da métrica ' + esc(m.nome) + '">Copiar comando</button></span></h3>'
          + '<div class="mid">' + esc(m.id) + '</div>'
          + '<div class="mv">' + (m.ultimo ? num(m.ultimo.valor) + (m.unidade ? ' <small>' + esc(m.unidade) + '</small>' : '') : '–') + '</div>'
          + miniatura(m.serie.pontos, l.periodo)
          + '<div class="muted">' + (m.ultimo ? 'Último valor em ' + dataHora(m.ultimo.ts) + ' · ' + num(m.resumo.n) + (m.resumo.n === 1 ? ' valor' : ' valores') + ' no período' + (m.resumo.n ? ', média ' + num(m.resumo.media) : '') : 'Nenhum valor recebido ainda') + '</div>'
          + '<div class="btns macoes"><button type="button" class="btn" data-macao="editar" data-id="' + esc(m.id) + '">Editar</button><button type="button" class="btn" data-macao="excluir" data-id="' + esc(m.id) + '" data-nome="' + esc(m.nome) + '">Excluir</button></div></div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="card mark" style="margin-bottom:16px"><h3>Nenhuma métrica criada ainda</h3><p class="sub">Uma métrica é qualquer número que mostre se um controle está dando resultado no seu ambiente: pods com um certo nome, contas com privilégio, alertas por dia, horas para aplicar uma correção. '
        + 'Crie a métrica abaixo, guarde o token e envie o valor de onde for mais fácil: um <code>curl</code> em um CronJob, um playbook ou um pipeline.</p></div>';
    }
    h += '<div class="card" style="margin-bottom:16px"><h3>Nova métrica</h3><p class="sub">Só o nome é obrigatório. Ao criar, a página mostra o token <b>uma única vez</b>, com o comando pronto para enviar valores.</p><div class="mform">'
      + '<label>Nome<input id="m-nome" maxlength="200" placeholder="Pods com nome xyz no cluster"><small>o que está sendo medido</small></label>'
      + '<label>Identificador (opcional)<input id="m-id" maxlength="64" placeholder="pods-xyz" spellcheck="false"><small>vai no campo id_metrica; sem ele, sai do nome</small></label>'
      + '<label>Unidade (opcional)<input id="m-unidade" maxlength="20" placeholder="pods"><small>aparece ao lado do valor</small></label>'
      + '<label>O que é melhor<select id="m-melhor">' + opcoesMelhor('') + '</select><small>define quando a variação é chamada de melhora</small></label>'
      + '<label class="larga">Descrição (opcional)<input id="m-descricao" maxlength="500" placeholder="De onde vem o número e por que ele indica que o controle funciona"></label></div>'
      + '<div class="btns" style="margin-top:14px"><button type="button" class="btn pri" data-macao="criar">Criar a métrica e gerar o token</button></div></div>';
    h += '<div class="g2 grid"><div class="card"><h3>Como enviar</h3><p class="sub">Um <code>POST</code> por valor, com o token da métrica. A senha do painel não serve para enviar, e o token não lê nem altera nada.</p>'
      + '<pre class="code">' + esc(comoEnviar('<id da métrica>', '<token>')) + '</pre>'
      + '<p class="muted">O campo opcional <code>"data_hora": "2026-01-31T12:00:00Z"</code> informa o instante da medição; sem ele, vale o do recebimento. Reenviar o mesmo instante corrige o valor. Limites: ' + l.por_minuto + ' valores por minuto por métrica e ' + l.retencao_dias + ' dias de retenção.</p></div>'
      + '<div class="card"><h3>Marcadores</h3><p class="sub">Um marcador registra quando algo mudou — um controle aplicado, por exemplo — e aparece nos gráficos, para comparar o antes e o depois.</p>'
      + tabelaDeMarcos(l.marcos, l.metricas.reduce((o, m) => { o[m.id] = m.nome; return o; }, {})) + formularioDeMarco('') + '</div></div>';
    return h;
  }

  // ---------------------------------------------------------------- uma métrica
  function detalhe() {
    const d = S.detalhe;
    if (!d) return '<p class="muted">Carregando…</p>';
    const m = d.metrica, r = d.resumo, pontos = d.serie.pontos;
    const v = d.anterior && d.anterior.n && r.n ? variacao(d.anterior.media, r.media, m.melhor) : null;
    let h = '<p style="margin-bottom:12px"><a href="#metricas" data-macao="voltar">← Todas as métricas</a></p>' + caixaDoToken();
    if (S.editar === m.id) {
      h += '<div class="card mark" style="margin-bottom:16px"><h3>Editar a métrica <span style="font-weight:400;font-family:ui-monospace,Menlo,monospace;font-size:12px;color:#8A8A8A">' + esc(m.id) + '</span></h3>'
        + '<p class="sub">O identificador não muda: é ele que vai em <code>id_metrica</code>, e quem já envia valores continua enviando. Os valores recebidos e o token também ficam como estão.</p><div class="mform">'
        + '<label>Nome<input id="m-nome" maxlength="200" value="' + esc(m.nome) + '"></label>'
        + '<label>Unidade<input id="m-unidade" maxlength="20" value="' + esc(m.unidade) + '"></label>'
        + '<label>O que é melhor<select id="m-melhor">' + opcoesMelhor(m.melhor) + '</select></label>'
        + '<label class="larga">Descrição<input id="m-descricao" maxlength="500" value="' + esc(m.descricao) + '"></label></div>'
        + '<div class="btns" style="margin-top:14px"><button type="button" class="btn pri" data-macao="salvar">Salvar</button><button type="button" class="btn" data-macao="cancelar-edicao">Cancelar</button></div></div>';
    } else {
      h += '<div class="card mark" style="margin-bottom:16px"><div class="mcab"><div><h3>' + esc(m.nome) + ' <span style="font-weight:400;font-family:ui-monospace,Menlo,monospace;font-size:12px;color:#8A8A8A">' + esc(m.id) + '</span></h3>'
        + (m.descricao ? '<p class="sub">' + esc(m.descricao) + '</p>' : '') + '<p class="muted">' + MELHOR.filter(x => x[0] === m.melhor)[0][1] + (m.unidade ? ' · unidade: ' + esc(m.unidade) : '') + ' · criada em ' + dataHora(m.criado_em) + ' por ' + esc(m.criado_por) + '</p></div>'
        + '<div class="btns"><button type="button" class="btn" data-macao="editar" data-id="' + esc(m.id) + '">Editar</button><button type="button" class="btn" data-macao="novo-token">Trocar o token</button><button type="button" class="btn" data-macao="excluir" data-id="' + esc(m.id) + '" data-nome="' + esc(m.nome) + '">Excluir a métrica</button></div></div></div>';
    }
    h += '<div class="grid g4">'
      + kpi('Último valor', r.ultimo ? num(r.ultimo.valor) : '–', r.ultimo ? (m.unidade ? esc(m.unidade) + ' · ' : '') + dataHora(r.ultimo.ts) : 'nenhum valor no período')
      + kpi('Média no período', num(r.media), num(r.n) + (r.n === 1 ? ' valor recebido' : ' valores recebidos'))
      + kpi('Mínimo e máximo', r.n ? num(r.minimo) + ' <small>a</small> ' + num(r.maximo) : '–', r.primeiro ? 'primeiro valor do período: ' + num(r.primeiro.valor) : '')
      + kpi('Período anterior', d.anterior && d.anterior.n ? num(d.anterior.media) : '–', d.anterior == null ? 'não há período anterior em "Tudo"' : d.anterior.n ? 'média de ' + num(d.anterior.n) + (d.anterior.n === 1 ? ' valor' : ' valores') + ' ' + selo(v) : 'sem valores no período de mesma duração')
      + '</div>';
    h += '<div class="card" style="margin-bottom:16px"><h3>Evolução</h3><div class="bar" style="margin-bottom:8px"><span class="lb">Agrupar</span>' + AGRUPAR.map(a => '<button type="button" class="chip' + (S.agrupar === a[0] ? ' on' : '') + '" data-magrupar="' + a[0] + '">' + a[1] + '</button>').join('') + '</div>'
      + grafico(pontos, d.periodo, { titulo: m.nome, unidade: m.unidade, marcos: d.marcos })
      + '<p class="muted" style="margin-top:8px">' + dataHora(d.periodo.de) + ' a ' + dataHora(d.periodo.ate) + ' · ' + RESOLUCAO[d.serie.resolucao]
      + (d.serie.resolucao !== 'bruto' ? ', com a faixa entre o mínimo e o máximo' : '') + (d.agrupar !== 'auto' && d.agrupar !== d.serie.resolucao ? ' (o agrupamento pedido tinha pontos demais para o período)' : '') + '</p></div>';

    const t0 = data(d.periodo.de).getTime(), t1 = data(d.periodo.ate).getTime();
    const visiveis = d.marcos.filter(x => data(x.ts).getTime() >= t0 && data(x.ts).getTime() <= t1);
    h += '<div class="card" style="margin-bottom:16px"><h3>Antes e depois</h3><p class="sub">Média dos valores do período antes e depois de cada marcador. A diferença mostra que o número mudou junto com a mudança, e não que ela foi a causa: confira o que mais mudou no mesmo intervalo.</p>';
    h += visiveis.length ? '<div class="tw"><table class="t"><tr><th>#</th><th>Quando</th><th>Marcador</th><th class="r">Média antes</th><th class="r">Média depois</th><th>Variação</th><th></th></tr>' + visiveis.map((x, k) => {
      const t = data(x.ts).getTime(), antes = mediaEntre(pontos, t0, t), depois = mediaEntre(pontos, t, t1 + 1);
      return '<tr><td class="n">' + (k + 1) + '</td><td class="nw">' + dataHora(x.ts) + '</td><td>' + esc(x.titulo) + (x.metrica ? '' : ' <span class="muted">(todas as métricas)</span>') + '</td><td class="r">' + num(antes) + '</td><td class="r">' + num(depois) + '</td><td>' + (selo(variacao(antes, depois, m.melhor)) || '<span class="muted">faltam valores de um dos lados</span>')
        + '</td><td class="nw"><button type="button" class="btn" data-macao="apagar-marco" data-id="' + x.id + '">Remover</button></td></tr>';
    }).join('') + '</table></div>' : '<p class="muted">Nenhum marcador neste período.</p>';
    h += formularioDeMarco(m.id) + '</div>';

    h += '<div class="grid g2"><div class="card"><h3>Últimos valores recebidos</h3>' + (d.recentes.length ? '<div class="tw"><table class="t"><tr><th>Data e hora</th><th class="r">Valor</th><th>Recebido em</th><th></th></tr>' + d.recentes.map(p => '<tr><td class="nw">' + dataHora(p.ts) + '</td><td class="r">' + comUnidade(p.valor, m) + '</td><td class="nw muted">' + dataHora(p.recebido_em)
      + '</td><td class="nw"><button type="button" class="btn" data-macao="apagar-ponto" data-ts="' + esc(p.ts) + '">Remover</button></td></tr>').join('') + '</table></div>' : '<p class="muted">Nenhum valor recebido ainda.</p>')
      + '<div class="btns" style="margin-top:14px"><a class="btn" href="' + BASE_API + 'metricas/' + encodeURIComponent(m.id) + '/exportar.csv">Baixar todos os valores (CSV)</a></div></div>';
    h += '<div class="card"><h3>Como enviar</h3><p class="sub">O token desta métrica só envia valores dela. Ele foi mostrado quando a métrica foi criada; se foi perdido, troque-o.</p><pre class="code">' + esc(comoEnviar(m.id, '<token>')) + '</pre>'
      + '<p class="muted">Opcional: <code>"data_hora": "2026-01-31T12:00:00Z"</code>, para informar o instante da medição.</p>'
      + '</div></div>';
    return h;
  }

  // ---------------------------------------------------------------- desenho e eventos
  function pintar() {
    if (!raiz) return;
    let h = C.cabecalho('Resultado', 'Métricas de <em>sucesso</em>', 'Números que a própria equipe escolhe e envia, para ver ao longo do tempo se os controles estão dando resultado. Cada métrica tem um nome e um token; o resto é um valor e a hora em que ele foi medido.');
    if (C.modo() !== 'servidor') {
      raiz.innerHTML = h + '<div class="card mark"><h3>Disponível na instalação com servidor</h3><p class="sub">As métricas chegam por uma API e ficam no banco de dados do Mission Control. Aberta como arquivo, a página não tem para onde recebê-las. Veja ' + C.link('mission-control/README.md', 'como instalar') + '.</p></div>';
      return;
    }
    h += barra();
    if (S.erro) h += '<div class="aviso"><b>Não foi possível carregar.</b> ' + esc(S.erro) + '</div>';
    raiz.innerHTML = h + (S.sel ? detalhe() : lista());
    // Ao abrir a edição, o cursor vai para o nome.
    const nome = S.focar && S.editar && raiz.querySelector('#m-nome');
    if (nome) { S.focar = false; nome.focus(); nome.select(); }
  }
  const campo = id => { const el = raiz.querySelector('#' + id); return el ? el.value.trim() : ''; };
  // Copia e responde no próprio botão: sem isso, quem clica não sabe se o texto foi para a área de transferência.
  async function copiar(texto, botao) {
    let copiado = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(texto); copiado = true; }
    } catch (e) { /* sem permissão: tenta o caminho antigo, abaixo */ }
    if (!copiado) {
      // Navegador sem a API de área de transferência, ou página fora de HTTPS.
      const area = document.createElement('textarea');
      area.value = texto;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(area);
      area.select();
      try { copiado = document.execCommand('copy'); } catch (e) { copiado = false; }
      area.remove();
    }
    const original = botao.dataset.rotulo || botao.textContent;
    botao.dataset.rotulo = original;
    botao.textContent = copiado ? 'Copiado ✓' : 'Não foi possível copiar';
    botao.classList.toggle('feito', copiado);
    botao.classList.toggle('falhou', !copiado);
    const aviso = botao.closest('.mtoken') && raiz.querySelector('#m-copiado');
    if (aviso) aviso.textContent = copiado ? original.replace('Copiar', 'Copiado:') + '.' : 'O navegador não deixou copiar: selecione o texto acima e copie à mão.';
    clearTimeout(botao.volta);
    botao.volta = setTimeout(() => { botao.textContent = original; botao.classList.remove('feito', 'falhou'); }, 2500);
  }
  async function acao(a, el) {
    try {
      if (a === 'copiar-token') { await copiar(S.token.token, el); return; }
      if (a === 'copiar-comando') { await copiar(comoEnviar(S.token.id, S.token.token), el); return; }
      if (a === 'copiar-envio') {
        // O banco só tem o hash: fora da tela, o token não pode ser recuperado, só trocado.
        const id = el.dataset.id;
        if (S.token && S.token.id === id) { await copiar(comoEnviar(id, S.token.token), el); return; }
        if (!confirm('O token da métrica ' + id + ' não fica guardado e não pode ser mostrado de novo.\n\n'
          + 'OK: gera um token novo e copia o comando pronto. O token atual deixa de funcionar, e quem já envia valores precisa receber o novo.'
          + (S.token ? ' O token da métrica ' + S.token.id + ', que está na tela, some: guarde-o antes.' : '')
          + '\n\nCancelar: mantém o token atual e copia o comando com <token> no lugar dele.')) { await copiar(comoEnviar(id, '<token>'), el); return; }
        S.token = await C.api('POST', 'metricas/' + encodeURIComponent(id) + '/token', {});
        pintar();
        window.scrollTo(0, 0);
        // A página foi redesenhada: a resposta aparece no botão da caixa do token.
        await copiar(comoEnviar(id, S.token.token), raiz.querySelector('[data-macao="copiar-comando"]'));
        return;
      }
      if (a === 'fechar-token') { S.token = null; pintar(); return; }
      if (a === 'voltar') { ir(''); return; }
      if (a === 'periodo') {
        const de = campo('m-de'), ate = campo('m-ate');
        if (!de || !ate || new Date(de) >= new Date(ate)) { alert('Informe o início e o fim do período, com o início antes do fim.'); return; }
        S.janela = 'periodo'; S.de = utc(new Date(de)); S.ate = utc(new Date(ate));
      }
      if (a === 'criar') {
        if (!campo('m-nome')) { alert('Informe o nome da métrica.'); return; }
        S.token = await C.api('POST', 'metricas', { nome: campo('m-nome'), id: campo('m-id'), unidade: campo('m-unidade'), melhor: campo('m-melhor'), descricao: campo('m-descricao') });
      }
      if (a === 'editar') {
        S.editar = el.dataset.id; S.focar = true; S.token = null;
        if (S.sel === S.editar) { pintar(); window.scrollTo(0, 0); } else ir(S.editar);
        return;
      }
      if (a === 'cancelar-edicao') { S.editar = ''; S.sujo = false; pintar(); return; }
      if (a === 'salvar') {
        if (!campo('m-nome')) { alert('Informe o nome da métrica.'); return; }
        await C.api('PUT', 'metricas/' + encodeURIComponent(S.sel), { nome: campo('m-nome'), unidade: campo('m-unidade'), melhor: campo('m-melhor'), descricao: campo('m-descricao') });
        S.editar = '';
      }
      if (a === 'novo-token') {
        if (!confirm('Trocar o token da métrica ' + S.sel + '? Quem envia valores deixa de conseguir até receber o novo token.')) return;
        S.token = await C.api('POST', 'metricas/' + encodeURIComponent(S.sel) + '/token', {});
      }
      if (a === 'excluir') {
        const id = el.dataset.id || S.sel;
        if (!confirm('Excluir a métrica "' + (el.dataset.nome || id) + '" (' + id + ') e todos os valores recebidos? Não há como desfazer. Baixe o CSV antes, se precisar deles.')) return;
        await C.api('DELETE', 'metricas/' + encodeURIComponent(id));
        if (S.token && S.token.id === id) S.token = null;
        S.editar = '';
        // Excluída a partir da própria página: volta para a lista. A partir da lista, basta recarregar.
        if (S.sel) { ir(''); return; }
      }
      if (a === 'apagar-ponto') {
        if (!confirm('Remover o valor de ' + dataHora(el.dataset.ts) + '?')) return;
        await C.api('DELETE', 'metricas/' + encodeURIComponent(S.sel) + '/pontos?ts=' + encodeURIComponent(el.dataset.ts));
      }
      if (a === 'criar-marco') {
        const quando = campo('m-mts');
        if (!quando) { alert('Informe a data e a hora do marcador.'); return; }
        await C.api('POST', 'metricas/marcos', { ts: utc(new Date(quando)), titulo: campo('m-mtitulo'), controle: campo('m-mcontrole'), metrica: el.dataset.metrica });
      }
      if (a === 'apagar-marco') {
        if (!confirm('Remover este marcador?')) return;
        await C.api('DELETE', 'metricas/marcos/' + el.dataset.id);
      }
      await carregar();
    } catch (e) { alert(e.message || 'A operação falhou.'); }
  }
  // A métrica aberta fica no endereço (#metricas/<id>), para o link poder ser guardado e enviado.
  const doEndereco = () => { const p = location.hash.slice(1).split('/'); return p[0] === 'metricas' && p[1] ? decodeURIComponent(p[1]) : ''; };
  function sincronizar() {
    const id = doEndereco();
    if (id !== S.sel) { S.sel = id; S.detalhe = null; S.agrupar = 'auto'; }
    // A edição vale para a métrica aberta: ao sair dela, o formulário se fecha.
    if (S.editar !== id) S.editar = '';
  }
  function ir(id) {
    const destino = '#metricas' + (id ? '/' + encodeURIComponent(id) : '');
    // Mudar o endereço faz a página chamar desenhar(); se ele já é o destino, o desenho é feito aqui.
    if (location.hash === destino) { sincronizar(); pintar(); carregar(); } else location.hash = destino;
  }
  const abrir = ir;
  function ligar() {
    raiz.addEventListener('click', ev => {
      const t = ev.target;
      const ac = t.closest('[data-macao]');
      if (ac) { ev.preventDefault(); acao(ac.dataset.macao, ac); return; }
      const janela = t.closest('[data-mjanela]');
      if (janela) { S.janela = janela.dataset.mjanela; pintar(); carregar(); return; }
      const agrupar = t.closest('[data-magrupar]');
      if (agrupar) { S.agrupar = agrupar.dataset.magrupar; pintar(); carregar(); return; }
      const cartao = t.closest('[data-mabrir]');
      if (cartao) abrir(cartao.dataset.mabrir);
    });
    raiz.addEventListener('keydown', ev => {
      // Só o cartão em si: Enter em um botão dentro dele é o clique do botão.
      const cartao = ev.target.matches('[data-mabrir]') ? ev.target : null;
      if (cartao && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); abrir(cartao.dataset.mabrir); }
    });
    // Campo preenchido e ainda não enviado: a atualização automática espera, para não apagar o que foi digitado.
    raiz.addEventListener('input', () => { S.sujo = true; });
  }

  window.LS_METRICAS = {
    desenhar: function (ctx) {
      C = ctx;
      estilo();
      if (raiz !== ctx.el) { raiz = ctx.el; ligar(); }
      sincronizar();
      pintar();
      if (ctx.modo() === 'servidor') { carregar(); agendar(); }
    }
  };
})();
