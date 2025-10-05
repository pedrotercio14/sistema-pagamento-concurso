// IMPORTAÇÕES DO FIREBASE
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { 
    getFirestore, 
    collection, 
    addDoc, 
    getDocs, 
    updateDoc, 
    deleteDoc, 
    doc
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// ============================================
// CONFIGURAÇÃO DO FIREBASE
// ⚠️ SUBSTITUA COM SUAS CREDENCIAIS!
// ============================================
const firebaseConfig = {
  apiKey: "AIzaSyBBpZeZIGTHfJxoUVcK1Kum3IRZbDUIa4k",
  authDomain: "concurso-unificado-2025.firebaseapp.com",
  projectId: "concurso-unificado-2025",
  storageBucket: "concurso-unificado-2025.firebasestorage.app",
  messagingSenderId: "711844849577",
  appId: "1:711844849577:web:80c35a0afbefd90fff86b8"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ============================================
// CREDENCIAIS DO ADMINISTRADOR
// ⚠️ ALTERE PARA MAIOR SEGURANÇA!
// ============================================
const ADMIN_USER = 'admin';
const ADMIN_PASSWORD = 'admin2025@#$%';

// VARIÁVEIS GLOBAIS
let colaboradores = [];
let pagamentos = [];
let pendentes = [];
let usuarioLogado = null;

// FUNÇÕES DE NAVEGAÇÃO
window.selectMode = function(mode) {
    document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
    event.target.closest('.mode-btn').classList.add('active');
    
    if (mode === 'admin') {
        document.getElementById('adminLoginForm').style.display = 'block';
        document.getElementById('colaboradorLoginForm').style.display = 'none';
    } else {
        document.getElementById('adminLoginForm').style.display = 'none';
        document.getElementById('colaboradorLoginForm').style.display = 'block';
    }
};

window.fazerLogin = function() {
    const user = document.getElementById('adminUser').value;
    const password = document.getElementById('adminPassword').value;

    if (user === ADMIN_USER && password === ADMIN_PASSWORD) {
        usuarioLogado = user;
        document.getElementById('loginScreen').classList.remove('active');
        document.getElementById('adminScreen').classList.add('active');
        carregarDados();
    } else {
        alert('❌ Usuário ou senha incorretos!');
    }
};

window.fazerLogout = function() {
    if (confirm('Deseja realmente sair do sistema?')) {
        usuarioLogado = null;
        document.getElementById('adminScreen').classList.remove('active');
        document.getElementById('loginScreen').classList.add('active');
        document.getElementById('adminPassword').value = '';
    }
};

window.irParaCadastro = function() {
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('cadastroScreen').classList.add('active');
};

window.voltarLogin = function() {
    document.getElementById('cadastroScreen').classList.remove('active');
    document.getElementById('loginScreen').classList.add('active');
    document.getElementById('formAutoCadastro').reset();
};

window.showTab = function(tabName) {
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.getElementById(tabName).classList.add('active');
    event.target.classList.add('active');

    if (tabName === 'dashboard') atualizarDashboard();
    if (tabName === 'pendentes') atualizarListaPendentes();
    if (tabName === 'relatorio') gerarRelatorio();
};

// AUTO CADASTRO DO COLABORADOR
document.getElementById('formAutoCadastro').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const cadastro = {
        nome: document.getElementById('nomeAuto').value.trim(),
        cpf: document.getElementById('cpfAuto').value.trim(),
        funcao: document.getElementById('funcaoAuto').value,
        pix: document.getElementById('pixAuto').value.trim(),
        tipoPix: document.getElementById('tipoPixAuto').value,
        whatsapp: document.getElementById('whatsappAuto').value.trim(),
        status: 'pendente',
        dataCadastro: new Date().toISOString()
    };

    try {
        await addDoc(collection(db, 'cadastrosPendentes'), cadastro);
        alert('✅ Cadastro enviado com sucesso!\n\nAguarde a aprovação do coordenador.');
        voltarLogin();
    } catch (error) {
        console.error('Erro:', error);
        alert('❌ Erro ao enviar cadastro: ' + error.message);
    }
});

