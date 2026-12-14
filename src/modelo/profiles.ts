// Os 5 ramos do mostruário. Tudo aqui é fictício: negócios, pessoas, telefones e endereços.
import type { Profile, Slug } from './types';

const FEM = [
  'Ana Souza', 'Beatriz Lima', 'Camila Ferreira', 'Daniela Costa', 'Eduarda Alves', 'Fernanda Ribeiro', 'Gabriela Martins',
  'Helena Carvalho', 'Ingrid Gomes', 'Júlia Pereira', 'Larissa Rocha', 'Letícia Araújo', 'Mariana Dias', 'Natália Barbosa',
  'Paula Teixeira', 'Rafaela Moreira', 'Sabrina Cardoso', 'Tatiane Nunes', 'Vanessa Mendes', 'Yasmin Castro', 'Aline Freitas',
  'Bruna Correia', 'Carolina Pinto', 'Débora Vieira', 'Giovana Ramos', 'Jéssica Monteiro', 'Lívia Santana', 'Michele Duarte',
  'Priscila Lopes', 'Renata Farias', 'Simone Batista', 'Thaís Moura',
];
const MASC = [
  'André Souza', 'Bruno Lima', 'Carlos Ferreira', 'Daniel Costa', 'Eduardo Alves', 'Felipe Ribeiro', 'Gabriel Martins',
  'Henrique Carvalho', 'Igor Gomes', 'João Pereira', 'Lucas Rocha', 'Leonardo Araújo', 'Marcos Dias', 'Mateus Barbosa',
  'Paulo Teixeira', 'Rodrigo Moreira', 'Samuel Cardoso', 'Thiago Nunes', 'Vinícius Mendes', 'Wesley Castro', 'Alexandre Freitas',
  'Caio Correia', 'Diego Pinto', 'Fábio Vieira', 'Gustavo Ramos', 'Jonas Monteiro', 'Luan Santana', 'Murilo Duarte',
  'Pedro Lopes', 'Renan Farias',
];

/** Mensagens do WhatsApp no tom de cada negócio. */
const tpl = (hello: string, emoji: string, ask: string, bye: string) => ({
  confirm: `${hello} ${emoji}\n\nRecebi seu agendamento:\n✨ {servico}\n📅 {dia_semana}, {data}\n⏰ {hora}\n💰 {valor}\n\n${ask}`,
  reminder: `Oi, {nome}! Passando para lembrar do seu horário {quando} às *{hora}* — {servico}. ${emoji}\n\n📍 {endereco}\n\n${bye}`,
  reschedule: `Oi, {nome}! Seu horário foi remarcado para *{dia_semana}, {data} às {hora}* — {servico}. ${emoji}\n\nQualquer coisa, é só chamar!`,
});

