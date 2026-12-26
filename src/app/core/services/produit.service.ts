import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiError, Produit, ProduitRequest } from '../models/produit.model';

@Injectable({ providedIn: 'root' })
export class ProduitService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/produits`;

  getAll(): Observable<Produit[]> {
    return this.http.get<Produit[]>(this.baseUrl).pipe(catchError(this.handle));
  }

  getById(id: number): Observable<Produit> {
    return this.http.get<Produit>(`${this.baseUrl}/${id}`).pipe(catchError(this.handle));
  }

  create(body: ProduitRequest): Observable<Produit> {
    return this.http.post<Produit>(this.baseUrl, body).pipe(catchError(this.handle));
  }

  update(id: number, body: ProduitRequest): Observable<Produit> {
    return this.http.put<Produit>(`${this.baseUrl}/${id}`, body).pipe(catchError(this.handle));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(catchError(this.handle));
  }

  search(criteria: { nom?: string; categorie?: string }): Observable<Produit[]> {
    let params = new HttpParams();
    if (criteria.categorie) params = params.set('categorie', criteria.categorie);
    if (criteria.nom) params = params.set('nom', criteria.nom);
    return this.http
      .get<Produit[]>(`${this.baseUrl}/search`, { params })
      .pipe(catchError(this.handle));
  }

  /** Normalise toute erreur HTTP en ApiError lisible par l'UI. */
  private handle = (err: HttpErrorResponse) => {
    const apiError: ApiError =
      err.status === 0
        ? {
            status: 0,
            message: "Impossible de joindre l'API. Vérifiez que le backend tourne sur le port 8080.",
            timestamp: new Date().toISOString(),
            details: null,
          }
        : {
            status: err.status,
            message: err.error?.message ?? err.message,
            timestamp: err.error?.timestamp ?? new Date().toISOString(),
            details: err.error?.details ?? null,
          };
    return throwError(() => apiError);
  };
}
