import locationsData from './locations.json';

interface RawState {
  name: string;
  cities: string[];
}

interface RawLocations {
  states: RawState[];
}

export interface GeographicCity {
  city: string;
  stateName: string;
  uf: string;
  baseSlug: string;
  canonicalSlug: string;
  isCapital: boolean;
}

export interface CityResolutionResult {
  city: GeographicCity | null;
  canonicalSlug: string | null;
  shouldRedirect: boolean;
  ambiguousMatches: GeographicCity[];
}

const STATE_NAME_TO_UF: Record<string, string> = {
  Acre: 'AC',
  Alagoas: 'AL',
  Amapá: 'AP',
  Amazonas: 'AM',
  Bahia: 'BA',
  Ceará: 'CE',
  'Distrito Federal': 'DF',
  'Espírito Santo': 'ES',
  Goiás: 'GO',
  Maranhão: 'MA',
  'Mato Grosso': 'MT',
  'Mato Grosso do Sul': 'MS',
  'Minas Gerais': 'MG',
  Pará: 'PA',
  Paraíba: 'PB',
  Paraná: 'PR',
  Pernambuco: 'PE',
  Piauí: 'PI',
  'Rio de Janeiro': 'RJ',
  'Rio Grande do Norte': 'RN',
  'Rio Grande do Sul': 'RS',
  Rondônia: 'RO',
  Roraima: 'RR',
  'Santa Catarina': 'SC',
  'São Paulo': 'SP',
  Sergipe: 'SE',
  Tocantins: 'TO',
};

/**
 * 27 Capitais do Brasil (UF -> slug base da capital) com prioridade absoluta.
 */
const CAPITAL_SLUG_BY_UF: Record<string, string> = {
  AC: 'rio-branco',
  AL: 'maceio',
  AP: 'macapa',
  AM: 'manaus',
  BA: 'salvador',
  CE: 'fortaleza',
  DF: 'brasilia',
  ES: 'vitoria',
  GO: 'goiania',
  MA: 'sao-luis',
  MT: 'cuiaba',
  MS: 'campo-grande',
  MG: 'belo-horizonte',
  PA: 'belem',
  PB: 'joao-pessoa',
  PR: 'curitiba',
  PE: 'recife',
  PI: 'teresina',
  RJ: 'rio-de-janeiro',
  RN: 'natal',
  RS: 'porto-alegre',
  RO: 'porto-velho',
  RR: 'boa-vista',
  SC: 'florianopolis',
  SP: 'sao-paulo',
  SE: 'aracaju',
  TO: 'palmas',
};

const CAPITAL_BASE_SLUGS = new Set(Object.values(CAPITAL_SLUG_BY_UF));

export function normalizeToSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface CityIndex {
  allCities: GeographicCity[];
  capitals: GeographicCity[];
  byCanonicalSlug: Map<string, GeographicCity>;
  byDisambiguatedSlug: Map<string, GeographicCity>;
  byBaseSlug: Map<string, GeographicCity[]>;
}

let cachedIndex: CityIndex | null = null;

function buildCityIndex(): CityIndex {
  if (cachedIndex) {
    return cachedIndex;
  }

  const raw = locationsData as RawLocations;
  const baseSlugCounts = new Map<string, number>();

  for (const state of raw.states) {
    for (const cityName of state.cities) {
      const baseSlug = normalizeToSlug(cityName);
      baseSlugCounts.set(baseSlug, (baseSlugCounts.get(baseSlug) ?? 0) + 1);
    }
  }

  const allCities: GeographicCity[] = [];
  const capitals: GeographicCity[] = [];
  const byCanonicalSlug = new Map<string, GeographicCity>();
  const byDisambiguatedSlug = new Map<string, GeographicCity>();
  const byBaseSlug = new Map<string, GeographicCity[]>();

  for (const state of raw.states) {
    const uf = STATE_NAME_TO_UF[state.name] ?? normalizeToSlug(state.name).toUpperCase();
    const ufLower = uf.toLowerCase();

    for (const cityName of state.cities) {
      const baseSlug = normalizeToSlug(cityName);
      const isCapital = CAPITAL_SLUG_BY_UF[uf] === baseSlug;
      const isUniqueBaseSlug = (baseSlugCounts.get(baseSlug) ?? 0) === 1;
      const hasCapitalCollision = CAPITAL_BASE_SLUGS.has(baseSlug) && !isCapital;

      // Capitais sempre usam slug limpo; municípios únicos (sem colisão com capital) também;
      // homônimos usam sufixo -uf (ex: bonito-pe, belem-pb).
      const canonicalSlug =
        isCapital || (isUniqueBaseSlug && !hasCapitalCollision)
          ? baseSlug
          : `${baseSlug}-${ufLower}`;

      const entry: GeographicCity = {
        city: cityName,
        stateName: state.name,
        uf,
        baseSlug,
        canonicalSlug,
        isCapital,
      };

      allCities.push(entry);
      if (isCapital) {
        capitals.push(entry);
      }

      byCanonicalSlug.set(canonicalSlug, entry);
      byDisambiguatedSlug.set(`${baseSlug}-${ufLower}`, entry);

      const list = byBaseSlug.get(baseSlug) ?? [];
      list.push(entry);
      byBaseSlug.set(baseSlug, list);
    }
  }

  // Ordenar cidades colocando capitais primeiro, depois alfabeticamente
  allCities.sort((a, b) => {
    if (a.isCapital !== b.isCapital) {
      return a.isCapital ? -1 : 1;
    }
    return a.city.localeCompare(b.city, 'pt-BR');
  });

  capitals.sort((a, b) => a.city.localeCompare(b.city, 'pt-BR'));

  cachedIndex = {
    allCities,
    capitals,
    byCanonicalSlug,
    byDisambiguatedSlug,
    byBaseSlug,
  };

  return cachedIndex;
}

