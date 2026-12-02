// Sistemas prontos (originais, inspirados nos estilos clássicos)
export const SISTEMAS = [
  {
    id: 'fantasia', name: 'Lâmina & Magia', genre: 'Fantasia medieval · d20',
    desc: 'Heróis, masmorras e dragões. Role 1d20 + modificador contra uma dificuldade.',
    dice: '1d20', resolve: 'maior', alvo: 12,
    attrs: [
      { name: 'Força', min: 8, max: 18, def: 10 }, { name: 'Destreza', min: 8, max: 18, def: 10 },
      { name: 'Constituição', min: 8, max: 18, def: 10 }, { name: 'Inteligência', min: 8, max: 18, def: 10 },
      { name: 'Sabedoria', min: 8, max: 18, def: 10 }, { name: 'Carisma', min: 8, max: 18, def: 10 }],
    mod: 'floor((v-10)/2)',
    recursos: [{ name: 'Vida', base: 10, por: 'Constituição' }, { name: 'Mana', base: 6, por: 'Inteligência' }],
    pericias: ['Atletismo', 'Furtividade', 'Arcanismo', 'Percepção', 'Persuasão', 'Sobrevivência', 'Intimidação', 'Medicina'],
    habilidades: [
      { name: 'Golpe de espada', custo: 0, dano: '1d8' }, { name: 'Flecha certeira', custo: 0, dano: '1d6' },
      { name: 'Bola de fogo', custo: 3, dano: '6d6' }, { name: 'Raio arcano', custo: 1, dano: '1d10' },
      { name: 'Cura menor', custo: 2, dano: '0' }],
    inimigoVida: 22, regras: 'Acerto crítico no 20 natural (dano em dobro). Falha crítica no 1. Vantagem: role 2d20 e fique com o maior.'
  },
  {
    id: 'horror', name: 'Sussurros do Abismo', genre: 'Horror cósmico · d100',
    desc: 'Investigadores comuns diante do incompreensível. Role abaixo da sua perícia no d100.',
    dice: '1d100', resolve: 'menor', alvo: 50,
    attrs: [
      { name: 'Força', min: 15, max: 90, def: 50 }, { name: 'Destreza', min: 15, max: 90, def: 50 },
      { name: 'Poder', min: 15, max: 90, def: 50 }, { name: 'Inteligência', min: 40, max: 90, def: 60 },
      { name: 'Educação', min: 40, max: 90, def: 60 }, { name: 'Aparência', min: 15, max: 90, def: 50 }],
    mod: '0',
    recursos: [{ name: 'Vida', base: 10, por: '' }, { name: 'Sanidade', base: 50, por: 'Poder' }, { name: 'Sorte', base: 50, por: '' }],
    pericias: ['Biblioteca', 'Ocultismo', 'Escutar', 'Encontrar', 'Psicologia', 'Esquivar', 'Armas de fogo', 'Primeiros socorros'],
    habilidades: [
      { name: 'Revólver .38', custo: 0, dano: '1d10' }, { name: 'Faca', custo: 0, dano: '1d4+2' },
      { name: 'Espingarda', custo: 0, dano: '4d6' }, { name: 'Socos', custo: 0, dano: '1d3' }],
    inimigoVida: 12, regras: 'Sucesso difícil: metade da perícia. Extremo: um quinto. Ver o horror custa Sanidade (1d6 a 1d20).'
  },
  {
    id: 'paranormal', name: 'Ordem Oculta', genre: 'Investigação paranormal · d20',
    desc: 'Agentes contra o Outro Lado. Role tantos d20 quanto o atributo e fique com o maior.',
    dice: 'Xd20kh1', resolve: 'maior', alvo: 15,
    attrs: [
      { name: 'Agilidade', min: 0, max: 5, def: 1 }, { name: 'Força', min: 0, max: 5, def: 1 },
      { name: 'Intelecto', min: 0, max: 5, def: 1 }, { name: 'Presença', min: 0, max: 5, def: 1 },
      { name: 'Vigor', min: 0, max: 5, def: 1 }],
    mod: '0',
    recursos: [{ name: 'Vida', base: 20, por: 'Vigor' }, { name: 'Sanidade', base: 12, por: 'Presença' }, { name: 'Esforço', base: 2, por: 'Presença' }],
    pericias: ['Investigação', 'Ocultismo', 'Luta', 'Pontaria', 'Reflexos', 'Vontade', 'Tecnologia', 'Diplomacia'],
    habilidades: [
      { name: 'Pistola', custo: 0, dano: '1d12' }, { name: 'Machete', custo: 0, dano: '1d6' },
      { name: 'Ritual de sangue', custo: 2, dano: '3d8' }, { name: 'Selo de proteção', custo: 1, dano: '0' }],
    inimigoVida: 30, regras: 'Atributo 0: role 2d20 e fique com o menor. Crítico no 20. Rituais custam Esforço.'
  },
  {
    id: 'simples', name: 'Narrativo 2d6', genre: 'Qualquer cenário · 2d6',
    desc: 'Rápido e leve. 2d6 + atributo: 10+ deu certo, 7 a 9 deu certo com um custo, 6 ou menos complicou.',
    dice: '2d6', resolve: 'faixas', alvo: 7,
    attrs: [{ name: 'Coragem', min: -1, max: 3, def: 0 }, { name: 'Astúcia', min: -1, max: 3, def: 0 }, { name: 'Coração', min: -1, max: 3, def: 0 }],
    mod: 'v',
    recursos: [{ name: 'Vida', base: 6, por: '' }],
    pericias: [],
    habilidades: [{ name: 'Ataque', custo: 0, dano: '1d6' }, { name: 'Golpe poderoso', custo: 1, dano: '2d6' }],
    inimigoVida: 8, regras: '10+ sucesso total · 7–9 sucesso com custo · 6- o mestre faz um movimento.'
  }
];