// APROVAR CADASTRO
window.aprovarCadastro = async function(id) {
    const valorDia = prompt('💰 Digite o valor por dia de trabalho (R$):');
    
    if (!valorDia) return;
    
    const valorNumerico = parseFloat(valorDia.replace(',', '.'));
    
    if (isNaN(valorNumerico) || valorNumerico <= 0) {
        alert('❌ Valor inválido!');
        return;
    }

    try {
        const pendente = pendentes.find(p => p.id === id);
        
        await addDoc(collection(db, 'colaboradores'), {
            nome: pendente.nome,
            cpf: pendente.cpf,
            funcao: pendente.funcao,
            pix: pendente.pix,
            tipoPix: pendente.tipoPix,
            whatsapp: pendente.whatsapp,
            valorDia: valorNumerico,
            ativo: true,
            dataAprovacao: new Date().toISOString()
        });

        await deleteDoc(doc(db, 'cadastrosPendentes', id));
        
        alert(`✅ Cadastro aprovado!\n\n${pendente.nome}\nValor: R$ ${valorNumerico.toFixed(2)}/dia`);
        await carregarDados();
    } catch (error) {
        console.error('Erro:', error);
        alert('❌ Erro ao aprovar: ' + error.message);
    }
};
window.rejeitarCadastro = async function(id) {
    const pendente = pendentes.find(p => p.id === id);
    
    if (confirm(`❌ Rejeitar cadastro de ${pendente.nome}?`)) {
        try {
            await deleteDoc(doc(db, 'cadastrosPendentes', id));
            alert('🗑️ Cadastro rejeitado.');
            await carregarDados();
        } catch (error) {
            alert('❌ Erro: ' + error.message);
        }
    }
};

// CARREGAR DADOS
async function carregarDados() {
    try {
        const pendentesSnapshot = await getDocs(collection(db, 'cadastrosPendentes'));
        pendentes = pendentesSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        const colabSnapshot = await getDocs(collection(db, 'colaboradores'));
        colaboradores = colabSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        const pagSnapshot = await getDocs(collection(db, 'pagamentos'));
        pagamentos = pagSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        atualizarTudo();
    } catch (error) {
        console.error('Erro:', error);
        alert('❌ Erro ao carregar dados. Verifique configuração do Firebase.');
    }
}

// REGISTRAR PAGAMENTO
document.getElementById('formPagamento').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const colaboradorId = document.getElementById('colaboradorPagamento').value;
    const colaborador = colaboradores.find(c => c.id === colaboradorId);
    const diasTrabalhados = parseFloat(document.getElementById('diasTrabalhados').value);
    
    const pagamento = {
        colaboradorId: colaboradorId,
        colaboradorNome: colaborador.nome,
        colaboradorPix: colaborador.pix,
        tipoPix: colaborador.tipoPix,
        data: document.getElementById('dataPagamento').value,
        diasTrabalhados: diasTrabalhados,
        valorDia: colaborador.valorDia,
        valorTotal: diasTrabalhados * colaborador.valorDia,
        observacoes: document.getElementById('observacoes').value.trim(),
        status: 'pendente',
        dataRegistro: new Date().toISOString()
    };

    try {
        await addDoc(collection(db, 'pagamentos'), pagamento);
        alert(`✅ Pagamento registrado!\n\n${colaborador.nome}\nValor: R$ ${pagamento.valorTotal.toFixed(2)}`);
        document.getElementById('formPagamento').reset();
        await carregarDados();
    } catch (error) {
        alert('❌ Erro: ' + error.message);
    }
});

// MARCAR COMO PAGO
window.marcarComoPago = async function(pagamentoId) {
    const pagamento = pagamentos.find(p => p.id === pagamentoId);
    
    if (confirm(`💰 Confirmar pagamento?\n\n${pagamento.colaboradorNome}\nR$ ${pagamento.valorTotal.toFixed(2)}`)) {
        try {
            await updateDoc(doc(db, 'pagamentos', pagamentoId), {
                status: 'pago',
                dataPagamento: new Date().toISOString()
            });
            alert('✅ Pagamento confirmado!');
            await carregarDados();
        } catch (error) {
            alert('❌ Erro: ' + error.message);
        }
    }
};

// ATUALIZAR INTERFACE
function atualizarTudo() {
    atualizarDashboard();
    atualizarListaPendentes();
    atualizarListaColaboradores();
    atualizarSelectColaboradores();
    atualizarListaPagamentos();
}

