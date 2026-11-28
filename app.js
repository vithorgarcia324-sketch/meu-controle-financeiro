// ===== USUÁRIOS =====
const USUARIOS = {
  'vithor.g': {
    senha: '240722',
    nome: 'Vithor',
  },
  'riquelme.superman': {
    senha: 'Rolf123',
    nome: 'Riquelme',
  },
};

// Comparação case-insensitive no usuário, senha case-sensitive
function encontrarUsuario(usuario, senha) {
  const chave = usuario.trim().toLowerCase();
  const u = USUARIOS[chave];
  if (!u) return null;
  if (u.senha !== senha) return null;
  return { chave, ...u };
}

// ===== SESSÃO =====
const CHAVE_SESSAO = 'financas_sessao';

function salvarSessao(chaveUsuario) {
  localStorage.setItem(CHAVE_SESSAO, chaveUsuario);
}

function carregarSessao() {
  const chave = localStorage.getItem(CHAVE_SESSAO);
  if (!chave || !USUARIOS[chave]) return null;
  return { chave, ...USUARIOS[chave] };
}

function encerrarSessao() {
  localStorage.removeItem(CHAVE_SESSAO);
}

// ===== ESTADO =====
let usuarioAtual = null;
let lancamentos = [];
let saldoManual = 0;

// Chaves por usuário
function chaveLancamentos() {
  return `financas_lancamentos__${usuarioAtual.chave}`;
}
function chaveSaldo() {
  return `financas_saldo__${usuarioAtual.chave}`;
}

// ===== PERSISTÊNCIA =====
function carregarLancamentos() {
  try {
    return JSON.parse(localStorage.getItem(chaveLancamentos())) || [];
  } catch {
    return [];
  }
}

function carregarSaldo() {
  const v = parseFloat(localStorage.getItem(chaveSaldo()));
  return isNaN(v) ? 0 : v;
}

function salvarTudo() {
  localStorage.setItem(chaveLancamentos(), JSON.stringify(lancamentos));
  localStorage.setItem(chaveSaldo(), saldoManual.toString());
}