/**
 * Resolve um slug de cidade (ex: 'recife', 'belem-pa', 'bonito-pe', 'bonito')
 * respeitando prioridade absoluta das 27 capitais e redirecionamento canônico.
 */
export function resolveGeographicCity(rawSlug: string): CityResolutionResult {
  const slug = normalizeToSlug(rawSlug);
  if (!slug) {
    return {
      city: null,
      canonicalSlug: null,
      shouldRedirect: false,
      ambiguousMatches: [],
    };
  }

  const index = buildCityIndex();

  // 1. Match direto pelo slug canônico (ex: 'belem', 'recife', 'bonito-pe', 'belem-pb')
  const direct = index.byCanonicalSlug.get(slug);
  if (direct) {
    return {
      city: direct,
      canonicalSlug: direct.canonicalSlug,
      shouldRedirect: false,
      ambiguousMatches: [],
    };
  }

  // 2. Match pelo slug com UF explícita quando o canônico não precisa de UF
  // Ex: 'belem-pa' -> redireciona para 'belem'; 'campinas-sp' -> redireciona para 'campinas'
  const disambiguated = index.byDisambiguatedSlug.get(slug);
  if (disambiguated) {
    return {
      city: disambiguated,
      canonicalSlug: disambiguated.canonicalSlug,
      shouldRedirect: disambiguated.canonicalSlug !== slug,
      ambiguousMatches: [],
    };
  }

  // 3. Slug base ambíguo (homônimo sem UF, ex: 'bonito')
  const matches = index.byBaseSlug.get(slug) ?? [];
  if (matches.length > 0) {
    return {
      city: null,
      canonicalSlug: null,
      shouldRedirect: false,
      ambiguousMatches: matches,
    };
  }

  return {
    city: null,
    canonicalSlug: null,
    shouldRedirect: false,
    ambiguousMatches: [],
  };
}

/**
 * Busca rápida de municípios para autocomplete (SmartSearchBar e formulário de oferta).
 */
export function searchCities(query: string, limit = 12): GeographicCity[] {
  const index = buildCityIndex();
  const normalizedQuery = normalizeToSlug(query).replace(/-/g, ' ');

  if (!normalizedQuery) {
    return index.capitals.slice(0, limit);
  }

  const prefixMatches: GeographicCity[] = [];
  const containsMatches: GeographicCity[] = [];

  for (const entry of index.allCities) {
    const normalizedCity = entry.baseSlug.replace(/-/g, ' ');
    const cityWithUf = `${normalizedCity} ${entry.uf.toLowerCase()}`;

    if (normalizedCity.startsWith(normalizedQuery)) {
      prefixMatches.push(entry);
    } else if (
      normalizedCity.includes(normalizedQuery) ||
      cityWithUf.includes(normalizedQuery)
    ) {
      containsMatches.push(entry);
    }

    if (prefixMatches.length >= limit) {
      break;
    }
  }

  return [...prefixMatches, ...containsMatches].slice(0, limit);
}

export function getFeaturedCapitals(): GeographicCity[] {
  return buildCityIndex().capitals;
}

export function getTotalBrazilianCities(): number {
  return buildCityIndex().allCities.length;
}
