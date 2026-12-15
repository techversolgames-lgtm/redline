export interface CatalogProduct {
  sku: string;
  name: string;
  price: number;
}

export interface CatalogModel {
  id: string;
  label: string;
  products: CatalogProduct[];
}

export interface CatalogMake {
  id: string;
  models: CatalogModel[];
}

export interface CatalogFile {
  makes: CatalogMake[];
  models: CatalogModel[];
}

let cached: CatalogFile | null = null;

export async function loadCatalog() {
  if (cached?.makes.length) return cached;
  const response = await fetch("/catalog.json", { cache: "no-store" });
  const data = (await response.json()) as Partial<CatalogFile>;
  const file: CatalogFile = { makes: data.makes ?? [], models: data.models ?? [] };
  if (file.makes.length) cached = file;
  return file;
}

export function findModel(file: CatalogFile, make: string, modelId: string) {
  const scoped = file.makes.find((item) => item.id === make)?.models.find((item) => item.id === modelId);
  const broad = file.models.find((item) => item.id === modelId);
  if (scoped?.products.length) return scoped;
  if (broad?.products.length) return broad;
  return scoped ?? broad;
}