const UNHAS: Profile = {
  slug: 'unhas',
  ramo: 'Nail design',
  masculine: false,
  business: { name: 'Studio Lumi Nails', owner: 'Carol Mendes', instagram: 'studiolumi.nails', address: 'Cambuí, Campinas - SP' },
  theme: {
    site: {
      '--rose-950': '#35223a', '--rose-900': '#4a2f52', '--rose-800': '#5f3d68', '--rose-700': '#74507d', '--rose-600': '#8a6393',
      '--rose-500': '#a47dab', '--rose-300': '#ccb3d1', '--rose-200': '#e5d6e8', '--rose-100': '#f3ebf4', '--cream': '#fbf8fb', '--white': '#fffdff',
      '--gold-200': '#f6e9dc', '--gold-300': '#eed8c4', '--gold-400': '#e0bf9f', '--gold-500': '#cfa27d', '--gold-600': '#b0835f',
      '--gold-gradient': 'linear-gradient(135deg, #f7e6d6 0%, #dcb48f 45%, #f1dcc7 70%, #c29571 100%)',
      '--font-title': "'Cinzel', serif", '--font-serif': "'Cormorant Garamond', Georgia, serif", '--font-script': "'Great Vibes', cursive", '--font-ui': "'Jost', system-ui, sans-serif",
    },
    panel: {
      '--ivory': '#faf7fb', '--ink': '#2b1f2e', '--ink-2': '#75627a', '--ink-3': '#a593aa', '--line': '#ece3ee', '--mauve': '#5f3d68', '--mauve-2': '#8a6393',
      '--blush': '#f2eaf4', '--blush-2': '#e3d4e7', '--gold': '#cfa27d', '--rg': 'linear-gradient(135deg, #f1dcc7, #cfa27d 55%, #efd9c4)',
      '--serif': "'Cormorant Garamond', Georgia, serif", '--sans': "'Jost', system-ui, sans-serif",
    },
    art: ['#c9a3cf', '#e7c3b0', '#a47dab', '#f0d0dc', '#8a6393', '#dcb48f'],
  },
  content: {
    headline: 'Unhas impecáveis, do seu jeito',
    intro: 'Atendimento com hora marcada e todo o cuidado com a higiene. Escolha o serviço, veja os horários livres e agende em menos de um minuto.',
    footerTagline: 'Nail design com hora marcada',
    aboutTitle: 'Sobre mim',
    about: [
      'Oi, eu sou a {nome}! Faço unhas há oito anos e continuo apaixonada por cada detalhe: do formato certo para a sua mão à cor que combina com o seu momento.',
      'Trabalho com esmaltação em gel, alongamento e spa dos pés, sempre com material esterilizado e produtos de qualidade. Aqui, o horário é só seu.',
    ],
    faq: [
      { q: 'Como confirmo meu horário?', a: 'Depois que você agenda pelo site, eu te chamo no WhatsApp para confirmar. É só responder à mensagem.' },
      { q: 'Quanto tempo dura a esmaltação em gel?', a: 'Em média de 2 a 3 semanas, dependendo dos cuidados e do crescimento das unhas.' },
      { q: 'Preciso remover o gel antigo antes?', a: 'Não. A remoção está incluída no serviço quando você faz uma nova aplicação aqui.' },
      { q: 'Quais formas de pagamento são aceitas?', a: 'Pix, dinheiro e cartão de débito ou crédito.' },
    ],
    privacyNote: 'Seu nome e seu WhatsApp são usados apenas para combinar o seu atendimento.',
    gallery: ['Unhas nude com francesinha', 'Esmaltação em gel lilás', 'Alongamento amendoado', 'Nail art floral delicada', 'Francesinha colorida', 'Spa dos pés'],
  },
  pros: [{ name: 'Carol Mendes', role: 'Nail designer', color: '#8a6393' }],
  services: [
    { name: 'Manicure', description: 'Cutilagem, lixamento e esmaltação tradicional.', price: 35, duration: 45, color: '#D9828A', weight: 5 },
    { name: 'Pedicure', description: 'Cuidado completo dos pés com esmaltação tradicional.', price: 40, duration: 45, color: '#9B7FD1', weight: 4 },
    { name: 'Esmaltação em gel', description: 'Brilho e cor que duram semanas, sem descascar.', price: 80, duration: 75, color: '#3BA99C', weight: 5 },
    { name: 'Alongamento em fibra', description: 'Unhas longas e naturais, no formato que você escolher.', price: 160, duration: 150, color: '#5B8DD9', weight: 2 },
    { name: 'Manutenção do alongamento', description: 'Reposição e ajuste do alongamento a cada 3 a 4 semanas.', price: 110, duration: 105, color: '#E0A33B', weight: 3 },
    { name: 'Spa dos pés', description: 'Esfoliação, hidratação profunda e massagem relaxante.', price: 70, duration: 60, color: '#5FA36A', weight: 1 },
    { name: 'Mão e pé', description: 'Manicure e pedicure no mesmo horário.', price: 65, duration: 90, combo: ['Manicure', 'Pedicure'], weight: 4 },
    { name: 'Gel e pé', description: 'Esmaltação em gel nas mãos e pedicure.', price: 110, duration: 120, combo: ['Esmaltação em gel', 'Pedicure'], weight: 2 },
  ],
  clients: FEM,
  weekly: [null, null, ['09:00', '19:00'], ['09:00', '19:00'], ['09:00', '19:00'], ['09:00', '19:00'], ['08:00', '16:00']],
  expenses: [['Aluguel da sala', 'Aluguel e contas', 900, 5], ['Esmaltes e géis', 'Materiais', 380, 12], ['Energia e internet', 'Aluguel e contas', 190, 15], ['Anúncio no Instagram', 'Marketing', 120, 20]],
  expenseCategories: ['Materiais', 'Aluguel e contas', 'Cursos', 'Marketing', 'Outros'],
  windowDays: 60,
  templates: tpl('Olá, {nome}! Aqui é a Carol, do Studio Lumi Nails', '💅', 'Posso confirmar seu horário? Responda *SIM* para confirmar. 😊', 'Te espero! Se tiver algum imprevisto, me avise por aqui, tá?'),
};

