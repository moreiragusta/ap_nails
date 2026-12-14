/**
 * Fotos reais (Unsplash, licença gratuita) de cada ramo. Arquivos em modelo/public/fotos/<ramo>/.
 * Lista com a origem de cada uma: modelo/FOTOS.md.
 * Os profissionais fictícios NÃO usam fotos de pessoas reais (ficam com a inicial).
 */
import type { Slug } from './types';

interface RamoPhotos {
  /** nome do serviço → número da foto */
  services: Record<string, string>;
  gallery: [string, string][];
  about: string;
  /** capa do cartão na página inicial */
  cover: string;
}

const P: Record<Slug, RamoPhotos> = {
  unhas: {
    services: {
      Manicure: 'unhas-04', Pedicure: 'unhas-09', 'Esmaltação em gel': 'unhas-06', 'Alongamento em fibra': 'unhas-07',
      'Manutenção do alongamento': 'unhas-13', 'Spa dos pés': 'unhas-11', 'Mão e pé': 'unhas-10', 'Gel e pé': 'unhas-08',
    },
    gallery: [
      ['unhas-02', 'Unhas rosa-claro com acabamento natural'], ['unhas-03', 'Unhas pretas com efeito tartaruga'],
      ['unhas-07', 'Alongamento com pontas marmorizadas'], ['unhas-08', 'Francesinha com glitter'],
      ['unhas-05', 'Manicure branca delicada'], ['unhas-12', 'Nossa parede de esmaltes'],
    ],
    about: 'unhas-01',
    cover: 'unhas-06',
  },
  barbearia: {
    services: {
      Corte: 'barbearia-02', Barba: 'barbearia-07', 'Corte infantil': 'barbearia-11', 'Pigmentação de barba': 'barbearia-10',
      'Sobrancelha na navalha': 'barbearia-06', Platinado: 'barbearia-04', 'Corte e barba': 'barbearia-09', Completo: 'barbearia-05',
    },
    gallery: [
      ['barbearia-04', 'Finalização com secador'], ['barbearia-06', 'Acabamento na navalha'], ['barbearia-07', 'Barba alinhada na tesoura'],
      ['barbearia-09', 'Corte na tesoura e pente'], ['barbearia-08', 'Cadeira clássica de barbeiro'], ['barbearia-05', 'Ferramentas da casa'],
    ],
    about: 'barbearia-01',
    cover: 'barbearia-01',
  },
  cilios: {
    services: {
      'Extensão fio a fio': 'cilios-01', 'Volume brasileiro': 'cilios-06', 'Manutenção de cílios': 'cilios-05', 'Lash lifting': 'cilios-03',
      'Design de sobrancelhas': 'cilios-07', 'Design com henna': 'cilios-11', 'Brow lamination': 'cilios-10',
      'Lifting e design': 'cilios-08', 'Olhar completo': 'cilios-04',
    },
    gallery: [
      ['cilios-03', 'Lash lifting com efeito natural'], ['cilios-06', 'Volume brasileiro'], ['cilios-02', 'Fios e pinça prontos para o atendimento'],
      ['cilios-11', 'Sobrancelhas com design'], ['cilios-10', 'Olhar realçado'], ['cilios-01', 'Aplicação fio a fio'],
    ],
    about: 'cilios-04',
    cover: 'cilios-03',
  },
  salao: {
    services: {
      'Corte feminino': 'salao-09', Escova: 'salao-02', Coloração: 'salao-11', Mechas: 'salao-05', Hidratação: 'salao-01',
      Progressiva: 'salao-10', Penteado: 'salao-08', Manicure: 'unhas-04', Pedicure: 'unhas-09',
      'Corte e escova': 'salao-03', 'Hidratação e escova': 'salao-12', 'Coloração e hidratação': 'salao-13', 'Mão e pé': 'unhas-02',
    },
    gallery: [
      ['salao-11', 'Coloração com papel alumínio'], ['salao-03', 'Ondas modeladas'], ['salao-12', 'Cor fantasia'],
      ['salao-08', 'Penteado para evento'], ['salao-04', 'Ambiente claro e tranquilo'], ['salao-07', 'Bancadas de atendimento'],
    ],
    about: 'salao-06',
    cover: 'salao-03',
  },
  maquiagem: {
    services: {
      'Maquiagem social': 'maquiagem-03', 'Maquiagem para madrinhas': 'maquiagem-05', 'Maquiagem para noivas': 'maquiagem-09',
      'Teste de noiva': 'maquiagem-08', Penteado: 'salao-08', 'Aula de automaquiagem': 'maquiagem-07',
      'Make e penteado': 'maquiagem-12', 'Noiva completa': 'maquiagem-10',
    },
    gallery: [
      ['maquiagem-08', 'Make para noiva'], ['maquiagem-12', 'Pele iluminada'], ['maquiagem-01', 'Produtos selecionados'],
      ['maquiagem-03', 'Sombra esfumada'], ['maquiagem-04', 'Paletas profissionais'], ['maquiagem-11', 'Nosso camarim'],
    ],
    about: 'maquiagem-06',
    cover: 'maquiagem-09',
  },
};

export const photoUrl = (file: string) => `/fotos/${file.split('-')[0]}/${file}.webp`;
export const photosOf = (slug: Slug) => P[slug];