export const SISTEMA_VAZIO = () => ({
  id: 'novo', name: 'Meu sistema', genre: 'Gênero · dado', desc: '', dice: '1d20', resolve: 'maior', alvo: 12,
  attrs: [{ name: 'Força', min: 1, max: 10, def: 3 }], mod: 'v', recursos: [{ name: 'Vida', base: 10, por: 'Força' }],
  pericias: [], habilidades: [{ name: 'Ataque básico', custo: 0, dano: '1d6' }], inimigoVida: 15, regras: ''
});

const P = a => a[Math.floor(Math.random() * a.length)];
export const pick = P;

export const NOMES = {
  pre: ['Ael', 'Bra', 'Cor', 'Dra', 'El', 'Fen', 'Gal', 'Hal', 'Ith', 'Kar', 'Lys', 'Mor', 'Nym', 'Or', 'Ryn', 'Sel', 'Thal', 'Val', 'Zan', 'Ivy', 'Bel', 'Cas'],
  suf: ['ion', 'dra', 'wen', 'thar', 'iel', 'mir', 'rok', 'sha', 'vane', 'dor', 'ra', 'nus', 'gar', 'lith', 'ys', 'mond', 'ara', 'ek'],
  sob: ['da Torre Cinza', 'Mão-de-Ferro', 'o Errante', 'Corvo-Negro', 'de Valdrin', 'Olho-de-Brasa', 'Sem-Nome', 'da Lua Partida', 'Quebra-Escudos', 'do Vale Frio']
};
export const nome = (sob = true) => P(NOMES.pre) + P(NOMES.suf) + (sob && Math.random() < .6 ? ' ' + P(NOMES.sob) : '');

