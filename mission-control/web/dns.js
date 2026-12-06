// DNS Intelligence do Mission Control: a seção que mostra o que os sensores DNS observaram.
//
// Componente opcional. A página (index.html) chama LS_DNS.desenhar(ctx) quando a seção é aberta;
// sem este arquivo, a seção não aparece no menu. Os dados vêm de /api/dns/*, em dns.php.
//
// Nomes de domínio, de host e de pod são dados não confiáveis: tudo passa por esc() antes de ir para a página.
(function () {
  'use strict';
  let C = null;                      // contexto recebido da página: api, esc, cabecalho, link, controles
  let raiz = null, relogio = null, pedido = 0;
  const S = {
    aba: 'visao', janela: '24h', ambiente: '', cluster: '', node: '', rank: 'dominios',
    exp: { ns: '', pod: '', origem: '', dominio: '', hostname: '' },
    painel: null, explorar: null, comparar: null, ambientes: null, erro: '', token: null,
    comp: { ts: '', horas: 24 }
  };
  // Séries: ordem fixa, validada para daltonismo e contraste sobre branco. O vermelho fica reservado para "suspeitas".
  const CORES = ['#3B6FE0', '#118A6E', '#C27A00', '#8250C4', '#C2477F'];
  const VERMELHO = '#EE0000';
  const ABAS = [['visao', 'Visão geral'], ['explorar', 'Explorar'], ['suspeitos', 'Suspeitos'], ['comparar', 'Antes e depois'], ['ajustes', 'Sensores e ajustes']];
  const JANELAS = [['1h', '1 hora'], ['6h', '6 horas'], ['24h', '24 horas'], ['7d', '7 dias'], ['30d', '30 dias'], ['90d', '90 dias']];
  const RANKINGS = [['dominios', 'Domínios'], ['hostnames', 'Hostnames'], ['origens', 'IPs de origem'], ['pods', 'Pods'], ['namespaces', 'Namespaces'], ['nodes', 'Nós'], ['clusters', 'Clusters']];
  const NIVEIS = { cluster: 'Cluster', node: 'Nó', namespace: 'Namespace', carga: 'Pod ou IP de origem', dominio: 'Domínio', hostname: 'Hostname' };
  const PARAMETROS = [
    ['volume_qps', 'Volume alto', 'consultas por segundo observado para um domínio'],
    ['fqdn_minimo', 'Nomes distintos', 'nomes diferentes do mesmo domínio em uma amostra'],
    ['fqdn_razao', 'Proporção de nomes distintos', 'de 0 a 1: parcela das consultas com nome diferente'],
    ['rotulo_longo', 'Subdomínio longo', 'caracteres em um único rótulo'],
    ['entropia', 'Entropia', 'bits por caractere, em rótulos de 16 caracteres ou mais'],
    ['txt_minimo', 'Consultas TXT', 'consultas TXT por hora para um domínio'],
    ['txt_razao', 'Proporção de TXT', 'de 0 a 1: parcela das consultas do domínio que são TXT'],
    ['origens_novas', 'Domínio novo, várias origens', 'origens distintas em uma amostra'],
    ['novo_horas', 'Domínio novo', 'horas desde a primeira vez em que foi visto'],
    ['beacon_presenca', 'Consultas regulares', 'de 0 a 1: parcela das amostras em que o domínio aparece'],
    ['beacon_cobertura', 'Consultas regulares: cobertura', 'de 0 a 1: parcela da hora que precisa ter sido capturada (exige captura contínua)'],
    ['beacon_amostras', 'Consultas regulares: amostras', 'amostras mínimas na hora para avaliar'],
    ['beacon_consultas', 'Consultas regulares: volume', 'consultas por amostra, no máximo'],
    ['crescimento_fator', 'Crescimento repentino', 'vezes a média do restante do período'],
    ['crescimento_minimo', 'Crescimento repentino: mínimo', 'consultas na hora para avaliar'],
    ['inativo_minutos', 'Sensor inativo', 'minutos sem amostra'],
    ['retencao_detalhe', 'Retenção dos detalhes', 'dias (nomes, origens e pods)'],
    ['retencao_agregado', 'Retenção dos agregados', 'dias (totais por hora e por domínio)']
  ];

  const esc = s => C.esc(s);
  const num = (n, casas) => n == null ? '–' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas || 0, maximumFractionDigits: casas || 0 });
  const taxa = n => n == null ? '–' : num(n, n >= 100 ? 0 : n >= 10 ? 1 : 2);
  const pct = x => num(100 * x, x < 0.1 ? 1 : 0) + '%';
  const data = t => new Date(t.replace(' ', 'T') + (t.length === 16 ? ':00Z' : 'Z'));
  const dataHora = t => data(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const utc = d => d.toISOString().slice(0, 19).replace('T', ' ');
  const pill = (classe, texto) => '<span class="pill ' + classe + '">' + esc(texto) + '</span>';

  function estilo() {
    if (document.getElementById('dns-css')) return;
    const el = document.createElement('style');
    el.id = 'dns-css';
    el.textContent = '.dg svg{display:block;width:100%;height:auto}.dg .gr{stroke:#ECECEC}.dg .ax{font-size:10.5px;fill:#8A8A8A}'
      + '.dg .ln{fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.dg .mk{stroke:#151515;stroke-width:1;stroke-dasharray:3 3}'
      + '.dg .mkt{font-size:10px;font-weight:700;fill:#fff}.dg .dz .cx{stroke:#8A8A8A;stroke-width:1;opacity:0}.dg .dz .pt{opacity:0}.dg .dz:hover .cx,.dg .dz:hover .pt{opacity:1}'
      + '.dg .dz rect{fill:transparent}.dvazio{padding:26px 0;text-align:center;color:#8A8A8A;font-size:13px}'
      + '.dleg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12px;color:#4A4A4A;margin-top:8px}.dleg i{display:inline-block;width:14px;height:3px;border-radius:2px;margin-right:6px;vertical-align:3px}'
      + '.dleg span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:320px}'
      + '.dmag{display:block;height:6px;border-radius:3px;background:#3B6FE0;min-width:2px}.dmag.s{background:#EE0000}'
      + 'table.t.dk tr[data-d]{cursor:pointer}table.t.dk tr[data-d]:hover td{background:#FAFAFA}table.t td.r,table.t th.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}'
      + 'table.t td.mono{font-family:ui-monospace,Menlo,monospace;font-size:12.5px;overflow-wrap:anywhere;min-width:150px}'
      + '.dsel{font:inherit;font-size:12.5px;border:1.5px solid #D2D2D2;border-radius:999px;padding:5px 10px;background:#fff;color:#4A4A4A;max-width:176px}'
      + '.dform{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.dform label,.dcampo label{display:block;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#8A8A8A}'
      + '.dform input,.dcampo input,.dcampo select,.dcampo textarea{display:block;width:100%;margin-top:5px;font:inherit;font-size:13.5px;border:1.5px solid #D2D2D2;border-radius:8px;padding:7px 10px;background:#fff;color:#151515;letter-spacing:0;text-transform:none;font-weight:400}'
      + '.dform small{display:block;font-size:11.5px;font-weight:400;letter-spacing:0;text-transform:none;color:#8A8A8A;margin-top:3px}.dcampo{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}.dcampo>label{flex:1;min-width:170px}'
      + '.dsinal{margin:0 0 4px 16px;font-size:12.5px}.dtoken{background:#E6F4F3;border:1px solid #BFE3E1;border-radius:10px;padding:12px 14px;margin:12px 0;font-size:13px}'
      + '.ddelta{font-size:12px;font-weight:700}.dcmp{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:0}.dcmp>div{padding:8px 10px;border-top:1px solid #ECECEC;font-size:13.5px}.dcmp>.h{border-top:0;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#8A8A8A}.dcmp>.r{text-align:right;font-variant-numeric:tabular-nums}'
      + '@media (max-width:1000px){.dform{grid-template-columns:1fr 1fr}.dcmp{grid-template-columns:1fr 1fr 1fr 1fr}}';
    document.head.appendChild(el);
  }

  // ---------------------------------------------------------------- gráficos
  // Um eixo só por gráfico. series: [{nome, cor, pontos: [número ou null]}]; rotulos: instantes em UTC; marcos: [{ts, titulo}].
  function grafico(series, rotulos, o) {
    o = o || {};
    const L = o.largura || 920, A = o.altura || 210, me = 52, md = 14, mt = 16, mb = 24, n = rotulos.length;
    let maximo = 0;
    series.forEach(s => s.pontos.forEach(v => { if (v != null && v > maximo) maximo = v; }));
    if (!n || !maximo) return '<div class="dvazio">' + (o.vazio || 'Sem dados no período.') + '</div>';
    // Topo do eixo em um número redondo: 1, 2 ou 5 vezes uma potência de dez.
    const potencia = Math.pow(10, Math.floor(Math.log10(maximo))), fator = maximo / potencia;
    const topo = (fator <= 1 ? 1 : fator <= 2 ? 2 : fator <= 5 ? 5 : 10) * potencia;
    const x = i => me + (n === 1 ? (L - me - md) / 2 : i * (L - me - md) / (n - 1));
    const y = v => mt + (A - mt - mb) * (1 - v / topo);
    const fmt = v => o.unidade === 'taxa' ? taxa(v) : num(v);
    let h = '<svg viewBox="0 0 ' + L + ' ' + A + '" role="img" aria-label="' + esc(o.titulo || 'Gráfico') + '">';
    for (let g = 0; g <= 4; g++) {
      const v = topo * g / 4;
      h += '<line class="gr" x1="' + me + '" x2="' + (L - md) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/><text class="ax" x="' + (me - 6) + '" y="' + (y(v) + 3.5).toFixed(1) + '" text-anchor="end">' + fmt(v) + '</text>';
    }
    const cada = Math.max(1, Math.ceil(n / 7));
    for (let i = 0; i < n; i += cada) {
      const d = data(rotulos[i]);
      const texto = o.resolucao === 'dia' ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
        : o.dias ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit' }) + 'h' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      h += '<text class="ax" x="' + x(i).toFixed(1) + '" y="' + (A - 6) + '" text-anchor="' + (i === 0 ? 'start' : x(i) > L - 40 ? 'end' : 'middle') + '">' + (o.deslocamento ? '+' + i + ' h' : texto) + '</text>';
    }
    const largura = n > 1 ? (L - me - md) / (n - 1) : 40;
    series.forEach(s => {
      if (o.barras) {
        s.pontos.forEach((v, i) => {
          if (!v) return;
          const lb = Math.max(2, Math.min(18, largura - 2));
          h += '<rect x="' + (x(i) - lb / 2).toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + lb.toFixed(1) + '" height="' + Math.max(1, y(0) - y(v)).toFixed(1) + '" rx="2" fill="' + s.cor + '"/>';
        });
        return;
      }
      // Um balde sem amostra interrompe a linha: buraco de coleta não é zero.
      let caminho = '', aberto = false;
      s.pontos.forEach((v, i) => {
        if (v == null) { aberto = false; return; }
        caminho += (aberto ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1);
        aberto = true;
      });
      h += '<path class="ln" d="' + caminho + '" stroke="' + s.cor + '"/>';
      s.pontos.forEach((v, i) => {
        if (v != null && s.pontos[i - 1] == null && s.pontos[i + 1] == null) h += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="2.5" fill="' + s.cor + '"/>';
      });
    });
    (o.marcos || []).forEach((m, k) => {
      const t = data(m.ts).getTime(), t0 = data(rotulos[0]).getTime(), t1 = data(rotulos[n - 1]).getTime();
      if (t < t0 || t > t1 || t1 === t0) return;
      const mx = me + (L - me - md) * (t - t0) / (t1 - t0);
      h += '<g data-tip="' + esc(dataHora(m.ts) + '\n' + m.titulo) + '"><line class="mk" x1="' + mx.toFixed(1) + '" x2="' + mx.toFixed(1) + '" y1="' + mt + '" y2="' + (A - mb) + '"/>'
        + '<circle cx="' + mx.toFixed(1) + '" cy="' + mt + '" r="8" fill="#151515"/><text class="mkt" x="' + mx.toFixed(1) + '" y="' + (mt + 3.5) + '" text-anchor="middle">' + (k + 1) + '</text></g>';
    });
    // Camada de passagem do mouse: uma faixa por balde, com a linha vertical e os valores de todas as séries.
    for (let i = 0; i < n; i++) {
      const linhas = series.map(s => (series.length > 1 ? s.nome + ': ' : '') + (s.pontos[i] == null ? 'sem amostra' : fmt(s.pontos[i]) + (o.sufixo || '')));
      const quando = o.deslocamento ? '+' + i + ' h' : (o.resolucao === 'dia' ? data(rotulos[i]).toLocaleDateString('pt-BR') : dataHora(rotulos[i]));
      h += '<g class="dz" data-tip="' + esc(quando + '\n' + linhas.join('\n')) + '"><line class="cx" x1="' + x(i).toFixed(1) + '" x2="' + x(i).toFixed(1) + '" y1="' + mt + '" y2="' + (A - mb) + '"/>';
      if (!o.barras) series.forEach(s => { if (s.pontos[i] != null) h += '<circle class="pt" cx="' + x(i).toFixed(1) + '" cy="' + y(s.pontos[i]).toFixed(1) + '" r="4" fill="' + s.cor + '" stroke="#fff" stroke-width="2"/>'; });
      h += '<rect x="' + (x(i) - largura / 2).toFixed(1) + '" y="' + mt + '" width="' + largura.toFixed(1) + '" height="' + (A - mt - mb) + '"/></g>';
    }
    h += '</svg>';
    if (series.length > 1) h += '<div class="dleg">' + series.map(s => '<span title="' + esc(s.nome) + '"><i style="background:' + s.cor + '"></i>' + esc(s.nome) + '</span>').join('') + '</div>';
    return '<div class="dg">' + h + '</div>';
  }
  function listaDeMarcos(marcos, rotulos) {
    if (!marcos.length || !rotulos.length) return '';
    const t0 = data(rotulos[0]).getTime(), t1 = data(rotulos[rotulos.length - 1]).getTime();
    const visiveis = marcos.filter(m => data(m.ts).getTime() >= t0 && data(m.ts).getTime() <= t1);
    return visiveis.length ? '<p class="muted" style="margin-top:8px">Marcadores: ' + visiveis.map((m, k) => '<b>' + (k + 1) + '</b> ' + esc(m.titulo) + ' (' + dataHora(m.ts) + ')').join(' · ') + '</p>' : '';
  }
  const kpi = (rotulo, valor, sub, cor) => '<div class="kpi"><div class="l">' + rotulo + '</div><div class="v' + (cor ? ' ' + cor : '') + '">' + valor + '</div><div class="s">' + sub + '</div></div>';

  // ---------------------------------------------------------------- dados
  function consulta(extra) {
    const p = { janela: S.janela, ambiente: S.ambiente, cluster: S.cluster, node: S.node };
    Object.assign(p, extra || {});
    return Object.keys(p).filter(k => p[k] !== '' && p[k] != null).map(k => k + '=' + encodeURIComponent(p[k])).join('&');
  }
  async function carregar() {
    const meu = ++pedido;
    S.erro = '';
    try {
      if (S.aba === 'explorar') S.explorar = await C.api('GET', 'dns/explorar?' + consulta(S.exp));
      else if (S.aba === 'ajustes') { S.ambientes = (await C.api('GET', 'dns/ambientes')).ambientes; S.painel = await C.api('GET', 'dns/painel?' + consulta()); }
      else {
        S.painel = await C.api('GET', 'dns/painel?' + consulta(S.aba === 'comparar' ? { janela: '90d' } : null));
        if (S.aba === 'comparar' && S.comp.ts) S.comparar = await C.api('GET', 'dns/comparar?' + consulta({ janela: '', ts: S.comp.ts, horas: S.comp.horas }));
      }
    } catch (e) { S.erro = e.message || 'Não foi possível carregar os dados.'; }
    if (meu === pedido) pintar();
  }
  function agendar() {
    clearInterval(relogio);
    // Só as visões de acompanhamento se atualizam sozinhas, e apenas enquanto a seção está aberta.
    relogio = setInterval(() => {
      if (raiz && raiz.classList.contains('on') && !document.hidden && (S.aba === 'visao' || S.aba === 'suspeitos') && !raiz.querySelector('input:focus,textarea:focus')) carregar();
    }, 60000);
  }

  // ---------------------------------------------------------------- partes comuns
  function barraDeFiltros(comJanela) {
    const o = (S.painel && S.painel.opcoes) || { ambientes: [], clusters: [], nodes: [] };
    const sel = (campo, rotulo, valores) => '<select class="dsel" data-dsel="' + campo + '" aria-label="' + rotulo + '"><option value="">' + rotulo + ': todos</option>'
      + valores.map(v => '<option value="' + esc(v) + '"' + (S[campo] === v ? ' selected' : '') + '>' + rotulo + ': ' + esc(v) + '</option>').join('') + '</select>';
    let h = '<div class="bar"><span class="lb">Seção</span>' + ABAS.map(a => '<button type="button" class="chip' + (S.aba === a[0] ? ' on' : '') + '" data-daba="' + a[0] + '">' + a[1] + '</button>').join('') + '</div>';
    h += '<div class="bar">';
    if (comJanela) h += '<span class="lb">Período</span>' + JANELAS.map(j => '<button type="button" class="chip' + (S.janela === j[0] ? ' on' : '') + '" data-djanela="' + j[0] + '">' + j[1] + '</button>').join('');
    else h += '<span class="lb">Escopo</span>';
    h += sel('ambiente', 'Ambiente', o.ambientes) + sel('cluster', 'Cluster', o.clusters) + sel('node', 'Nó', o.nodes)
      + '<button type="button" class="btn" data-dacao="atualizar" style="margin-left:auto">Atualizar</button></div>';
    return h;
  }
  function avisos(p) {
    let h = '';
    const st = p.situacao_sensores;
    if (st.falha) h += '<div class="aviso"><b>' + st.falha + (st.falha === 1 ? ' sensor com falha de captura.' : ' sensores com falha de captura.') + '</b> A falta de consultas nesses nós não significa que não houve consultas. Veja o motivo em <a href="#dns" data-daba="ajustes">Sensores e ajustes</a>.</div>';
    if (st.inativos) h += '<div class="aviso"><b>' + st.inativos + (st.inativos === 1 ? ' sensor inativo.' : ' sensores inativos.') + '</b> O que acontece nesses nós não está sendo observado.</div>';
    if (p.fallback) h += '<div class="aviso"><b>Agrupamento simplificado.</b> ' + p.fallback + (p.fallback === 1 ? ' sensor está' : ' sensores estão') + ' sem a lista de sufixos públicos e agrupam pelos dois últimos rótulos: <code>exemplo.com.br</code> aparece como <code>com.br</code>.</div>';
    return h;
  }
  const semSensores = () => '<div class="card mark"><h3>Nenhum sensor enviou amostras ainda</h3><p class="sub">O DNS Intelligence é opcional. Para começar: crie um ambiente em <a href="#dns" data-daba="ajustes">Sensores e ajustes</a>, guarde o token gerado e instale o sensor nos nós do OpenShift ou nos servidores Linux, como descrito em '
    + C.link('dns-intelligence/README.md', 'dns-intelligence/README.md') + '.</p><p class="muted">O sensor só observa: não bloqueia consultas e não altera o DNS, a rede nem o sistema operacional.</p></div>';

  // ---------------------------------------------------------------- visão geral
  function visao() {
    const p = S.painel;
    if (!p) return '';
    if (!p.situacao_sensores.total) return semSensores();
    const r = p.resumo, st = p.situacao_sensores, rot = p.serie.map(b => b.t);
    const dias = S.janela === '7d';
    let h = avisos(p);
    h += '<div class="grid g4">'
      + kpi('Consultas por segundo observado', taxa(r.qps), num(r.consultas) + ' consultas em ' + num(r.segundos) + ' s de captura')
      + kpi('Consultas por janela de coleta', r.por_amostra == null ? '–' : num(r.por_amostra, 1), num(r.amostras) + ' amostras no período')
      + kpi('Domínios distintos', num(r.dominios), 'domínios registráveis, fora os sufixos internos')
      + kpi('FQDNs distintos', num(p.fqdns), 'entre os nomes guardados nos detalhes')
      + '</div><div class="grid g4">'
      + kpi('Sensores ativos', st.ativos + '<small> / ' + st.total + '</small>', st.inativos + ' inativos, ' + st.falha + ' com falha', st.inativos || st.falha ? 'amber' : 'teal')
      + kpi('Cobertura da coleta', pct(r.cobertura_tempo), 'do tempo do período foi observado')
      + kpi('Pacotes descartados', num(r.descartados), r.pacotes ? pct(r.descartados / (r.pacotes + r.descartados)) + ' dos pacotes vistos pelo kernel' : 'nenhum pacote capturado', r.descartados ? 'amber' : '')
      + kpi('Consultas suspeitas', num(r.suspeitas), r.dominios_suspeitos + (r.dominios_suspeitos === 1 ? ' domínio com sinais' : ' domínios com sinais'), r.suspeitas ? 'red' : '')
      + '</div>';
    // O que não entrou na contagem também é informação: uma parcela alta de nomes fora do formato, ou capturas
    // cortadas pelo limite de pacotes, pode ser alguém tentando passar sem ser visto.
    const vistas = r.consultas + r.excluidas + r.invalidas;
    if (r.limitadas || (r.invalidas >= 20 && r.invalidas / vistas > 0.05)) {
      h += '<div class="aviso"><b>Parte do tráfego ficou fora da contagem.</b> '
        + [r.invalidas ? num(r.invalidas) + ' consultas com nome fora do formato de nome DNS (' + pct(r.invalidas / vistas) + ' do que foi visto)' : '', r.limitadas ? num(r.limitadas) + (r.limitadas === 1 ? ' amostra interrompida' : ' amostras interrompidas') + ' pelo limite de pacotes' : ''].filter(Boolean).join(' e ')
        + '. Essas consultas não aparecem em nenhum domínio. Vale investigar a origem: veja ' + C.link('dns-intelligence/docs/limitacoes.md', 'limitações') + '.</div>';
    }
    h += '<p class="muted" style="margin:-6px 0 6px">Fora da contagem no período: ' + num(r.excluidas) + ' consultas a sufixos internos, ' + num(r.invalidas) + ' com nome fora do formato e ' + num(r.limitadas) + (r.limitadas === 1 ? ' amostra interrompida' : ' amostras interrompidas') + ' pelo limite de pacotes.</p>';
    h += '<p class="muted" style="margin:0 0 16px">Os números vêm de <b>amostras</b>: cada sensor captura alguns segundos a cada intervalo. As contagens são do que foi observado, e não o total de consultas do período. As taxas dividem as consultas pelos segundos de captura.</p>';

    h += '<div class="card" style="margin-bottom:16px"><h3>Volume DNS</h3><p class="sub">Consultas por segundo observado, somando os sensores selecionados. Trecho sem linha é intervalo sem amostra.</p>'
      + grafico([{ nome: 'Consultas por segundo', cor: CORES[0], pontos: p.serie.map(b => b.segundos > 0 ? b.consultas / b.segundos : null) }], rot, { unidade: 'taxa', sufixo: ' consultas/s', resolucao: p.resolucao, dias: dias, marcos: p.marcos, titulo: 'Volume DNS' })
      + listaDeMarcos(p.marcos, rot) + '</div>';
    h += '<div class="card" style="margin-bottom:16px"><h3>Consultas suspeitas</h3><p class="sub">Consultas a domínios com algum sinal, avaliadas por ' + (p.resolucao === 'dia' ? 'dia' : 'hora') + '. Um sinal é um indício a investigar, e não a comprovação de um comprometimento.</p>'
      + grafico([{ nome: 'Consultas suspeitas', cor: VERMELHO, pontos: p.serie.map(b => b.suspeitas) }], rot, { barras: true, sufixo: ' consultas', resolucao: p.resolucao, dias: dias, marcos: p.marcos, altura: 150, vazio: 'Nenhuma consulta com sinais no período.', titulo: 'Consultas suspeitas' })
      + '</div>';
    // Em taxa, e não em contagem: o número de amostras por intervalo varia, e a contagem variaria junto.
    // Os detalhes têm resolução própria: nas janelas curtas, um ponto a cada dez minutos.
    const det = p.detalhe;
    const multi = mapa => Object.keys(mapa).map((nome, i) => ({ nome: nome, cor: CORES[i % CORES.length], pontos: mapa[nome].map((c, k) => det.segundos[k] > 0 ? c / det.segundos[k] : null) }));
    const meio = { unidade: 'taxa', sufixo: ' consultas/s', resolucao: det.resolucao, dias: dias, marcos: p.marcos, largura: 560, altura: 220 };
    const passo = det.resolucao === '10min' ? ', a cada dez minutos' : '';
    h += '<div class="grid g2"><div class="card"><h3>Consultas por domínio</h3><p class="sub">Consultas por segundo observado dos cinco domínios com mais consultas' + passo + '.</p>'
      + grafico(multi(det.dominio), det.rotulos, Object.assign({ titulo: 'Consultas por domínio' }, meio)) + '</div>'
      + '<div class="card"><h3>Consultas por carga</h3><p class="sub">Consultas por segundo observado dos cinco pods ou IPs de origem com mais consultas' + passo + (p.detalhes_parciais ? ', desde ' + dataHora(p.detalhes_desde) + ' (retenção dos detalhes)' : '') + '.</p>'
      + grafico(multi(det.carga), det.rotulos, Object.assign({ titulo: 'Consultas por carga' }, meio)) + '</div></div>';
    h += '<div class="card"><h3>Rankings</h3><div class="bar" style="margin-top:4px">' + RANKINGS.map(k => '<button type="button" class="chip' + (S.rank === k[0] ? ' on' : '') + '" data-drank="' + k[0] + '">' + k[1] + '</button>').join('') + '</div>' + ranking(p) + '</div>';
    return h;
  }
  function ranking(p) {
    const tipo = S.rank, linhas = tipo === 'dominios' ? p.dominios.slice(0, 15) : p.rankings[tipo];
    if (!linhas || !linhas.length) return '<div class="dvazio">Sem dados para este ranking no período.</div>';
    const maior = Math.max.apply(null, linhas.map(l => +l.consultas)) || 1;
    const dos_detalhes = ['hostnames', 'origens', 'pods', 'namespaces'].includes(tipo);
    const colunas = { dominios: ['Domínio', 'Nomes distintos'], hostnames: ['Hostname', 'Domínio'], origens: ['IP de origem', 'Carga'], pods: ['Pod', 'Namespace e cluster'], namespaces: ['Namespace', 'Cluster'], nodes: ['Nó', 'Cluster'], clusters: ['Cluster', 'Ambiente'] }[tipo];
    let h = '<div class="tw"><table class="t dk"><tr><th>' + colunas[0] + '</th><th>' + colunas[1] + '</th><th style="width:26%"></th><th class="r">Consultas observadas</th></tr>';
    linhas.forEach(l => {
      let chave = l.chave, segundo = '', alvo = {};
      if (tipo === 'dominios') { chave = l.dominio; segundo = 'até ' + num(l.fqdns_max) + ' por amostra'; alvo = { dominio: l.dominio }; }
      if (tipo === 'hostnames') { segundo = l.dominio; alvo = { dominio: l.dominio, hostname: l.chave }; }
      if (tipo === 'origens') { segundo = l.pod ? l.namespace + '/' + l.pod : 'sem pod associado'; alvo = l.pod ? { cluster: l.cluster, ns: l.namespace, pod: l.pod } : { cluster: l.cluster, ns: '-', origem: l.chave }; }
      if (tipo === 'pods') { segundo = l.namespace + (l.cluster ? ' · ' + l.cluster : ''); alvo = { cluster: l.cluster, ns: l.namespace, pod: l.chave }; }
      if (tipo === 'namespaces') { segundo = l.cluster || '–'; alvo = { cluster: l.cluster, ns: l.chave }; }
      if (tipo === 'nodes') { segundo = l.cluster || '–'; alvo = { ambiente: l.ambiente, cluster: l.cluster, node: l.chave }; }
      if (tipo === 'clusters') { segundo = l.ambiente; alvo = { ambiente: l.ambiente, cluster: l.chave }; }
      const sinais = tipo === 'dominios' && Object.keys(l.sinais || {}).length;
      h += '<tr data-d="' + esc(JSON.stringify(alvo)) + '"><td class="mono">' + esc(chave || '(sem nome)') + (sinais ? ' ' + pill('exposto', 'com sinais') : '') + (l.permitido ? ' ' + pill('', 'permitido') : '') + '</td><td>' + esc(segundo) + '</td>'
        + '<td><span class="dmag' + (sinais ? ' s' : '') + '" style="width:' + (100 * l.consultas / maior).toFixed(1) + '%"></span></td><td class="r">' + num(l.consultas) + (l.qps != null ? ' <span class="muted">· ' + taxa(l.qps) + '/s</span>' : '') + '</td></tr>';
    });
    h += '</table></div><p class="muted" style="margin-top:8px">Clique em uma linha para explorar.'
      + (dos_detalhes ? ' Este ranking vem dos detalhes guardados, que respeitam os limites de cardinalidade do sensor' + (p.detalhes_parciais ? ' e cobrem só o período desde ' + dataHora(p.detalhes_desde) : '') + '.' : '') + '</p>';
    return h;
  }

  // ---------------------------------------------------------------- explorar
  function explorar() {
    const e = S.explorar;
    if (!e) return '';
    const f = e.filtro;
    const trilha = [['ambiente', 'Ambiente', f.ambiente], ['cluster', 'Cluster', f.cluster], ['node', 'Nó', f.node], ['ns', 'Namespace', f.ns === '-' ? '(sem namespace)' : f.ns], ['pod', 'Pod', f.pod], ['origem', 'IP de origem', f.origem], ['dominio', 'Domínio', f.dominio], ['hostname', 'Hostname', f.hostname]].filter(x => x[2]);
    let h = '<div class="bar"><span class="lb">Caminho</span>' + (trilha.length ? trilha.map(x => '<button type="button" class="chip on" data-dtirar="' + x[0] + '" title="Remover este filtro">' + x[1] + ': ' + esc(x[2]) + ' ×</button>').join('') + '<button type="button" class="chip" data-dtirar="tudo">Limpar</button>' : '<span class="muted">Todos os clusters. Clique em uma linha para descer um nível.</span>') + '</div>';
    h += '<p class="muted" style="margin-bottom:12px">Cluster → Nó → Namespace → Pod → Domínio → Hostname. Os detalhes existem desde ' + dataHora(e.desde) + ' e são somados em janelas de dez minutos: os horários abaixo têm essa precisão. A associação entre IP e pod foi registrada pelo sensor no momento de cada captura.</p>';
    h += '<div class="card" style="margin-bottom:16px"><h3>Consultas por segundo observado nesta seleção</h3>' + grafico([{ nome: 'Consultas por segundo', cor: CORES[0], pontos: e.serie.map(b => b.segundos > 0 ? b.consultas / b.segundos : null) }], e.serie.map(b => b.t), { unidade: 'taxa', sufixo: ' consultas/s', resolucao: e.resolucao, dias: S.janela === '7d', altura: 170, titulo: 'Consultas por segundo observado' }) + '</div>';
    if (f.dominio) {
      h += '<div class="card" style="margin-bottom:16px"><h3>Quem consultou <span class="mono">' + esc(f.dominio) + '</span> ' + (e.permitido ? pill('', 'permitido') : '') + '</h3>';
      h += e.quem.length ? '<div class="tw"><table class="t dk"><tr><th>Cluster</th><th>Nó</th><th>Carga</th><th>IP de origem</th><th class="r">Nomes</th><th class="r">Consultas</th><th>Primeira</th><th>Última</th></tr>'
        + e.quem.map(q => '<tr data-d="' + esc(JSON.stringify(q.pod ? { ambiente: q.ambiente, cluster: q.cluster, node: q.node, ns: q.namespace, pod: q.pod, dominio: f.dominio } : { ambiente: q.ambiente, cluster: q.cluster, node: q.node, ns: '-', origem: q.origem, dominio: f.dominio })) + '"><td>' + esc(q.cluster || q.ambiente) + '</td><td>' + esc(q.node) + '</td><td class="mono">' + (q.pod ? esc(q.namespace + '/' + q.pod) : '<span class="muted">sem pod associado</span>') + '</td><td class="mono">' + esc(q.origem || '(agregado)') + '</td><td class="r">' + num(q.nomes) + '</td><td class="r">' + num(q.consultas) + '</td><td class="nw">' + dataHora(q.primeiro) + '</td><td class="nw">' + dataHora(q.ultimo) + '</td></tr>').join('') + '</table></div>'
        : '<div class="dvazio">Nenhuma consulta a este domínio na seleção.</div>';
      h += '<div class="btns" style="margin-top:12px"><button type="button" class="btn" data-dacao="' + (e.permitido ? 'bloquear' : 'permitir') + '" data-dominio="' + esc(f.dominio) + '">' + (e.permitido ? 'Tirar da lista de permitidos' : 'Marcar como conhecido (lista de permitidos)') + '</button></div></div>';
    }
    h += '<div class="card"><h3>Por ' + NIVEIS[e.nivel].toLowerCase() + '</h3>';
    if (!e.itens.length) return h + '<div class="dvazio">Nenhum detalhe guardado para esta seleção.</div></div>';
    const maior = Math.max.apply(null, e.itens.map(i => +i.consultas)) || 1;
    h += '<div class="tw"><table class="t dk"><tr><th>' + NIVEIS[e.nivel] + '</th><th style="width:34%"></th><th class="r">Consultas observadas</th></tr>' + e.itens.map(i => {
      let alvo = null, nome = i.chave;
      if (e.nivel === 'cluster') { alvo = { ambiente: i.ambiente, cluster: i.chave }; nome = (i.chave || '(sem cluster)') + ' · ' + i.ambiente; }
      if (e.nivel === 'node') alvo = { ambiente: i.ambiente, cluster: i.cluster, node: i.chave };
      if (e.nivel === 'namespace') { alvo = { ns: i.chave || '-' }; nome = i.chave || '(sem namespace: IP sem pod associado)'; }
      if (e.nivel === 'carga') { alvo = i.chave ? { pod: i.chave } : { origem: i.origem }; nome = i.chave || i.origem || '(agregado pelo limite do sensor)'; if (!i.chave && !i.origem) alvo = null; }
      if (e.nivel === 'dominio') alvo = { dominio: i.chave };
      if (e.nivel === 'hostname') nome = i.chave || '(demais nomes, agregados pelo limite do sensor)';
      return '<tr' + (alvo ? ' data-d="' + esc(JSON.stringify(alvo)) + '" data-soma="1"' : '') + '><td class="mono">' + esc(nome) + '</td><td><span class="dmag" style="width:' + (100 * i.consultas / maior).toFixed(1) + '%"></span></td><td class="r">' + num(i.consultas) + '</td></tr>';
    }).join('') + '</table></div></div>';
    return h;
  }

  // ---------------------------------------------------------------- suspeitos
  function suspeitos() {
    const p = S.painel;
    if (!p) return '';
    if (!p.situacao_sensores.total) return semSensores();
    let h = avisos(p) + '<div class="aviso"><b>Indício não é comprovação.</b> Cada sinal abaixo é uma heurística simples, com os números que a dispararam. Investigue antes de concluir: CDNs, telemetria e serviços de nuvem geram padrões parecidos. E a ausência de sinais <b>não comprova</b> que uma invasão foi erradicada: há canais que este sensor não vê.</div>';
    if (!p.suspeitos.length) return h + '<div class="card"><div class="dvazio">Nenhum domínio com sinais no período e no escopo selecionados.</div></div>';
    h += '<div class="tw"><table class="t"><tr><th>Domínio</th><th>Sinais</th><th class="r">Consultas com sinais</th><th></th></tr>' + p.suspeitos.map(d => '<tr><td class="mono"><a href="#dns" data-dir="' + esc(JSON.stringify({ dominio: d.dominio })) + '">' + esc(d.dominio) + '</a><br><span class="muted">' + num(d.consultas) + ' consultas no período</span></td><td>'
      + '<ul>' + Object.keys(d.sinais).map(k => '<li class="dsinal">' + esc(d.sinais[k]) + '</li>').join('') + '</ul></td><td class="r">' + num(d.suspeitas) + '</td><td class="nw"><button type="button" class="btn" data-dir="' + esc(JSON.stringify({ dominio: d.dominio })) + '">Quem consultou</button> <button type="button" class="btn" data-dacao="permitir" data-dominio="' + esc(d.dominio) + '">Conhecido</button></td></tr>').join('') + '</table></div>';
    h += '<p class="muted" style="margin-top:10px">"Conhecido" põe o domínio na lista de permitidos: ele continua nos rankings, mas deixa de ser marcado. Os limites de cada heurística ficam em <a href="#dns" data-daba="ajustes">Sensores e ajustes</a>.</p>';
    return h;
  }

  // ---------------------------------------------------------------- antes e depois
  function comparar() {
    const p = S.painel;
    if (!p) return '';
    if (!p.situacao_sensores.total) return semSensores();
    const local = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    let h = '<div class="card" style="margin-bottom:16px"><h3>Comparar antes e depois</h3><p class="sub">Escolha o momento em que um controle foi aplicado. O painel compara o mesmo tamanho de período dos dois lados, a partir da hora cheia.</p><div class="dcampo">'
      + '<label>Marcador<select id="d-marco"><option value="">Escolher um marcador…</option>' + p.marcos.map(m => '<option value="' + esc(m.ts) + '"' + (S.comp.ts === m.ts ? ' selected' : '') + '>' + esc(dataHora(m.ts) + ' · ' + m.titulo) + '</option>').join('') + '</select></label>'
      + '<label>Ou data e hora<input type="datetime-local" id="d-quando" value="' + (S.comp.ts ? local(data(S.comp.ts)) : '') + '"></label>'
      + '<label style="max-width:190px">Período de cada lado<select id="d-horas">' + [[6, '6 horas'], [24, '24 horas'], [72, '3 dias'], [168, '7 dias'], [336, '14 dias']].map(x => '<option value="' + x[0] + '"' + (S.comp.horas === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label>'
      + '<button type="button" class="btn pri" data-dacao="comparar">Comparar</button></div></div>';
    const c = S.comparar;
    if (c && S.comp.ts) {
      const a = c.antes.resumo, d = c.depois.resumo;
      // neutra: medidas de coleta, em que subir ou descer não é melhor nem pior.
      const linha = (rotulo, x, y, f, neutra) => {
        let delta = '<span class="muted">–</span>';
        if (x != null && y != null && x > 0) {
          const v = (y - x) / x;
          delta = '<span class="ddelta" style="color:' + (v === 0 || neutra ? '#4A4A4A' : v < 0 ? '#1A7A75' : '#B30000') + '">' + (v > 0 ? '+' : '') + num(100 * v, 0) + '%</span>';
        } else if (x === 0 && y > 0) delta = '<span class="ddelta" style="color:#B30000">novo</span>';
        return '<div>' + rotulo + '</div><div class="r">' + f(x) + '</div><div class="r">' + f(y) + '</div><div class="r">' + delta + '</div>';
      };
      h += '<div class="card mark" style="margin-bottom:16px"><h3>' + num(c.horas) + ' h antes e depois de ' + dataHora(c.momento) + '</h3><div class="dcmp"><div class="h">Medida</div><div class="h r">Antes</div><div class="h r">Depois</div><div class="h r">Variação</div>'
        + linha('Consultas por segundo observado', a.qps, d.qps, taxa)
        + linha('Domínios distintos', a.dominios, d.dominios, num)
        + linha('Consultas suspeitas', a.suspeitas, d.suspeitas, num)
        + linha('Domínios com sinais', a.dominios_suspeitos, d.dominios_suspeitos, num)
        + linha('Segundos de captura', a.segundos, d.segundos, num, true)
        + linha('Amostras', a.amostras, d.amostras, num, true)
        + '</div>' + (c.incompleto ? '<p class="muted" style="margin-top:10px"><b>O período depois ainda não terminou</b>: ele vai só até agora. As taxas já são comparáveis; as contagens, ainda não.</p>' : '')
        + '<p class="muted" style="margin-top:10px">Compare só períodos com cobertura parecida: se os segundos de captura diferem muito, a diferença pode ser de coleta, e não do ambiente. Uma queda depois do controle é compatível com a contenção, mas não a comprova sozinha: confira também o registro do próprio controle.</p></div>';
      const n = Math.max(c.antes.serie.length, c.depois.serie.length), eixo = (c.antes.serie.length >= c.depois.serie.length ? c.antes : c.depois).serie.map(b => b.t);
      const pontos = m => Array.from({ length: n }, (_, i) => m.serie[i] && m.serie[i].segundos > 0 ? m.serie[i].consultas / m.serie[i].segundos : null);
      const susp = m => Array.from({ length: n }, (_, i) => m.serie[i] ? m.serie[i].suspeitas : null);
      h += '<div class="grid g2"><div class="card"><h3>Consultas por segundo observado</h3><p class="sub">Os dois períodos alinhados pelo início.</p>' + grafico([{ nome: 'Antes', cor: CORES[0], pontos: pontos(c.antes) }, { nome: 'Depois', cor: CORES[1], pontos: pontos(c.depois) }], eixo, { unidade: 'taxa', sufixo: ' consultas/s', deslocamento: c.horas <= 168, resolucao: c.horas > 168 ? 'dia' : 'hora', largura: 560, altura: 220, titulo: 'Antes e depois: volume' }) + '</div>'
        + '<div class="card"><h3>Consultas suspeitas</h3><p class="sub">Por ' + (c.horas > 168 ? 'dia' : 'hora') + ', nos dois períodos.</p>' + grafico([{ nome: 'Antes', cor: CORES[0], pontos: susp(c.antes) }, { nome: 'Depois', cor: CORES[1], pontos: susp(c.depois) }], eixo, { sufixo: ' consultas', deslocamento: c.horas <= 168, resolucao: c.horas > 168 ? 'dia' : 'hora', vazio: 'Nenhuma consulta com sinais nos dois períodos.', largura: 560, altura: 220, titulo: 'Antes e depois: suspeitas' }) + '</div></div>';
      if (c.dominios.length) h += '<div class="card" style="margin-bottom:16px"><h3>Domínios que mais mudaram</h3><div class="tw"><table class="t"><tr><th>Domínio</th><th class="r">Antes (consultas/s)</th><th class="r">Depois (consultas/s)</th></tr>'
        + c.dominios.map(x => '<tr><td class="mono"><a href="#dns" data-dir="' + esc(JSON.stringify({ dominio: x.dominio })) + '">' + esc(x.dominio) + '</a>' + (x.sinais ? ' ' + pill('exposto', 'com sinais') : '') + '</td><td class="r">' + taxa(x.antes) + '</td><td class="r">' + taxa(x.depois) + '</td></tr>').join('') + '</table></div></div>';
    }
    h += '<div class="card"><h3>Marcadores</h3><p class="sub">Aparecem nos gráficos da visão geral. Os controles registrados como <b>aplicados</b> no painel entram sozinhos, com a data do registro; crie um marcador quando a aplicação aconteceu em outro momento.</p>';
    h += p.marcos.length ? '<div class="tw"><table class="t"><tr><th>Quando</th><th>Marcador</th><th>Origem</th><th></th></tr>' + p.marcos.map(m => '<tr><td class="nw">' + dataHora(m.ts) + '</td><td>' + esc(m.titulo) + (m.ambiente ? ' <span class="muted">· ' + esc(m.ambiente) + '</span>' : '') + '</td><td>' + (m.origem === 'painel' ? 'Registro do controle' : 'Manual') + '</td><td class="nw">'
      + '<button type="button" class="btn" data-dacao="usar-marco" data-ts="' + esc(m.ts) + '">Comparar</button>' + (m.id ? ' <button type="button" class="btn" data-dacao="apagar-marco" data-id="' + m.id + '">Apagar</button>' : '') + '</td></tr>').join('') + '</table></div>' : '<p class="muted">Nenhum marcador nos últimos 90 dias.</p>';
    h += '<div class="dcampo" style="margin-top:14px"><label>Data e hora<input type="datetime-local" id="d-mts"></label><label>Controle (opcional)<select id="d-mcontrole"><option value="">–</option>' + C.controles.map(x => '<option value="' + x.id + '">' + x.id + ' · ' + esc(x.titulo.slice(0, 60)) + '</option>').join('') + '</select></label>'
      + '<label>Descrição<input id="d-mtitulo" maxlength="200" placeholder="O que foi aplicado e onde"></label><button type="button" class="btn" data-dacao="criar-marco">Criar marcador</button></div></div>';
    return h;
  }

  // ---------------------------------------------------------------- sensores e ajustes
  function ajustes() {
    const p = S.painel, ambientes = S.ambientes || [];
    if (!p) return '';
    const destino = location.origin + location.pathname.replace(/[^/]*$/, '') + 'api/dns/metrics';
    let h = '<div class="card mark" style="margin-bottom:16px"><h3>Ambientes e tokens</h3><p class="sub">Cada ambiente tem um token, usado por todos os seus sensores. O token só serve para enviar amostras: não lê dados nem altera nada no Mission Control. Ele aparece <b>uma única vez</b>, ao ser criado.</p>';
    if (S.token) {
      h += '<div class="dtoken"><b>Token do ambiente ' + esc(S.token.id) + '.</b> Copie agora: ele não será mostrado de novo.<pre class="code" style="margin:8px 0">' + esc(S.token.token) + '</pre>'
        + 'No sensor: <code>LS_DNS_AMBIENTE=' + esc(S.token.id) + '</code>, <code>LS_DNS_URL=' + esc(destino) + '</code> e o token no Secret (OpenShift) ou em <code>/etc/lateralshield/dns-sensor.token</code> (Linux). Veja ' + C.link('dns-intelligence/README.md', 'a instalação') + '.</div>';
    }
    h += ambientes.length ? '<div class="tw"><table class="t"><tr><th>Identificador</th><th>Descrição</th><th class="r">Sensores</th><th>Criado em</th><th></th></tr>' + ambientes.map(a => '<tr><td class="mono">' + esc(a.id) + '</td><td>' + esc(a.nome) + '</td><td class="r">' + num(a.sensores) + '</td><td class="nw">' + dataHora(a.criado_em) + '</td><td class="nw"><button type="button" class="btn" data-dacao="novo-token" data-id="' + esc(a.id) + '">Trocar o token</button> <button type="button" class="btn" data-dacao="apagar-ambiente" data-id="' + esc(a.id) + '">Excluir</button></td></tr>').join('') + '</table></div>' : '<p class="muted">Nenhum ambiente criado.</p>';
    h += '<div class="dcampo" style="margin-top:14px"><label>Identificador<input id="d-aid" maxlength="64" placeholder="producao"></label><label>Descrição<input id="d-anome" maxlength="200" placeholder="Clusters e servidores de produção"></label><button type="button" class="btn pri" data-dacao="criar-ambiente">Criar ambiente</button></div></div>';

    h += '<div class="card" style="margin-bottom:16px"><h3>Sensores</h3>';
    const rotulo = { ativo: ['aplicado', 'Ativo'], inativo: ['', 'Inativo'], falha: ['exposto', 'Falha de captura'] };
    h += p.sensores.length ? '<div class="tw"><table class="t"><tr><th>Ambiente</th><th>Cluster</th><th>Nó</th><th>Plataforma</th><th>Versão</th><th>Última amostra</th><th>Situação</th><th></th></tr>' + p.sensores.map(s => '<tr><td>' + esc(s.ambiente) + '</td><td>' + esc(s.cluster || '–') + '</td><td class="mono">' + esc(s.node) + '</td><td>' + esc(s.plataforma || '–') + '</td><td>' + esc(s.versao || '–') + '</td><td class="nw">' + dataHora(s.ultimo_em) + '</td><td>' + pill(rotulo[s.situacao][0], rotulo[s.situacao][1])
      + (s.situacao === 'falha' && s.ultimo_erro ? '<br><span class="muted">' + esc(s.ultimo_erro) + '</span>' : '') + (s.metodo !== 'psl' ? '<br><span class="muted">sem a lista de sufixos públicos</span>' : '') + '</td><td><button type="button" class="btn" data-dacao="apagar-sensor" data-id="' + s.id + '">Remover</button></td></tr>').join('') + '</table></div>'
      : '<p class="muted">Nenhum sensor enviou amostras' + (S.ambiente || S.cluster || S.node ? ' neste escopo' : '') + '.</p>';
    h += '<p class="muted" style="margin-top:8px">Um sensor fica inativo depois de ' + p.config.inativo_minutos + ' minutos sem amostras (ou três intervalos de coleta, o que for maior). "Remover" apaga o sensor e tudo o que ele enviou.</p></div>';

    const cfg = p.config;
    h += '<div class="card"><h3>Heurísticas e retenção</h3><p class="sub">Limites a partir dos quais um domínio recebe cada sinal. Valem para todos os ambientes e passam a valer na próxima consulta ao painel, inclusive para o histórico.</p><div class="dform">'
      + PARAMETROS.map(x => '<label>' + x[1] + '<input type="number" step="any" data-dcfg="' + x[0] + '" value="' + esc(cfg[x[0]]) + '"><small>' + x[2] + '</small></label>').join('') + '</div>'
      + '<div class="dcampo" style="margin-top:14px"><label>Lista de permitidos (um domínio por linha; vale também para os subdomínios)<textarea id="d-permitidos" rows="5" spellcheck="false">' + esc(cfg.permitidos.join('\n')) + '</textarea></label></div>'
      + '<div class="btns" style="margin-top:14px"><button type="button" class="btn pri" data-dacao="salvar-config">Salvar</button></div></div>';
    return h;
  }

  // ---------------------------------------------------------------- desenho e eventos
  const CORPO = { visao: visao, explorar: explorar, suspeitos: suspeitos, comparar: comparar, ajustes: ajustes };
  function pintar() {
    if (!raiz) return;
    let h = C.cabecalho('Detecção', 'DNS <em>Intelligence</em>', 'O que os sensores observaram nas consultas DNS dos ambientes: volume, domínios, quem consultou o quê e os padrões que merecem investigação. Observação passiva: nada é bloqueado.');
    if (C.modo() !== 'servidor') {
      raiz.innerHTML = h + '<div class="aviso"><b>Disponível só na instalação com servidor.</b> O DNS Intelligence recebe amostras dos sensores e precisa do banco de dados. Veja ' + C.link('dns-intelligence/README.md', 'dns-intelligence/README.md') + '.</div>';
      return;
    }
    h += barraDeFiltros(S.aba === 'visao' || S.aba === 'suspeitos' || S.aba === 'explorar');
    if (S.erro) h += '<div class="aviso"><b>Não foi possível carregar.</b> ' + esc(S.erro) + '</div>';
    const corpo = CORPO[S.aba]();
    h += corpo || (S.erro ? '' : '<div class="dvazio">Carregando…</div>');
    raiz.innerHTML = h;
  }
  function ir(aba, alvo) {
    S.aba = aba;
    if (alvo) {
      ['ambiente', 'cluster', 'node'].forEach(k => { if (alvo[k] != null) S[k] = alvo[k]; });
      Object.keys(S.exp).forEach(k => { if (alvo[k] != null) S.exp[k] = alvo[k]; });
    }
    pintar();
    carregar();
    window.scrollTo(0, 0);
  }
  async function acao(a, el) {
    try {
      if (a === 'atualizar') { await carregar(); return; }
      if (a === 'permitir' || a === 'bloquear') {
        const cfg = (await C.api('GET', 'dns/config')).config, d = el.dataset.dominio;
        const lista = a === 'permitir' ? cfg.permitidos.concat([d]) : cfg.permitidos.filter(x => x !== d);
        await C.api('PUT', 'dns/config', { permitidos: lista });
      }
      if (a === 'comparar') {
        const quando = raiz.querySelector('#d-quando').value, marco = raiz.querySelector('#d-marco').value;
        S.comp.horas = +raiz.querySelector('#d-horas').value;
        S.comp.ts = quando ? utc(new Date(quando)) : marco;
        if (!S.comp.ts) { alert('Escolha um marcador ou informe a data e a hora.'); return; }
      }
      if (a === 'usar-marco') { S.comp.ts = el.dataset.ts; S.comparar = null; }
      if (a === 'criar-marco') {
        const quando = raiz.querySelector('#d-mts').value;
        if (!quando) { alert('Informe a data e a hora do marcador.'); return; }
        await C.api('POST', 'dns/marcos', { ts: utc(new Date(quando)), titulo: raiz.querySelector('#d-mtitulo').value, controle: raiz.querySelector('#d-mcontrole').value, ambiente: S.ambiente });
      }
      if (a === 'apagar-marco') await C.api('DELETE', 'dns/marcos/' + el.dataset.id);
      if (a === 'criar-ambiente') S.token = await C.api('POST', 'dns/ambientes', { id: raiz.querySelector('#d-aid').value.trim(), nome: raiz.querySelector('#d-anome').value.trim() });
      if (a === 'novo-token') {
        if (!confirm('Trocar o token do ambiente ' + el.dataset.id + '? Os sensores deixam de enviar até receberem o novo token.')) return;
        S.token = await C.api('POST', 'dns/ambientes/' + encodeURIComponent(el.dataset.id) + '/token', {});
      }
      if (a === 'apagar-ambiente') {
        if (!confirm('Excluir o ambiente ' + el.dataset.id + ', os seus sensores e tudo o que eles enviaram? Não há como desfazer.')) return;
        await C.api('DELETE', 'dns/ambientes/' + encodeURIComponent(el.dataset.id));
        S.token = null;
      }
      if (a === 'apagar-sensor') {
        if (!confirm('Remover este sensor e tudo o que ele enviou? Se ele ainda estiver instalado, volta a aparecer na próxima amostra.')) return;
        await C.api('DELETE', 'dns/sensores/' + el.dataset.id);
      }
      if (a === 'salvar-config') {
        const cfg = { permitidos: raiz.querySelector('#d-permitidos').value.split(/[\s,;]+/).filter(Boolean) };
        raiz.querySelectorAll('[data-dcfg]').forEach(i => { cfg[i.dataset.dcfg] = i.value; });
        await C.api('PUT', 'dns/config', cfg);
      }
      await carregar();
    } catch (e) { alert(e.message || 'A operação falhou.'); }
  }
  function ligar() {
    raiz.addEventListener('click', ev => {
      const t = ev.target;
      const aba = t.closest('[data-daba]');
      if (aba) { ev.preventDefault(); ir(aba.dataset.daba); return; }
      const janela = t.closest('[data-djanela]');
      if (janela) { S.janela = janela.dataset.djanela; pintar(); carregar(); return; }
      const rank = t.closest('[data-drank]');
      if (rank) { S.rank = rank.dataset.drank; pintar(); return; }
      const tirar = t.closest('[data-dtirar]');
      if (tirar) {
        const k = tirar.dataset.dtirar;
        if (k === 'tudo') { S.ambiente = S.cluster = S.node = ''; Object.keys(S.exp).forEach(x => { S.exp[x] = ''; }); }
        else if (k in S.exp) S.exp[k] = ''; else S[k] = '';
        carregar(); return;
      }
      const direto = t.closest('[data-dir]');
      if (direto) { ev.preventDefault(); Object.keys(S.exp).forEach(x => { S.exp[x] = ''; }); ir('explorar', JSON.parse(direto.dataset.dir)); return; }
      const ac = t.closest('[data-dacao]');
      if (ac) { acao(ac.dataset.dacao, ac); return; }
      const linha = t.closest('tr[data-d]');
      if (linha) {
        // No ranking, a linha abre o explorador já filtrado; dentro dele, soma um nível ao caminho atual.
        if (!linha.dataset.soma) Object.keys(S.exp).forEach(x => { S.exp[x] = ''; });
        ir('explorar', JSON.parse(linha.dataset.d));
      }
    });
    raiz.addEventListener('change', ev => {
      const sel = ev.target.closest('[data-dsel]');
      if (sel) { S[sel.dataset.dsel] = sel.value; carregar(); }
    });
  }

  window.LS_DNS = {
    desenhar: function (ctx) {
      C = ctx;
      estilo();
      if (raiz !== ctx.el) { raiz = ctx.el; ligar(); }
      pintar();
      if (ctx.modo() === 'servidor') { carregar(); agendar(); }
    }
  };
})();