// ===== UTILIDADES =====
function formatarReal(valor) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarData(iso) {
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

function hoje() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function diasAte(dataISO) {
  const [ano, mes, dia] = dataISO.split('-').map(Number);
  const alvo = new Date(ano, mes - 1, dia);
  alvo.setHours(0, 0, 0, 0);
  const diff = alvo.getTime() - hoje().getTime();
  return Math.round(diff / (1000 * 60 * 60 * 24));
}

function escapar(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

// ===== CÁLCULOS =====
function calcularSaldos() {
  const concluidos = lancamentos.filter(l => l.concluido);
  const pendentes = lancamentos.filter(l => !l.concluido);

  const totalEntradasConc = concluidos
    .filter(l => l.tipo === 'entrada')
    .reduce((s, l) => s + l.valor, 0);

  const totalSaidasConc = concluidos
    .filter(l => l.tipo === 'saida')
    .reduce((s, l) => s + l.valor, 0);

  const saldoAtual = saldoManual + totalEntradasConc - totalSaidasConc;

  const totalEntradasPend = pendentes
    .filter(l => l.tipo === 'entrada')
    .reduce((s, l) => s + l.valor, 0);

  const totalSaidasPend = pendentes
    .filter(l => l.tipo === 'saida')
    .reduce((s, l) => s + l.valor, 0);

  const pendenteLiquido = totalEntradasPend - totalSaidasPend;
  const saldoPrevisto = saldoAtual + pendenteLiquido;

  return {
    saldoAtual,
    totalEntradasPend,
    totalSaidasPend,
    pendenteLiquido,
    saldoPrevisto,
  };
}

// ===== RENDER RESUMO =====
function renderResumo() {
  const r = calcularSaldos();

  document.getElementById('saldoAtual').textContent = formatarReal(r.saldoAtual);
  document.getElementById('saldoAtual').style.color =
    r.saldoAtual >= 0 ? 'var(--azul)' : 'var(--vermelho)';

  const elPend = document.getElementById('totalPendente');
  elPend.textContent = formatarReal(r.pendenteLiquido);
  elPend.style.color = r.pendenteLiquido >= 0 ? 'var(--amarelo)' : 'var(--laranja)';

  document.getElementById('detalhePendente').textContent =
    `+${formatarReal(r.totalEntradasPend)} / -${formatarReal(r.totalSaidasPend)}`;

  const elPrev = document.getElementById('saldoPrevisto');
  elPrev.textContent = formatarReal(r.saldoPrevisto);

  const cardPrev = document.getElementById('cardPrevisto');
  const alerta = document.getElementById('alertaPrevisto');

  if (r.saldoPrevisto < 0) {
    cardPrev.classList.add('negativo');
    alerta.textContent = '🚨 Atenção: previsão negativa!';
    alerta.style.color = 'var(--vermelho)';
  } else {
    cardPrev.classList.remove('negativo');
    alerta.textContent = '✅ Tudo certo na previsão';
    alerta.style.color = 'var(--verde)';
  }
}

// ===== RENDER LISTAS =====
function renderPendentes() {
  const container = document.getElementById('listaPendentes');
  const pendentes = lancamentos
    .filter(l => !l.concluido)
    .sort((a, b) => a.data.localeCompare(b.data));

  if (pendentes.length === 0) {
    container.innerHTML = '<p class="vazio">Nenhuma conta pendente 🎉</p>';
    return;
  }

  container.innerHTML = pendentes.map(l => itemHTML(l, true)).join('');
  ligarBotoes(container);
}

function renderConcluidos() {
  const container = document.getElementById('listaConcluidos');
  const concluidos = lancamentos
    .filter(l => l.concluido)
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 50);

  if (concluidos.length === 0) {
    container.innerHTML = '<p class="vazio">Nenhum lançamento concluído ainda.</p>';
    return;
  }

  container.innerHTML = concluidos.map(l => itemHTML(l, false)).join('');
  ligarBotoes(container);
}

function itemHTML(l, ehPendente) {
  const positivo = l.tipo === 'entrada';
  const sinal = positivo ? '+' : '-';
  const classeValor = positivo ? 'positivo' : 'negativo';

  let classeExtra = '';
  let tagVencimento = '';

  if (ehPendente) {
    const dias = diasAte(l.data);
    if (dias < 0) {
      classeExtra = 'pendente-atrasado';
      tagVencimento = `<span class="tag atrasado">⏰ Atrasado ${Math.abs(dias)}d</span>`;
    } else if (dias === 0) {
      classeExtra = 'pendente-proximo';
      tagVencimento = `<span class="tag alerta">🔥 Vence hoje</span>`;
    } else if (dias === 1) {
      classeExtra = 'pendente-proximo';
      tagVencimento = `<span class="tag alerta">⚠️ Vence amanhã</span>`;
    } else if (dias <= 3) {
      classeExtra = 'pendente-proximo';
      tagVencimento = `<span class="tag alerta">⚠️ Vence em ${dias}d</span>`;
    }
  } else {
    tagVencimento = `<span class="tag ok">✅ Concluído</span>`;
  }

  const botaoConcluir = ehPendente
    ? `<button class="btn-acao concluir" data-acao="concluir" data-id="${l.id}" title="Marcar como concluído">✅</button>`
    : `<button class="btn-acao" data-acao="reabrir" data-id="${l.id}" title="Reabrir">↩️</button>`;

  return `
    <div class="lancamento ${classeExtra}">
      <div class="lancamento-info">
        <span class="lancamento-desc">${escapar(l.descricao)}</span>
        <span class="lancamento-meta">
          <span class="tag">${escapar(l.categoria)}</span>
          <span>${formatarData(l.data)}</span>
          ${tagVencimento}
        </span>
      </div>
      <span class="lancamento-valor ${classeValor}">
        ${sinal} ${formatarReal(l.valor)}
      </span>
      <div class="lancamento-acoes">
        ${botaoConcluir}
        <button class="btn-acao excluir" data-acao="excluir" data-id="${l.id}" title="Excluir">🗑️</button>
      </div>
    </div>
  `;
}

function ligarBotoes(container) {
  container.querySelectorAll('.btn-acao').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const acao = btn.dataset.acao;
      if (acao === 'concluir') concluirLancamento(id);
      else if (acao === 'reabrir') reabrirLancamento(id);
      else if (acao === 'excluir') excluirLancamento(id);
    });
  });
}