function atualizarDashboard() {
    document.getElementById('totalPendentes').textContent = pendentes.length;
    document.getElementById('totalColaboradores').textContent = colaboradores.filter(c => c.ativo).length;
    
    const valorPendente = pagamentos.filter(p => p.status === 'pendente').reduce((sum, p) => sum + p.valorTotal, 0);
    const valorPago = pagamentos.filter(p => p.status === 'pago').reduce((sum, p) => sum + p.valorTotal, 0);
    
    document.getElementById('pagamentosPendentes').textContent = `R$ ${valorPendente.toFixed(2)}`;
    document.getElementById('pagamentosRealizados').textContent = `R$ ${valorPago.toFixed(2)}`;

    let resumoHtml = '<div style="display: grid; gap: 15px;">';
    
    if (pendentes.length > 0) {
        resumoHtml += `
            <div style="padding: 15px; background: #fff3cd; border-radius: 8px;">
                <strong>⚠️ ${pendentes.length} cadastro(s) aguardando aprovação</strong>
            </div>
        `;
    }

    if (colaboradores.length > 0) {
        resumoHtml += `
            <div style="padding: 15px; background: #d4edda; border-radius: 8px;">
                <strong>✅ ${colaboradores.length} colaborador(es) aprovado(s)</strong>
            </div>
        `;
    }

    if (pagamentos.filter(p => p.status === 'pendente').length > 0) {
        resumoHtml += `
            <div style="padding: 15px; background: #d1ecf1; border-radius: 8px;">
                <strong>💰 ${pagamentos.filter(p => p.status === 'pendente').length} pagamento(s) pendente(s)</strong>
            </div>
        `;
    }

    resumoHtml += '</div>';
    document.getElementById('resumoDashboard').innerHTML = resumoHtml;
}

function atualizarListaPendentes() {
    if (pendentes.length === 0) {
        document.getElementById('listaPendentes').innerHTML = '<p style="text-align: center; padding: 40px; color: #666;">Nenhum cadastro pendente</p>';
        return;
    }

    const html = pendentes.map(p => `
        <div style="border: 2px solid #e0e0e0; border-radius: 10px; padding: 20px; margin-bottom: 15px;">
            <h3 style="color: #667eea; margin-bottom: 15px;">${p.nome}</h3>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-bottom: 15px;">
                <p><strong>CPF:</strong> ${p.cpf}</p>
                <p><strong>Função:</strong> ${p.funcao}</p>
                <p><strong>WhatsApp:</strong> ${p.whatsapp}</p>
                <p><strong>PIX:</strong> ${p.pix}</p>
                <p><strong>Tipo PIX:</strong> ${p.tipoPix}</p>
            </div>
            <div class="action-buttons">
                <button class="btn btn-success btn-small" onclick="aprovarCadastro('${p.id}')">✓ Aprovar</button>
                <button class="btn btn-danger btn-small" onclick="rejeitarCadastro('${p.id}')">✗ Rejeitar</button>
            </div>
        </div>
    `).join('');

    document.getElementById('listaPendentes').innerHTML = html;
}

