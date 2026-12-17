export interface OfferCategoryDefinition {
  id: string;
  label: string;
  chipLabel?: string;
  aliases: readonly string[];
  keywords: readonly string[];
  mlQuery: string;
  /** Preenchido com o ID oficial MLB (ex.: sites/MLB/categories) após certificação DevCenter */
  mlCategoryId?: string;
  supportsMlCatalog: boolean;
}

export interface SearchChipItem {
  id: string;
  label: string;
  kind: 'category' | 'discovery';
  mlQuery: string;
  categoryLabel?: string;
}

/**
 * Catálogo unificado de categorias do FazOfertas:
 * conecta seletor de Lojistas, Vitrine ML (/admin), chips da barra de busca e API do Mercado Livre.
 */
export const OFFER_CATEGORY_DEFINITIONS = [
  {
    id: 'alimentacao',
    label: 'Alimentação',
    chipLabel: '🍔 Alimentação',
    aliases: ['Alimentação', 'Alimentacao', 'Comida', 'Restaurantes'],
    keywords: ['alimentacao', 'comida', 'lanche', 'pizza', 'burger', 'hamburguer', 'restaurante', 'cafe', 'chocolate', 'doce'],
    mlQuery: 'alimentos cafe chocolate',
    mlCategoryId: 'MLB1403',
    supportsMlCatalog: true,
  },
  {
    id: 'mercado',
    label: 'Mercado e Bebidas',
    chipLabel: '🛒 Mercado',
    aliases: ['Mercado e Bebidas', 'Mercado', 'Supermercado'],
    keywords: ['mercado', 'supermercado', 'bebida', 'bebidas', 'cafe', 'cerveja', 'vinho', 'limpeza', 'despensa'],
    mlQuery: 'mercado bebidas limpeza',
    mlCategoryId: 'MLB1403',
    supportsMlCatalog: true,
  },
  {
    id: 'eletronicos',
    label: 'Eletrônicos e Celulares',
    chipLabel: '📱 Eletrônicos',
    aliases: ['Eletrônicos e Celulares', 'Eletrônicos', 'Eletronicos', 'Celulares'],
    keywords: ['eletronico', 'eletronicos', 'celular', 'smartphone', 'iphone', 'samsung', 'xiaomi', 'tv', 'fone', 'audio', 'tablet', 'relogio'],
    mlQuery: 'eletronicos celular smartphone',
    mlCategoryId: 'MLB1051',
    supportsMlCatalog: true,
  },
  {
    id: 'games',
    label: 'Games e Informática',
    chipLabel: '🎮 Games & Tech',
    aliases: ['Games e Informática', 'Games e Tech', 'Informática', 'Games'],
    keywords: ['game', 'gamer', 'games', 'notebook', 'computador', 'pc', 'console', 'playstation', 'xbox', 'teclado', 'mouse', 'monitor', 'impressora'],
    mlQuery: 'gamer notebook informatica',
    mlCategoryId: 'MLB1144',
    supportsMlCatalog: true,
  },
  {
    id: 'casa',
    label: 'Casa e Decoração',
    chipLabel: '🏠 Casa & Cozinha',
    aliases: ['Casa e Decoração', 'Casa e Cozinha', 'Casa'],
    keywords: ['casa', 'cozinha', 'decoracao', 'movel', 'moveis', 'panela', 'panelas', 'cama', 'mesa', 'banho', 'robo', 'aspirador', 'eletrodomestico'],
    mlQuery: 'casa cozinha decoracao',
    mlCategoryId: 'MLB1574',
    supportsMlCatalog: true,
  },
  {
    id: 'moda',
    label: 'Moda e Acessórios',
    chipLabel: '👗 Moda',
    aliases: ['Moda e Acessórios', 'Moda', 'Roupas e Calçados'],
    keywords: ['moda', 'roupa', 'roupas', 'tenis', 'calcado', 'sapato', 'bolsa', 'camisa', 'vestido', 'jaqueta', 'acessorio'],
    mlQuery: 'moda tenis roupas',
    mlCategoryId: 'MLB1430',
    supportsMlCatalog: true,
  },
  {
    id: 'beleza',
    label: 'Beleza e Saúde',
    chipLabel: '💄 Beleza & Saúde',
    aliases: ['Beleza e Saúde', 'Beleza', 'Saúde'],
    keywords: ['beleza', 'perfume', 'maquiagem', 'saude', 'skincare', 'shampoo', 'creme', 'suplemento', 'vitamina'],
    mlQuery: 'beleza perfume saude',
    mlCategoryId: 'MLB1246',
    supportsMlCatalog: true,
  },
  {
    id: 'ferramentas',
    label: 'Ferramentas e Construção',
    chipLabel: '🔧 Ferramentas',
    aliases: ['Ferramentas e Construção', 'Ferramentas', 'Construção'],
    keywords: ['ferramenta', 'ferramentas', 'furadeira', 'parafusadeira', 'lavadora', 'alta pressao', 'construcao', 'obra', 'chave', 'serra'],
    mlQuery: 'ferramentas furadeira lavadora',
    mlCategoryId: 'MLB263532',
    supportsMlCatalog: true,
  },
  {
    id: 'esportes',
    label: 'Esportes e Lazer',
    chipLabel: '🏋️ Esportes',
    aliases: ['Esportes e Lazer', 'Esportes', 'Lazer e Eventos', 'Fitness'],
    keywords: ['esporte', 'esportes', 'academia', 'bike', 'bicicleta', 'fitness', 'camping', 'lazer', 'treino', 'corrida'],
    mlQuery: 'esporte academia bicicleta',
    mlCategoryId: 'MLB1276',
    supportsMlCatalog: true,
  },
  {
    id: 'automotivo',
    label: 'Automotivo',
    chipLabel: '🚗 Automotivo',
    aliases: ['Automotivo', 'Carros e Motos', 'Acessórios para Veículos'],
    keywords: ['automotivo', 'carro', 'moto', 'pneu', 'capacete', 'oleo', 'farol', 'aspirador automotivo'],
    mlQuery: 'automotivo carro moto',
    mlCategoryId: 'MLB5672',
    supportsMlCatalog: true,
  },
  {
    id: 'pets',
    label: 'Pets',
    chipLabel: '🐾 Pets',
    aliases: ['Pets', 'Pet Shop', 'Animais'],
    keywords: ['pet', 'pets', 'racao', 'cachorro', 'gato', 'petshop', 'coleira', 'areia'],
    mlQuery: 'pets racao cachorro gato',
    mlCategoryId: 'MLB1071',
    supportsMlCatalog: true,
  },
  {
    id: 'presentes',
    label: 'Presentes e Brinquedos',
    chipLabel: '🎉 Presentes',
    aliases: ['Presentes e Brinquedos', 'Presentes', 'Brinquedos', 'Natal'],
    keywords: ['presente', 'presentes', 'brinquedo', 'brinquedos', 'natal', 'arvore', 'kit', 'festa', 'decoracao natal'],
    mlQuery: 'presente brinquedo kit',
    mlCategoryId: 'MLB1132',
    supportsMlCatalog: true,
  },
  {
    id: 'servicos',
    label: 'Serviços Locais',
    chipLabel: '🛠️ Serviços',
    aliases: ['Serviços Locais', 'Serviços', 'Servicos'],
    keywords: ['servico', 'servicos', 'conserto', 'manutencao', 'frete', 'aula', 'estetica', 'barbearia', 'instalacao'],
    mlQuery: 'oferta do dia',
    mlCategoryId: 'MLB1540',
    supportsMlCatalog: false,
  },
  {
    id: 'outros',
    label: 'Outros',
    aliases: ['Outros', 'Geral'],
    keywords: [],
    mlQuery: 'oferta do dia',
    mlCategoryId: 'MLB1953',
    supportsMlCatalog: true,
  },
] as const satisfies readonly OfferCategoryDefinition[];