const BARBEARIA: Profile = {
  slug: 'barbearia',
  ramo: 'Barbearia',
  masculine: true,
  business: { name: 'Barbearia Dom Bigode', owner: 'Rafael Torres', instagram: 'barbeariadombigode', address: 'Centro, Ribeirão Preto - SP' },
  theme: {
    site: {
      '--rose-950': '#121314', '--rose-900': '#1c1e21', '--rose-800': '#26292d', '--rose-700': '#2f3338', '--rose-600': '#3b4047',
      '--rose-500': '#565c64', '--rose-300': '#a7a29a', '--rose-200': '#d9d3c8', '--rose-100': '#eee9e0', '--cream': '#f6f2eb', '--white': '#fffdf9',
      '--gold-200': '#f3e3c0', '--gold-300': '#e9cf98', '--gold-400': '#d8b26a', '--gold-500': '#c39a4b', '--gold-600': '#9c7834',
      '--gold-gradient': 'linear-gradient(135deg, #f4e1b5 0%, #cfa253 45%, #efd49c 70%, #a8802f 100%)',
      '--font-title': "'Oswald', sans-serif", '--font-serif': "'Montserrat', system-ui, sans-serif", '--font-script': "'Oswald', sans-serif", '--font-ui': "'Montserrat', system-ui, sans-serif",
    },
    panel: {
      '--ivory': '#f5f3ef', '--ink': '#1d1f22', '--ink-2': '#5f646b', '--ink-3': '#9a9ea4', '--line': '#e6e2da', '--mauve': '#2f3338', '--mauve-2': '#4a5058',
      '--blush': '#ece8e1', '--blush-2': '#ddd6ca', '--gold': '#c39a4b', '--rg': 'linear-gradient(135deg, #efd49c, #c39a4b 55%, #f4e1b5)',
      '--serif': "'Oswald', sans-serif", '--sans': "'Montserrat', system-ui, sans-serif",
    },
    art: ['#3b4047', '#c39a4b', '#565c64', '#8a6a3c', '#2f3338', '#a7a29a'],
  },
  content: {
    headline: 'Corte na régua, barba alinhada',
    intro: 'Agende com o barbeiro que você preferir, sem fila e sem espera. Escolha o serviço e veja os horários livres na hora.',
    footerTagline: 'Barbearia com hora marcada',
    aboutTitle: 'A barbearia',
    about: [
      'A Dom Bigode nasceu para ser o lugar onde você chega, senta e sai renovado. Café passado, boa conversa e atenção em cada detalhe do corte.',
      'Nossa equipe trabalha com hora marcada para você não perder tempo: agenda aqui, escolhe o barbeiro e é só chegar.',
    ],
    faq: [
      { q: 'Posso escolher o barbeiro?', a: 'Pode. Na hora de agendar, escolha o barbeiro ou deixe "Sem preferência" para ver todos os horários livres.' },
      { q: 'E se eu me atrasar?', a: 'Avise pelo WhatsApp. Até 10 minutos a gente segura; depois disso pode ser preciso remarcar.' },
      { q: 'Vocês cortam cabelo infantil?', a: 'Sim, a partir de 3 anos, com todo o cuidado e paciência.' },
      { q: 'Quais formas de pagamento são aceitas?', a: 'Pix, dinheiro e cartão de débito ou crédito.' },
    ],
    privacyNote: 'Seu nome e seu WhatsApp são usados apenas para combinar o seu atendimento.',
    gallery: ['Degradê com risca', 'Barba desenhada na navalha', 'Corte social clássico', 'Platinado', 'Corte infantil', 'Ambiente da barbearia'],
  },
  pros: [
    { name: 'Rafael Torres', role: 'Barbeiro e proprietário', color: '#c39a4b' },
    { name: 'Bruno Alencar', role: 'Barbeiro', color: '#3b82b6' },
    { name: 'Diego Sampaio', role: 'Barbeiro e visagista', color: '#2f8a57' },
  ],
  services: [
    { name: 'Corte', description: 'Corte na máquina e tesoura, com lavagem e finalização.', price: 45, duration: 30, color: '#5B8DD9', weight: 6 },
    { name: 'Barba', description: 'Barba feita na navalha com toalha quente.', price: 35, duration: 30, color: '#E0A33B', weight: 3 },
    { name: 'Corte infantil', description: 'Para crianças até 12 anos.', price: 35, duration: 30, color: '#3BA99C', weight: 1 },
    { name: 'Pigmentação de barba', description: 'Preenche falhas e realça o desenho da barba.', price: 40, duration: 30, color: '#9B7FD1', weight: 1 },
    { name: 'Sobrancelha na navalha', description: 'Limpeza e alinhamento da sobrancelha.', price: 15, duration: 15, color: '#E07A5F', weight: 1 },
    { name: 'Platinado', description: 'Descoloração completa com matização.', price: 150, duration: 120, color: '#B0649F', weight: 1 },
    { name: 'Corte e barba', description: 'O combo mais pedido da casa.', price: 70, duration: 60, combo: ['Corte', 'Barba'], weight: 5 },
    { name: 'Completo', description: 'Corte, barba e sobrancelha.', price: 80, duration: 75, combo: ['Corte', 'Barba', 'Sobrancelha na navalha'], weight: 2 },
  ],
  clients: MASC,
  weekly: [null, ['13:00', '20:00'], ['09:00', '20:00'], ['09:00', '20:00'], ['09:00', '20:00'], ['09:00', '20:00'], ['08:00', '18:00']],
  expenses: [['Aluguel do ponto', 'Aluguel e contas', 2200, 5], ['Lâminas, pomadas e produtos', 'Materiais', 650, 10], ['Energia e água', 'Aluguel e contas', 420, 15], ['Café e bebidas', 'Outros', 180, 18], ['Impulsionamento', 'Marketing', 200, 22]],
  expenseCategories: ['Materiais', 'Aluguel e contas', 'Equipamentos', 'Marketing', 'Outros'],
  windowDays: 30,
  templates: tpl('Fala, {nome}! Aqui é da Barbearia Dom Bigode', '💈', 'Posso confirmar? Responde *SIM* que já fica garantido. 👊', 'Te esperamos! Se tiver algum imprevisto, avisa por aqui.'),
};