function atualizarListaColaboradores() {
    if (colaboradores.length === 0) {
        document.getElementById('listaColaboradores').innerHTML = '<p style="text-align: center; padding: 40px; color: #666;">Nenhum colaborador aprovado</p>';
        return;
    }

    const html = colaboradores.map(c => `
        <tr>
            <td>${c.nome}</td>
            <td>${c.cpf}</td>
            <td>${c.funcao}</td>
            <td>R$ ${c.valorDia.toFixed(2)}</td>
            <td>${c.pix}<br><small>(${c.tipoPix})</small></td>
            <td>${c.whatsapp}</td>
            <td><span class="badge ${c.ativo ? 'badge-success' : 'badge-warning'}">${c.ativo ? 'Ativo' : 'Inativo'}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="btn-icon btn-edit" onclick="abrirModalEditar('${c.id}')" title="Editar">
                        ✏️
                    </button>
                    <button class="btn-icon btn-delete" onclick="excluirColaborador('${c.id}')" title="Excluir">
                        🗑️
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    document.getElementById('listaColaboradores').innerHTML = `
        <div style="overflow-x: auto;">
            <table>
                <thead>
                    <tr>
                        <th>Nome</th>
                        <th>CPF</th>
                        <th>Função</th>
                        <th>Valor/Dia</th>
                        <th>PIX</th>
                        <th>WhatsApp</th>
                        <th>Status</th>
                        <th>Ações</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>
    `;
}

function atualizarSelectColaboradores() {
    const options = colaboradores.filter(c => c.ativo).map(c => 
        `<option value="${c.id}">${c.nome} - ${c.funcao}</option>`
    ).join('');
    
    document.getElementById('colaboradorPagamento').innerHTML = 
        '<option value="">Selecione...</option>' + options;
}

function atualizarListaPagamentos() {
    if (pagamentos.length === 0) {
        document.getElementById('listaPagamentos').innerHTML = '<p style="text-align: center; padding: 40px; color: #666;">Nenhum pagamento registrado</p>';
        return;
    }

    const html = pagamentos.map(p => `
        <tr>
            <td>${p.colaboradorNome}</td>
            <td>${new Date(p.data).toLocaleDateString('pt-BR')}</td>
            <td>${p.diasTrabalhados}</td>
            <td>R$ ${p.valorTotal.toFixed(2)}</td>
            <td>${p.colaboradorPix}<br><small>(${p.tipoPix})</small></td>
            <td><span class="badge ${p.status === 'pago' ? 'badge-success' : 'badge-warning'}">${p.status === 'pago' ? 'Pago' : 'Pendente'}</span></td>
            <td>
                ${p.status === 'pendente' ? `<button class="btn btn-success btn-small" onclick="marcarComoPago('${p.id}')">Pagar</button>` : '-'}
            </td>
        </tr>
    `).join('');

    document.getElementById('listaPagamentos').innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Colaborador</th>
                    <th>Data</th>
                    <th>Dias</th>
                    <th>Valor</th>
                    <th>PIX</th>
                    <th>Status</th>
                    <th>Ação</th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>
    `;
}

function gerarRelatorio() {
    if (colaboradores.length === 0) {
        document.getElementById('relatorioDetalhado').innerHTML = '<p style="text-align: center; padding: 40px; color: #666;">Nenhum dado disponível</p>';
        return;
    }

    const relatorio = colaboradores.map(c => {
        const pagamentosColab = pagamentos.filter(p => p.colaboradorId === c.id);
        const totalDias = pagamentosColab.reduce((sum, p) => sum + p.diasTrabalhados, 0);
        const totalPago = pagamentosColab.filter(p => p.status === 'pago').reduce((sum, p) => sum + p.valorTotal, 0);
        const totalPendente = pagamentosColab.filter(p => p.status === 'pendente').reduce((sum, p) => sum + p.valorTotal, 0);

        return `
            <div style="background: #f8f9fa; padding: 20px; border-radius: 10px; margin-bottom: 20px;">
                <h3 style="color: #667eea; margin-bottom: 15px;">${c.nome}</h3>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px;">
                    <p><strong>Função:</strong> ${c.funcao}</p>
                    <p><strong>CPF:</strong> ${c.cpf}</p>
                    <p><strong>PIX:</strong> ${c.pix} (${c.tipoPix})</p>
                    <p><strong>Dias Trabalhados:</strong> ${totalDias}</p>
                    <p><strong>Total Pago:</strong> R$ ${totalPago.toFixed(2)}</p>
                    <p><strong>Total Pendente:</strong> R$ ${totalPendente.toFixed(2)}</p>
                </div>
            </div>
        `;
    }).join('');

    document.getElementById('relatorioDetalhado').innerHTML = relatorio;
}


// ============================================
// EDITAR E EXCLUIR COLABORADOR
// ============================================

// Abrir modal de edição
window.abrirModalEditar = function(colaboradorId) {
    const colaborador = colaboradores.find(c => c.id === colaboradorId);
    
    if (!colaborador) {
        alert('❌ Colaborador não encontrado!');
        return;
    }

    // Preencher formulário
    document.getElementById('editColaboradorId').value = colaborador.id;
    document.getElementById('editNome').value = colaborador.nome;
    document.getElementById('editCPF').value = colaborador.cpf;
    document.getElementById('editFuncao').value = colaborador.funcao;
    document.getElementById('editPix').value = colaborador.pix;
    document.getElementById('editTipoPix').value = colaborador.tipoPix;
    document.getElementById('editWhatsapp').value = colaborador.whatsapp;
    document.getElementById('editValorDia').value = colaborador.valorDia;
    document.getElementById('editAtivo').value = colaborador.ativo.toString();

    // Mostrar modal
    document.getElementById('modalEditarColaborador').classList.add('active');
};

// Fechar modal
window.fecharModalEditar = function() {
    document.getElementById('modalEditarColaborador').classList.remove('active');
    document.getElementById('formEditarColaborador').reset();
};

// Salvar edição
document.getElementById('formEditarColaborador').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const colaboradorId = document.getElementById('editColaboradorId').value;
    
    const dadosAtualizados = {
        nome: document.getElementById('editNome').value.trim(),
        cpf: document.getElementById('editCPF').value.trim(),
        funcao: document.getElementById('editFuncao').value,
        pix: document.getElementById('editPix').value.trim(),
        tipoPix: document.getElementById('editTipoPix').value,
        whatsapp: document.getElementById('editWhatsapp').value.trim(),
        valorDia: parseFloat(document.getElementById('editValorDia').value),
        ativo: document.getElementById('editAtivo').value === 'true',
        dataUltimaEdicao: new Date().toISOString()
    };

    try {
        await updateDoc(doc(db, 'colaboradores', colaboradorId), dadosAtualizados);
        
        alert('✅ Colaborador atualizado com sucesso!');
        fecharModalEditar();
        await carregarDados();
    } catch (error) {
        console.error('Erro ao atualizar:', error);
        alert('❌ Erro ao atualizar colaborador: ' + error.message);
    }
});