export const OFFER_CATEGORIES = [
  'Alimentação',
  'Mercado e Bebidas',
  'Eletrônicos e Celulares',
  'Games e Informática',
  'Casa e Decoração',
  'Moda e Acessórios',
  'Beleza e Saúde',
  'Ferramentas e Construção',
  'Esportes e Lazer',
  'Automotivo',
  'Pets',
  'Presentes e Brinquedos',
  'Serviços Locais',
  'Outros',
] as const;

export type OfferCategory = (typeof OFFER_CATEGORIES)[number];

export const SEARCH_CHIPS: readonly SearchChipItem[] = [
  {
    id: 'em-alta',
    label: '🔥 Em Alta',
    kind: 'discovery',
    mlQuery: 'oferta do dia',
  },
  {
    id: 'eletronicos',
    label: '📱 Eletrônicos',
    kind: 'category',
    mlQuery: 'eletronicos celular smartphone',
    categoryLabel: 'Eletrônicos e Celulares',
  },
  {
    id: 'casa',
    label: '🏠 Casa & Cozinha',
    kind: 'category',
    mlQuery: 'casa cozinha decoracao',
    categoryLabel: 'Casa e Decoração',
  },
  {
    id: 'moda',
    label: '👗 Moda',
    kind: 'category',
    mlQuery: 'moda tenis roupas',
    categoryLabel: 'Moda e Acessórios',
  },
  {
    id: 'relampago',
    label: '⚡ Ofertas Relâmpago',
    kind: 'discovery',
    mlQuery: 'promocao relampago',
  },
  {
    id: 'alimentacao',
    label: '🍔 Alimentação',
    kind: 'category',
    mlQuery: 'alimentos cafe chocolate',
    categoryLabel: 'Alimentação',
  },
  {
    id: 'mercado',
    label: '🛒 Mercado',
    kind: 'category',
    mlQuery: 'mercado bebidas limpeza',
    categoryLabel: 'Mercado e Bebidas',
  },
  {
    id: 'beleza',
    label: '💄 Beleza & Saúde',
    kind: 'category',
    mlQuery: 'beleza perfume saude',
    categoryLabel: 'Beleza e Saúde',
  },
  {
    id: 'ferramentas',
    label: '🔧 Ferramentas',
    kind: 'category',
    mlQuery: 'ferramentas furadeira lavadora',
    categoryLabel: 'Ferramentas e Construção',
  },
  {
    id: 'pets',
    label: '🐾 Pets',
    kind: 'category',
    mlQuery: 'pets racao cachorro gato',
    categoryLabel: 'Pets',
  },
  {
    id: 'games',
    label: '🎮 Games & Tech',
    kind: 'category',
    mlQuery: 'gamer notebook informatica',
    categoryLabel: 'Games e Informática',
  },
  {
    id: 'esportes',
    label: '🏋️ Esportes',
    kind: 'category',
    mlQuery: 'esporte academia bicicleta',
    categoryLabel: 'Esportes e Lazer',
  },
  {
    id: 'automotivo',
    label: '🚗 Automotivo',
    kind: 'category',
    mlQuery: 'automotivo carro moto',
    categoryLabel: 'Automotivo',
  },
  {
    id: 'presentes',
    label: '🎉 Presentes',
    kind: 'category',
    mlQuery: 'presente brinquedo kit',
    categoryLabel: 'Presentes e Brinquedos',
  },
  {
    id: 'servicos',
    label: '🛠️ Serviços',
    kind: 'category',
    mlQuery: 'oferta do dia',
    categoryLabel: 'Serviços Locais',
  },
];

function normalizeCategoryKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function findOfferCategoryDefinition(
  rawValue?: string | null
): OfferCategoryDefinition | undefined {
  if (!rawValue) return undefined;
  const target = normalizeCategoryKey(rawValue);
  if (!target) return undefined;

  return OFFER_CATEGORY_DEFINITIONS.find(
    (def) =>
      def.id === target ||
      normalizeCategoryKey(def.label) === target ||
      def.aliases.some((alias) => normalizeCategoryKey(alias) === target)
  );
}

export function normalizeOfferCategoryLabel(rawValue?: string | null): OfferCategory {
  const found = findOfferCategoryDefinition(rawValue);
  return (found?.label as OfferCategory | undefined) ?? 'Outros';
}

export function findSearchChipById(chipId?: string | null): SearchChipItem | undefined {
  if (!chipId) return undefined;
  const normalized = chipId.trim().toLowerCase();
  return SEARCH_CHIPS.find((chip) => chip.id === normalized);
}