const CILIOS: Profile = {
  slug: 'cilios',
  ramo: 'Cílios e sobrancelhas',
  masculine: false,
  business: { name: 'Olhar Studio', owner: 'Bianca Lopes', instagram: 'olharstudio.lash', address: 'Jardins, São Paulo - SP' },
  theme: {
    site: {
      '--rose-950': '#231d1a', '--rose-900': '#342b27', '--rose-800': '#4a3d37', '--rose-700': '#5e4e46', '--rose-600': '#776358',
      '--rose-500': '#957f72', '--rose-300': '#c9b8ac', '--rose-200': '#e4d9d0', '--rose-100': '#f2ebe5', '--cream': '#faf7f3', '--white': '#fffefc',
      '--gold-200': '#f5e8da', '--gold-300': '#ead3bd', '--gold-400': '#d9b796', '--gold-500': '#c39b76', '--gold-600': '#a27b58',
      '--gold-gradient': 'linear-gradient(135deg, #f3e2cf 0%, #d1a983 45%, #efdcc8 70%, #b58c66 100%)',
      '--font-title': "'Italiana', serif", '--font-serif': "'Cormorant Garamond', Georgia, serif", '--font-script': "'Italiana', serif", '--font-ui': "'Montserrat', system-ui, sans-serif",
    },
    panel: {
      '--ivory': '#f9f6f2', '--ink': '#251e1b', '--ink-2': '#75665d', '--ink-3': '#a89a90', '--line': '#ece4dc', '--mauve': '#4a3d37', '--mauve-2': '#776358',
      '--blush': '#f1ebe5', '--blush-2': '#e2d7cd', '--gold': '#c39b76', '--rg': 'linear-gradient(135deg, #efdcc8, #c39b76 55%, #f3e2cf)',
      '--serif': "'Cormorant Garamond', Georgia, serif", '--sans': "'Montserrat', system-ui, sans-serif",
    },
    art: ['#957f72', '#d1a983', '#5e4e46', '#e4d9d0', '#b58c66', '#c9b8ac'],
  },
  content: {
    headline: 'Um olhar marcante, sem esforço',
    intro: 'Extensão de cílios, lash lifting e design de sobrancelhas com hora marcada. Escolha o serviço e agende em menos de um minuto.',
    footerTagline: 'Cílios e sobrancelhas com hora marcada',
    aboutTitle: 'Sobre mim',
    about: [
      'Oi, eu sou a {nome}! Sou lash designer há seis anos e acredito que o olhar certo valoriza o rosto inteiro, sem exagero.',
      'Antes de cada aplicação, a gente conversa sobre o efeito que você quer. Uso fios de qualidade e cola hipoalergênica, com todo o cuidado com os seus olhos.',
    ],
    faq: [
      { q: 'De quanto em quanto tempo faço a manutenção?', a: 'O ideal é a cada 15 a 21 dias, para manter o volume sempre bonito.' },
      { q: 'Posso ir de rímel?', a: 'Melhor não. Venha com os olhos limpos e sem maquiagem para a cola aderir bem.' },
      { q: 'O lash lifting estraga os cílios?', a: 'Não. É um tratamento que curva os seus próprios fios e dura de 6 a 8 semanas.' },
      { q: 'Quais formas de pagamento são aceitas?', a: 'Pix, dinheiro e cartão de débito ou crédito.' },
    ],
    privacyNote: 'Seu nome e seu WhatsApp são usados apenas para combinar o seu atendimento.',
    gallery: ['Extensão fio a fio', 'Volume brasileiro', 'Lash lifting', 'Design de sobrancelhas', 'Brow lamination', 'Antes e depois do olhar'],
  },
  pros: [{ name: 'Bianca Lopes', role: 'Lash e brow designer', color: '#776358' }],
  services: [
    { name: 'Extensão fio a fio', description: 'Efeito natural, um fio sintético em cada cílio.', price: 140, duration: 120, color: '#5B8DD9', weight: 3 },
    { name: 'Volume brasileiro', description: 'Mais volume e curvatura, com fios em formato de Y.', price: 170, duration: 150, color: '#9B7FD1', weight: 3 },
    { name: 'Manutenção de cílios', description: 'Reposição dos fios a cada 15 a 21 dias.', price: 90, duration: 90, color: '#3BA99C', weight: 5 },
    { name: 'Lash lifting', description: 'Curvatura e nutrição dos seus próprios cílios.', price: 120, duration: 60, color: '#E0A33B', weight: 2 },
    { name: 'Design de sobrancelhas', description: 'Desenho personalizado para o formato do seu rosto.', price: 40, duration: 30, color: '#D9828A', weight: 4 },
    { name: 'Design com henna', description: 'Design com preenchimento de henna.', price: 55, duration: 45, color: '#E07A5F', weight: 3 },
    { name: 'Brow lamination', description: 'Fios alinhados e penteados por semanas.', price: 130, duration: 60, color: '#5FA36A', weight: 1 },
    { name: 'Lifting e design', description: 'Lash lifting e design de sobrancelhas.', price: 145, duration: 90, combo: ['Lash lifting', 'Design de sobrancelhas'], weight: 2 },
    { name: 'Olhar completo', description: 'Volume brasileiro e design com henna.', price: 210, duration: 195, combo: ['Volume brasileiro', 'Design com henna'], weight: 1 },
  ],
  clients: FEM,
  weekly: [null, null, ['09:00', '18:00'], ['09:00', '18:00'], ['09:00', '18:00'], ['09:00', '18:00'], ['09:00', '15:00']],
  expenses: [['Aluguel da sala', 'Aluguel e contas', 1400, 5], ['Fios, cola e pinças', 'Materiais', 460, 9], ['Energia e internet', 'Aluguel e contas', 210, 15], ['Curso de atualização', 'Cursos', 250, 25]],
  expenseCategories: ['Materiais', 'Aluguel e contas', 'Cursos', 'Marketing', 'Outros'],
  windowDays: 60,
  templates: tpl('Olá, {nome}! Aqui é a Bianca, do Olhar Studio', '✨', 'Posso confirmar seu horário? Responda *SIM* para confirmar. 😊', 'Venha sem maquiagem nos olhos, tá? Qualquer imprevisto, me avise por aqui.'),
};