export const NPC = {
  papel: ['taverneira', 'ferreiro', 'sacerdote', 'mercadora', 'guarda do portão', 'bardo', 'caçadora', 'alquimista', 'nobre falido', 'mendigo', 'capitã da guarda', 'velha bruxa', 'ladrão de rua', 'monge'],
  traco: ['ri alto demais', 'nunca olha nos olhos', 'coleciona dentes', 'fala em rimas', 'tem uma cicatriz em forma de lua', 'cheira a enxofre', 'é gentil demais', 'odeia magos', 'mente por hábito', 'cantarola músicas antigas'],
  segredo: ['é espiã do vilão', 'deve dinheiro a um culto', 'é herdeiro do trono perdido', 'viu o crime acontecer', 'é um metamorfo', 'enterrou algo no porão', 'trai qualquer um por ouro', 'sabe a localização da relíquia', 'foi amaldiçoado há 100 anos', 'é parente de um dos jogadores']
};
export const ITENS = {
  base: ['espada', 'adaga', 'anel', 'amuleto', 'capa', 'arco', 'tomo', 'lanterna', 'cajado', 'elmo', 'luvas', 'botas', 'frasco', 'chave', 'espelho'],
  adj: ['ancestral', 'sussurrante', 'rachado(a)', 'de prata lunar', 'enferrujado(a)', 'de osso', 'flamejante', 'congelado(a)', 'maldito(a)', 'abençoado(a)', 'de obsidiana', 'feérico(a)'],
  poder: ['brilha perto de mortos-vivos', '+1 em ataques à noite', 'permite falar com corvos uma vez por dia', 'guarda a voz de quem o tocou por último', 'fica pesado quando alguém mente', 'cura 1d6 uma vez por dia', 'abre qualquer porta, mas grita ao fazer isso', 'torna o portador invisível por 3 rodadas', 'causa +1d6 de dano de fogo', 'mostra o caminho de casa']
};
export const LUGARES = ['uma vila de pescadores sob névoa eterna', 'as ruínas de uma catedral afundada', 'uma cidade construída sobre o casco de um titã', 'a floresta onde as árvores lembram nomes', 'um forte na fronteira esquecida', 'o mercado noturno dos contrabandistas', 'uma biblioteca que muda de lugar', 'as minas do anão exilado', 'um mosteiro no topo da montanha de vidro', 'o pântano das lanternas perdidas'];
export const VILOES = ['um lich que quer apenas ser lembrado', 'a rainha que fez um pacto com o Abismo', 'um culto que acredita estar salvando o mundo', 'o irmão gêmeo de um dos heróis', 'um dragão velho e cansado de guerra', 'uma inteligência antiga presa num espelho', 'o próprio mentor dos jogadores', 'um mercador que compra memórias'];
export const REVIRAVOLTAS = [
  'O aliado mais confiável ({npc}) estava guiando o grupo direto para {vilao} desde o início.',
  'O objeto que eles procuram, {item}, é na verdade a prisão de {vilao}. Usá-lo vai libertá-lo.',
  'Quem contratou o grupo morreu há dias. Quem eles conheceram era outra coisa usando o rosto dele.',
  '{lugar} não é o destino: é uma isca. O verdadeiro alvo está acontecendo agora, longe dali.',
  'Um dos jogadores descobre uma carta escrita com a própria letra, datada de daqui a um ano.',
  '{vilao} oferece uma trégua sincera: há uma ameaça maior vindo, e ele precisa dos heróis.',
  'A vila inteira está sob um encantamento. Todos ali repetem o mesmo dia, menos {npc}.',
  'O mapa estava certo, mas virado ao contrário. Eles passaram dias indo para o lado errado, e algo os seguiu.',
  'O tesouro é real, mas pertence a {npc}, que vai pagar qualquer preço para tê-lo de volta.'
];
export const FINAIS = [
  'Final agridoce: {vilao} é derrotado, mas {lugar} precisa ser selado para sempre, junto com alguém que o grupo ama.',
  'Final de redenção: o grupo convence {vilao} a desistir, e ele se torna o guardião do que ameaçava.',
  'Final épico: batalha em {lugar} enquanto o céu se parte. {item} é usado no último segundo.',
  'Final em aberto: a vitória acontece, mas {npc} desaparece levando {item}. Gancho para a próxima campanha.',
  'Final sombrio: o grupo vence, mas descobre que cumpriu exatamente o plano de {vilao}.',
  'Final pessoal: o confronto acontece em conversa, não em combate. A escolha de um único jogador decide tudo.'
];
export const GANCHOS = ['Um mensageiro chega ferido com uma carta lacrada em cera negra.', 'Sinos tocam sozinhos à meia-noite em toda a cidade.', 'Uma criança entrega aos heróis um desenho exato de algo que ainda vai acontecer.', 'A taverna é invadida por soldados procurando alguém que se parece com um dos jogadores.', 'Uma estrela cai na colina ao norte, e ela ainda está acesa.', 'O mapa de um tesouro aparece tatuado no braço de um morto.'];
export const DICAS_LOAD = ['Afiando as espadas...', 'Embaralhando destinos...', 'Acordando a Eva...', 'Desenrolando mapas antigos...', 'Rolando iniciativa...', 'Acendendo as velas da taverna...', 'Polindo os dados de vinte lados...', 'Carregando cenários...'];