// Excluir colaborador
// Excluir colaborador E TODOS OS SEUS PAGAMENTOS
window.excluirColaborador = async function(colaboradorId) {
    const colaborador = colaboradores.find(c => c.id === colaboradorId);
    
    if (!colaborador) {
        alert('❌ Colaborador não encontrado!');
        return;
    }
    
    // Buscar todos os pagamentos do colaborador
    const pagamentosColab = pagamentos.filter(p => p.colaboradorId === colaboradorId);
    
    let mensagemConfirmacao = `🗑️ EXCLUIR COLABORADOR\n\n`;
    mensagemConfirmacao += `Nome: ${colaborador.nome}\n`;
    mensagemConfirmacao += `CPF: ${colaborador.cpf}\n`;
    mensagemConfirmacao += `Função: ${colaborador.funcao}\n\n`;
    
    if (pagamentosColab.length > 0) {
        const totalPago = pagamentosColab.filter(p => p.status === 'pago').reduce((sum, p) => sum + p.valorTotal, 0);
        const totalPendente = pagamentosColab.filter(p => p.status === 'pendente').reduce((sum, p) => sum + p.valorTotal, 0);
        const totalGeral = totalPago + totalPendente;
        
        mensagemConfirmacao += `⚠️ ATENÇÃO:\n`;
        mensagemConfirmacao += `Este colaborador possui ${pagamentosColab.length} pagamento(s):\n`;
        mensagemConfirmacao += `• Pago: R$ ${totalPago.toFixed(2)}\n`;
        mensagemConfirmacao += `• Pendente: R$ ${totalPendente.toFixed(2)}\n`;
        mensagemConfirmacao += `• Total: R$ ${totalGeral.toFixed(2)}\n\n`;
        mensagemConfirmacao += `🗑️ TODOS OS PAGAMENTOS SERÃO EXCLUÍDOS PERMANENTEMENTE!\n\n`;
    }
    
    mensagemConfirmacao += `❌ Esta ação NÃO pode ser desfeita!\n\n`;
    mensagemConfirmacao += `Deseja continuar?`;
    
    if (confirm(mensagemConfirmacao)) {
        try {
            // Excluir todos os pagamentos do colaborador
            const deletePromises = [];
            
            for (const pagamento of pagamentosColab) {
                deletePromises.push(deleteDoc(doc(db, 'pagamentos', pagamento.id)));
            }
            
            // Aguardar exclusão de todos os pagamentos
            await Promise.all(deletePromises);
            
            // Excluir o colaborador
            await deleteDoc(doc(db, 'colaboradores', colaboradorId));
            
            alert(`✅ Colaborador excluído com sucesso!\n\n` +
                  `• Colaborador removido\n` +
                  `• ${pagamentosColab.length} pagamento(s) removido(s)\n\n` +
                  `Todas as informações foram apagadas do sistema.`);
            
            await carregarDados();
        } catch (error) {
            console.error('Erro ao excluir:', error);
            alert('❌ Erro ao excluir colaborador: ' + error.message);
        }
    }
};

// Fechar modal ao clicar fora
window.onclick = function(event) {
    const modal = document.getElementById('modalEditarColaborador');
    if (event.target === modal) {
        fecharModalEditar();
    }
};

// Definir data de hoje
document.getElementById('dataPagamento').valueAsDate = new Date();