const SALAO: Profile = {
  slug: 'salao',
  ramo: 'Salão de beleza',
  masculine: false,
  business: { name: 'Salão Flor de Lis', owner: 'Patrícia Nunes', instagram: 'salaoflordelis', address: 'Savassi, Belo Horizonte - MG' },
  theme: {
    site: {
      '--rose-950': '#2a1220', '--rose-900': '#3d1a2f', '--rose-800': '#55233f', '--rose-700': '#6b2d50', '--rose-600': '#843a63',
      '--rose-500': '#a3577f', '--rose-300': '#d6a6bf', '--rose-200': '#ecd2df', '--rose-100': '#f7ebf1', '--cream': '#fcf8f9', '--white': '#fffdfe',
      '--gold-200': '#f7e7cc', '--gold-300': '#efd4a4', '--gold-400': '#e0b872', '--gold-500': '#cc9d4e', '--gold-600': '#a87b33',
      '--gold-gradient': 'linear-gradient(135deg, #f6e3bd 0%, #d4a85b 45%, #f0d6a6 70%, #b0843a 100%)',
      '--font-title': "'Playfair Display', Georgia, serif", '--font-serif': "'Playfair Display', Georgia, serif", '--font-script': "'Great Vibes', cursive", '--font-ui': "'Montserrat', system-ui, sans-serif",
    },
    panel: {
      '--ivory': '#fbf7f8', '--ink': '#2b1622', '--ink-2': '#7a5d6c', '--ink-3': '#ad94a1', '--line': '#efe2e8', '--mauve': '#55233f', '--mauve-2': '#843a63',
      '--blush': '#f6ebf0', '--blush-2': '#ead6df', '--gold': '#cc9d4e', '--rg': 'linear-gradient(135deg, #f0d6a6, #cc9d4e 55%, #f6e3bd)',
      '--serif': "'Playfair Display', Georgia, serif", '--sans': "'Montserrat', system-ui, sans-serif",
    },
    art: ['#843a63', '#d4a85b', '#a3577f', '#ecd2df', '#55233f', '#e0b872'],
  },
  content: {
    headline: 'Cabelo, unhas e autoestima em um só lugar',
    intro: 'Uma equipe completa para cuidar de você. Escolha o serviço, a profissional e o horário, tudo pelo celular.',
    footerTagline: 'Salão de beleza com hora marcada',
    aboutTitle: 'Nossa equipe',
    about: [
      'O Flor de Lis é um salão de bairro com cuidado de ateliê: cada cliente é recebida pelo nome, com café e atenção.',
      'Nossa equipe se especializou em corte, coloração, tratamentos e unhas. Você agenda com quem preferir, no horário que for melhor para você.',
    ],
    faq: [
      { q: 'Posso escolher a profissional?', a: 'Pode. Na hora de agendar, escolha quem vai te atender ou deixe "Sem preferência" para ver todos os horários.' },
      { q: 'Preciso fazer teste de mecha antes da coloração?', a: 'Para quem nunca coloriu com a gente, fazemos um teste rápido no dia, sem custo.' },
      { q: 'Quanto tempo dura a progressiva?', a: 'De 3 a 4 meses, dependendo do tipo de cabelo e dos cuidados em casa.' },
      { q: 'Quais formas de pagamento são aceitas?', a: 'Pix, dinheiro e cartão de débito ou crédito.' },
    ],
    privacyNote: 'Seu nome e seu WhatsApp são usados apenas para combinar o seu atendimento.',
    gallery: ['Mechas iluminadas', 'Corte long bob', 'Escova modelada', 'Coloração ruivo acobreado', 'Penteado para festa', 'Ambiente do salão'],
  },
  pros: [
    { name: 'Patrícia Nunes', role: 'Cabeleireira e proprietária', color: '#843a63', does: ['Corte feminino', 'Escova', 'Hidratação', 'Penteado', 'Corte e escova', 'Hidratação e escova'] },
    { name: 'Fernanda Rios', role: 'Colorista', color: '#cc9d4e', does: ['Coloração', 'Mechas', 'Progressiva', 'Hidratação', 'Coloração e hidratação'] },
    { name: 'Luana Prado', role: 'Manicure', color: '#3b82b6', does: ['Manicure', 'Pedicure', 'Mão e pé'] },
    { name: 'Camila Duarte', role: 'Escova e penteados', color: '#2f8a57', does: ['Escova', 'Penteado', 'Hidratação', 'Hidratação e escova'] },
  ],
  services: [
    { name: 'Corte feminino', description: 'Corte com lavagem e finalização.', price: 90, duration: 60, color: '#5B8DD9', weight: 3 },
    { name: 'Escova', description: 'Escova lisa ou modelada.', price: 60, duration: 45, color: '#E0A33B', weight: 4 },
    { name: 'Coloração', description: 'Cor uniforme da raiz às pontas.', price: 180, duration: 120, color: '#B0649F', weight: 2 },
    { name: 'Mechas', description: 'Luzes, morena iluminada ou balayage.', price: 380, duration: 240, color: '#9B7FD1', weight: 1 },
    { name: 'Hidratação', description: 'Tratamento profundo para fios macios e com brilho.', price: 90, duration: 45, color: '#3BA99C', weight: 2 },
    { name: 'Progressiva', description: 'Alisamento com redução de volume.', price: 280, duration: 180, color: '#E07A5F', weight: 1 },
    { name: 'Penteado', description: 'Para festas, formaturas e eventos.', price: 150, duration: 60, color: '#D9828A', weight: 1 },
    { name: 'Manicure', description: 'Cutilagem e esmaltação.', price: 35, duration: 45, color: '#5FA36A', weight: 4 },
    { name: 'Pedicure', description: 'Cuidado completo dos pés.', price: 40, duration: 45, color: '#9B7FD1', weight: 3 },
    { name: 'Corte e escova', description: 'Corte com escova finalizada.', price: 130, duration: 90, combo: ['Corte feminino', 'Escova'], weight: 2 },
    { name: 'Hidratação e escova', description: 'Tratamento e escova no mesmo horário.', price: 130, duration: 90, combo: ['Hidratação', 'Escova'], weight: 2 },
    { name: 'Coloração e hidratação', description: 'Cor nova com tratamento para os fios.', price: 240, duration: 150, combo: ['Coloração', 'Hidratação'], weight: 1 },
    { name: 'Mão e pé', description: 'Manicure e pedicure juntas.', price: 65, duration: 90, combo: ['Manicure', 'Pedicure'], weight: 3 },
  ],
  clients: FEM,
  weekly: [null, null, ['09:00', '19:00'], ['09:00', '19:00'], ['09:00', '19:00'], ['09:00', '19:00'], ['08:00', '17:00']],
  expenses: [['Aluguel do salão', 'Aluguel e contas', 3500, 5], ['Tintas e tratamentos', 'Materiais', 1300, 8], ['Energia e água', 'Aluguel e contas', 680, 15], ['Produtos de revenda', 'Materiais', 520, 18], ['Anúncios', 'Marketing', 300, 22]],
  expenseCategories: ['Materiais', 'Aluguel e contas', 'Comissões', 'Marketing', 'Outros'],
  windowDays: 60,
  templates: tpl('Olá, {nome}! Aqui é do Salão Flor de Lis', '🌸', 'Podemos confirmar seu horário? Responda *SIM* para confirmar. 😊', 'Te esperamos! Se tiver algum imprevisto, avise por aqui.'),
};

