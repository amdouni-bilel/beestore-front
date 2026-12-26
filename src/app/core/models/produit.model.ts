/** Miroir de ProduitResponseDTO (backend). */
export interface Produit {
  id: number;
  nom: string;
  description: string | null;
  prix: number;
  stock: number;
  categorie: string | null;
  actif: boolean;
  dateCreation: string | null;
}

/** Miroir de ProduitRequestDTO (backend). */
export interface ProduitRequest {
  nom: string;
  description: string | null;
  prix: number;
  stock: number;
  categorie: string | null;
  actif: boolean;
}

/** Miroir de GlobalExceptionHandler.ErrorResponse (backend). */
export interface ApiError {
  status: number;
  message: string;
  timestamp: string;
  details: Record<string, string> | null;
}
