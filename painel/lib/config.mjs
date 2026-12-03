// O que o painel sabe sobre as raias. Uma fonte só: os nomes de branch, espelho e quadro são os
// mesmos de `.claude/robo/checkpoint.sh` (função que escolhe a raia pelo nome da branch) e da ficha
// `.claude/conhecimento/fichas/robo-em-turnos.md`. Mudou lá, muda aqui — o último teste de
// `painel/test/painel.test.mjs` lê o checkpoint.sh e reprova se os nomes divergirem.

export const REPO = 'rodrigovaroto-wq/Oria-Digital';
export const DONO = 'rodrigovaroto-wq';

// Horários de São Paulo. Os da raia 1 são os das tarefas da conta pessoal; os outros, os da
// tabela "Horários" da ficha. Mudança de horário é PR nos dois lugares.
export const AGENTES = [
  {
    id: 'claude', nome: 'Claude', raia: '1', marca: '[raia 1]',
    branch: /^claude\/robo-\d{4}-\d{2}-\d{2}$/, espelho: 'claude/robo-salvo',
    quadro: '.claude/robo/QUADRO.md',
    agenda: [['Turno A', '07:40'], ['Turno B', '12:50'], ['Rede do fechamento', '18:40']],
  },
  {
    id: 'claudinho', nome: 'Claudinho', raia: '2', marca: '[raia 2]',
    branch: /^claude\/robo-2-\d{4}-\d{2}-\d{2}$/, espelho: 'claude/robo-salvo-2',
    quadro: '.claude/robo/raias/2/QUADRO.md',
    agenda: [['Turno A', '10:10'], ['Turno B', '15:20'], ['Rede do fechamento', '20:40']],
  },
  {
    id: 'claudao', nome: 'Claudão', raia: '3', marca: '[raia 3]',
    branch: /^claude\/robo-3-\d{4}-\d{2}-\d{2}$/, espelho: 'claude/robo-salvo-3',
    quadro: '.claude/robo/raias/3/QUADRO.md',
    agenda: [['Turno A', '05:10'], ['Turno B', '10:20'], ['Rede do fechamento', '16:10']],
  },
];

// Raias com tarefa agendada de verdade. Decisão do dono de 03/12/2026: uma raia só, a 2
// (Claudinho); as raias 1 e 3 ficam no código mas sem tarefa. Raia fora desta lista não acusa
// "não rodou": sem isso o painel dava 2 alarmes falsos por dia (turno A e B de cada raia parada),
// e alarme que toca todo dia ensina o dono a ignorar o que importa. O integrador roda na conta
// da raia 2, então segue ativo. Mesma lista da tabela de `.claude/robo/PROMPTS-DAS-TAREFAS.md`.
export const RAIAS_ATIVAS = ['2'];

export const INTEGRADOR = {
  id: 'integrador', nome: 'Integrador', marca: '[integrador]',
  branch: /^claude\/robo-integrador-\d{4}-\d{2}-\d{2}$/, espelho: 'claude/robo-salvo-integrador',
  agenda: [['Junta os PRs aprovados', '04:00']],
};

// O que o robô já sabe fazer, do lado dele. Enquanto estiver false, o painel AVISA em vez de
// fingir que funciona (regra 7): comando gravado que ninguém lê parece comando esperando o turno.
// Liga junto com o PR que ensina o /turno a ler "Dono: comando" e a gravar "[acao: …]" na foto.
export const ROBO_LE_COMANDOS = false;
export const ROBO_GRAVA_ACAO = false;

// Batimento: a foto sai a cada 10 min enquanto o turno roda; menos de 15 min = vivo. É o mesmo
// limiar que o /turno usa (passo 0.1) para dizer "outra sessão viva".
export const VIVO_MIN = 15;

// O plano: onde ler e como nomear as fases. O objetivo de cada fase é a frase curta do painel.
export const PLANO = 'Business Plan/06_execucao/PLANO_DE_EXECUCAO.md';
export const FASE_A = 'Business Plan/06_execucao/FASE_A_FONTES_PUBLICAS.md';
export const FASES = [
  { id: 'A', nome: 'Fase A · Fontes públicas grátis', objetivo: 'Dados públicos do book no banco, com data, estado e origem, sem custo novo.' },
  { id: '0', nome: 'Fase 0 · Fundação', objetivo: 'Infraestrutura de produção do piloto, pronta antes do 1º mandato.' },
  { id: '1', nome: 'Fase 1 · Piloto com a Partners', objetivo: 'Book, extração, agentes e portal, medidos num mandato real.' },
  { id: '2', nome: 'Fase 2 · Restante da v1', objetivo: 'Pronto para o primeiro cliente além da Partners.' },
  { id: '3', nome: 'Fase 3 · Evolução operacional', objetivo: 'Produção para vários clientes, com recuperação de desastre medida.' },
  { id: '4', nome: 'Fase 4 · Arquitetura final', objetivo: 'Condicionada a gatilhos, parcerias e pareceres.' },
];
