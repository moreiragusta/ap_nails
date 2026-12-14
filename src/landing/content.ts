/*
 * Conteúdo fixo da landing — mantido pela NUKKI.
 * Serviços, preços, horários, endereço, contatos e o nome da profissional vêm do painel.
 *
 * Voz: primeira pessoa (a profissional falando com a cliente), igual ao "Sobre mim".
 * O nome aparece só na logo e uma vez no "Sobre mim" — evite repetir nos outros textos.
 */

export const content = {
  /** Nome completo usado no texto alternativo da logo e da foto do "Sobre mim". */
  ownerFullName: 'Amanda Penteado',
  headline: 'Unhas bem cuidadas também são autoestima',
  intro: 'Atendimento individual e com hora marcada. Escolha o serviço, veja os horários livres e agende em menos de um minuto.',
  /** Logo em imagem; null = o site mostra o nome do negócio em letras. */
  logo: '/brand/logo.webp' as string | null,
  /** Frase do rodapé, abaixo do nome do estúdio. */
  footerTagline: 'Nail design com hora marcada',

  about: {
    title: 'Sobre mim',
    // TODO(NUKKI): substituir pela foto e pelo texto enviados pela Amanda.
    photo: '/gallery/trabalho-2.webp',
    /** {nome} = primeiro nome cadastrado no painel. */
    paragraphs: [
      'Oi, eu sou a {nome}! Cuido de cada atendimento com calma e atenção, porque acredito que unhas bem-feitas mudam o jeito como a gente se sente.',
      'Trabalho com manicure, esmaltação em gel e alongamento, sempre com materiais de qualidade e todo o cuidado com a higiene. Aqui, o horário é só seu.',
    ],
  },

  // TODO(NUKKI): trocar pelas fotos originais em alta resolução (formato WebP, ~1200px).
  gallery: [
    { src: '/gallery/trabalho-1.webp', alt: 'Unhas nude com francesinha e uma unha com glitter rosé' },
    { src: '/gallery/trabalho-2.webp', alt: 'Francesinha clássica em unhas quadradas' },
    { src: '/gallery/trabalho-3.webp', alt: 'Esmaltação malva com detalhe em folha de ouro' },
    { src: '/gallery/trabalho-4.webp', alt: 'Unhas amendoadas em tons nude e rosé' },
  ],

  // TODO(NUKKI): confirmar as regras com a Amanda.
  faq: [
    {
      q: 'Como confirmo meu horário?',
      a: 'Depois que você agenda pelo site, eu te chamo no WhatsApp para confirmar. É só responder à mensagem.',
    },
    {
      q: 'Preciso cancelar ou remarcar. Como faço?',
      a: 'Me chame no WhatsApp com a maior antecedência possível. Assim o horário fica livre para outra cliente.',
    },
    {
      q: 'Quais formas de pagamento são aceitas?',
      a: 'Pix, dinheiro e cartão de débito ou crédito (por aproximação).',
    },
    {
      q: 'E se eu me atrasar?',
      a: 'Me avise pelo WhatsApp. Como os horários são encaixados um após o outro, atrasos longos podem exigir remarcação.',
    },
    {
      q: 'Quanto tempo dura a esmaltação em gel?',
      a: 'Em média, de 2 a 3 semanas, dependendo dos cuidados e do crescimento das unhas.',
    },
  ],

  privacyNote: 'Seu nome e seu WhatsApp são usados apenas para combinar o seu atendimento.',
  // TODO(NUKKI): apontar para o site da NUKKI quando estiver no ar.
  credit: { label: 'Desenvolvido por NUKKI', href: '#' },
};