// ===== AÇÕES =====
function adicionarLancamento(e) {
  e.preventDefault();

  const tipo = document.getElementById('tipo').value;
  const descricao = document.getElementById('descricao').value.trim();
  const valor = parseFloat(document.getElementById('valor').value);
  const data = document.getElementById('data').value;
  const categoria = document.getElementById('categoria').value;
  const concluido = document.getElementById('concluido').checked;

  if (!descricao || isNaN(valor) || valor <= 0 || !data) {
    alert('Preencha todos os campos corretamente.');
    return;
  }

  lancamentos.push({
    id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
    tipo,
    descricao,
    valor,
    data,
    categoria,
    concluido,
  });

  salvarTudo();
  e.target.reset();
  document.getElementById('data').value = new Date().toISOString().split('T')[0];
  renderTudo();
}

function concluirLancamento(id) {
  const l = lancamentos.find(x => x.id === id);
  if (!l) return;
  l.concluido = true;
  salvarTudo();
  renderTudo();
}

function reabrirLancamento(id) {
  const l = lancamentos.find(x => x.id === id);
  if (!l) return;
  if (!confirm('Reabrir este lançamento? Ele voltará para os pendentes e o saldo atual será recalculado.')) return;
  l.concluido = false;
  salvarTudo();
  renderTudo();
}

function excluirLancamento(id) {
  if (!confirm('Excluir este lançamento?')) return;
  lancamentos = lancamentos.filter(l => l.id !== id);
  salvarTudo();
  renderTudo();
}

// ===== MODAL SALDO =====
function abrirModalSaldo() {
  document.getElementById('inputSaldoAtual').value = saldoManual.toFixed(2);
  document.getElementById('modalSaldo').classList.add('ativo');
}

function fecharModalSaldo() {
  document.getElementById('modalSaldo').classList.remove('ativo');
}

function salvarSaldoManual() {
  const v = parseFloat(document.getElementById('inputSaldoAtual').value);
  if (isNaN(v)) {
    alert('Digite um valor válido.');
    return;
  }
  saldoManual = v;
  salvarTudo();
  fecharModalSaldo();
  renderTudo();
}

// ===== RENDER GERAL =====
function renderTudo() {
  renderResumo();
  renderPendentes();
  renderConcluidos();
}

// ===== LOGIN =====
function fazerLogin(e) {
  e.preventDefault();

  const usuarioDigitado = document.getElementById('loginUsuario').value;
  const senhaDigitada = document.getElementById('loginSenha').value;
  const erroEl = document.getElementById('loginErro');

  const u = encontrarUsuario(usuarioDigitado, senhaDigitada);

  if (!u) {
    erroEl.textContent = '❌ Usuário ou senha incorretos.';
    return;
  }

  erroEl.textContent = '';
  salvarSessao(u.chave);
  entrarNoApp(u);
}

function entrarNoApp(u) {
  usuarioAtual = u;

  // carrega dados deste usuário
  lancamentos = carregarLancamentos();
  saldoManual = carregarSaldo();

  // mostra nome no topo
  document.getElementById('nomeUsuario').textContent = u.nome;

  // mostra app, esconde login
  document.getElementById('telaLogin').style.display = 'none';
  document.getElementById('app').style.display = 'block';

  // data padrão
  document.getElementById('data').value = new Date().toISOString().split('T')[0];

  renderTudo();
}

function sair() {
  if (!confirm('Deseja sair?')) return;

  encerrarSessao();

  usuarioAtual = null;
  lancamentos = [];
  saldoManual = 0;

  document.getElementById('app').style.display = 'none';
  document.getElementById('telaLogin').style.display = 'flex';
  document.getElementById('formLogin').reset();
  document.getElementById('loginErro').textContent = '';
}

// ===== INIT =====
function init() {
  document.getElementById('formLogin').addEventListener('submit', fazerLogin);
  document.getElementById('formLancamento').addEventListener('submit', adicionarLancamento);
  document.getElementById('btnAjustarSaldo').addEventListener('click', abrirModalSaldo);
  document.getElementById('btnCancelarSaldo').addEventListener('click', fecharModalSaldo);
  document.getElementById('btnSalvarSaldo').addEventListener('click', salvarSaldoManual);
  document.getElementById('btnSair').addEventListener('click', sair);

  document.getElementById('modalSaldo').addEventListener('click', (e) => {
    if (e.target.id === 'modalSaldo') fecharModalSaldo();
  });

  // Se já tem sessão salva, entra direto
  const sessao = carregarSessao();
  if (sessao) {
    entrarNoApp(sessao);
  } else {
    document.getElementById('telaLogin').style.display = 'flex';
    document.getElementById('app').style.display = 'none';
  }
}

init();