const MAQUIAGEM: Profile = {
  slug: 'maquiagem',
  ramo: 'Maquiagem',
  masculine: false,
  business: { name: 'Nanda Make Studio', owner: 'Fernanda Lacerda', instagram: 'nandamake.studio', address: 'Batel, Curitiba - PR' },
  theme: {
    site: {
      '--rose-950': '#3a1d25', '--rose-900': '#522834', '--rose-800': '#6d3545', '--rose-700': '#874357', '--rose-600': '#a1546b',
      '--rose-500': '#bd7389', '--rose-300': '#e3b1c0', '--rose-200': '#f2d6de', '--rose-100': '#faedf1', '--cream': '#fff9fa', '--white': '#fffdfd',
      '--gold-200': '#f9e4dc', '--gold-300': '#f3cfc1', '--gold-400': '#e8b29e', '--gold-500': '#d8947d', '--gold-600': '#b87561',
      '--gold-gradient': 'linear-gradient(135deg, #fbe0d5 0%, #e3a891 45%, #f6d3c5 70%, #c7826b 100%)',
      '--font-title': "'Playfair Display', Georgia, serif", '--font-serif': "'Cormorant Garamond', Georgia, serif", '--font-script': "'Great Vibes', cursive", '--font-ui': "'Jost', system-ui, sans-serif",
    },
    panel: {
      '--ivory': '#fdf8f9', '--ink': '#301a20', '--ink-2': '#80616b', '--ink-3': '#b2969f', '--line': '#f1e3e7', '--mauve': '#6d3545', '--mauve-2': '#a1546b',
      '--blush': '#faedf1', '--blush-2': '#f0d8df', '--gold': '#d8947d', '--rg': 'linear-gradient(135deg, #f6d3c5, #d8947d 55%, #fbe0d5)',
      '--serif': "'Playfair Display', Georgia, serif", '--sans': "'Jost', system-ui, sans-serif",
    },
    art: ['#bd7389', '#e3a891', '#a1546b', '#f2d6de', '#874357', '#d8947d'],
  },
  content: {
    headline: 'A make perfeita para o seu grande dia',
    intro: 'Maquiagem e penteado para noivas, madrinhas, formaturas e eventos. Escolha o serviço e reserve sua data com antecedência.',
    footerTagline: 'Maquiagem e penteado com hora marcada',
    aboutTitle: 'Sobre nós',
    about: [
      'O Nanda Make nasceu da vontade de fazer cada mulher se sentir ela mesma, só que na sua melhor versão, no dia que mais importa.',
      'Trabalhamos com produtos de longa duração e à prova d\'água, pensados para fotos e para durar a festa inteira. Atendemos no estúdio e, sob consulta, no local do evento.',
    ],
    faq: [
      { q: 'Com quanto tempo de antecedência devo reservar?', a: 'Para noivas, o ideal é reservar com 3 a 6 meses. Para eventos, algumas semanas antes já é suficiente.' },
      { q: 'O teste de noiva é obrigatório?', a: 'Não é obrigatório, mas recomendamos: é quando definimos juntas a make e o penteado do grande dia.' },
      { q: 'Vocês atendem fora do estúdio?', a: 'Sim, sob consulta. Chame no WhatsApp para combinar o local e a taxa de deslocamento.' },
      { q: 'Quais formas de pagamento são aceitas?', a: 'Pix, dinheiro e cartão de débito ou crédito.' },
    ],
    privacyNote: 'Seu nome e seu WhatsApp são usados apenas para combinar o seu atendimento.',
    gallery: ['Make de noiva natural', 'Make para festa', 'Penteado preso', 'Make de formatura', 'Olho esfumado', 'Preparação da noiva'],
  },
  pros: [
    { name: 'Fernanda Lacerda', role: 'Maquiadora e proprietária', color: '#a1546b' },
    { name: 'Júlia Campos', role: 'Penteados e maquiagem', color: '#cc9d4e', does: ['Penteado', 'Maquiagem social', 'Maquiagem para madrinhas', 'Make e penteado'] },
  ],
  services: [
    { name: 'Maquiagem social', description: 'Para festas, jantares e eventos.', price: 150, duration: 60, color: '#D9828A', weight: 5 },
    { name: 'Maquiagem para madrinhas', description: 'Make de longa duração para o casamento.', price: 180, duration: 75, color: '#9B7FD1', weight: 3 },
    { name: 'Maquiagem para noivas', description: 'Make completa com pele de alta durabilidade.', price: 450, duration: 120, color: '#E0A33B', weight: 2 },
    { name: 'Teste de noiva', description: 'Prova da make e do penteado antes do grande dia.', price: 250, duration: 90, color: '#3BA99C', weight: 1 },
    { name: 'Penteado', description: 'Preso, semipreso ou ondas.', price: 130, duration: 60, color: '#5B8DD9', weight: 3 },
    { name: 'Aula de automaquiagem', description: 'Aprenda a se maquiar com os seus produtos.', price: 280, duration: 120, color: '#5FA36A', weight: 1 },
    { name: 'Make e penteado', description: 'Maquiagem social e penteado.', price: 260, duration: 120, combo: ['Maquiagem social', 'Penteado'], weight: 3 },
    { name: 'Noiva completa', description: 'Maquiagem para noivas e penteado.', price: 650, duration: 180, combo: ['Maquiagem para noivas', 'Penteado'], weight: 1 },
  ],
  clients: FEM,
  weekly: [['07:00', '13:00'], null, ['10:00', '19:00'], ['10:00', '19:00'], ['10:00', '19:00'], ['10:00', '19:00'], ['07:00', '18:00']],
  expenses: [['Aluguel do estúdio', 'Aluguel e contas', 1800, 5], ['Maquiagens e pincéis', 'Materiais', 700, 10], ['Energia e internet', 'Aluguel e contas', 230, 15], ['Ensaio de fotos', 'Marketing', 350, 20]],
  expenseCategories: ['Materiais', 'Aluguel e contas', 'Cursos', 'Marketing', 'Deslocamento', 'Outros'],
  windowDays: 180,
  templates: tpl('Olá, {nome}! Aqui é do Nanda Make Studio', '💄', 'Podemos confirmar sua reserva? Responda *SIM* para confirmar. 😊', 'Venha com a pele limpa e hidratada. Qualquer imprevisto, avise por aqui!'),
};

export const PROFILES: Record<Slug, Profile> = { unhas: UNHAS, barbearia: BARBEARIA, cilios: CILIOS, salao: SALAO, maquiagem: MAQUIAGEM };
export const ORDER: Slug[] = ['unhas', 'barbearia', 'cilios', 'salao', 'maquiagem'];
