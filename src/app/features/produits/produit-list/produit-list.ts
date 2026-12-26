import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProduitService } from '../../../core/services/produit.service';
import { ToastService } from '../../../core/services/toast.service';
import { ApiError, Produit } from '../../../core/models/produit.model';
import { Icon } from '../../../shared/icon/icon';
import { ConfirmDialog } from '../../../shared/confirm-dialog/confirm-dialog';

type SortKey = 'nom' | 'categorie' | 'prix' | 'stock' | 'dateCreation';
type StatutFiltre = 'tous' | 'actifs' | 'inactifs' | 'rupture';

const STOCK_FAIBLE = 5;

@Component({
  selector: 'app-produit-list',
  imports: [RouterLink, CurrencyPipe, DatePipe, DecimalPipe, Icon, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './produit-list.html',
  styleUrl: './produit-list.scss',
})
export class ProduitList {
  private readonly api = inject(ProduitService);
  private readonly toast = inject(ToastService);

  protected readonly stockFaible = STOCK_FAIBLE;
  protected readonly pageSize = 8;

  // --- état
  protected readonly produits = signal<Produit[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly recherche = signal('');
  protected readonly categorie = signal('');
  protected readonly statut = signal<StatutFiltre>('tous');
  protected readonly sortKey = signal<SortKey>('dateCreation');
  protected readonly sortDir = signal<1 | -1>(-1);
  protected readonly page = signal(1);
  protected readonly aSupprimer = signal<Produit | null>(null);
  protected readonly suppressionEnCours = signal(false);

  // --- dérivés
  protected readonly categories = computed(() =>
    [...new Set(this.produits().map((p) => p.categorie).filter((c): c is string => !!c))].sort(),
  );

  protected readonly stats = computed(() => {
    const list = this.produits();
    return {
      total: list.length,
      actifs: list.filter((p) => p.actif).length,
      valeurStock: list.reduce((s, p) => s + p.prix * p.stock, 0),
      ruptures: list.filter((p) => p.stock === 0).length,
      categories: this.categories().length,
    };
  });

  protected readonly filtres = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const cat = this.categorie();
    const statut = this.statut();
    const key = this.sortKey();
    const dir = this.sortDir();

    return this.produits()
      .filter((p) => !q || p.nom.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q))
      .filter((p) => !cat || p.categorie === cat)
      .filter((p) =>
        statut === 'actifs' ? p.actif : statut === 'inactifs' ? !p.actif : statut === 'rupture' ? p.stock === 0 : true,
      )
      .sort((a, b) => {
        const va = a[key] ?? '';
        const vb = b[key] ?? '';
        return (typeof va === 'number' && typeof vb === 'number'
          ? va - vb
          : String(va).localeCompare(String(vb), 'fr')) * dir;
      });
  });

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtres().length / this.pageSize)));
  protected readonly pageCourante = computed(() => Math.min(this.page(), this.totalPages()));
  protected readonly visibles = computed(() => {
    const start = (this.pageCourante() - 1) * this.pageSize;
    return this.filtres().slice(start, start + this.pageSize);
  });
  protected readonly filtresActifs = computed(
    () => !!this.recherche() || !!this.categorie() || this.statut() !== 'tous',
  );

  constructor() {
    this.charger();
  }

  protected charger() {
    this.loading.set(true);
    this.error.set(null);
    this.api.getAll().subscribe({
      next: (list) => {
        this.produits.set(list);
        this.loading.set(false);
      },
      error: (e: ApiError) => {
        this.error.set(e.message);
        this.loading.set(false);
      },
    });
  }

  protected trier(key: SortKey) {
    if (this.sortKey() === key) this.sortDir.update((d) => (d === 1 ? -1 : 1));
    else {
      this.sortKey.set(key);
      this.sortDir.set(1);
    }
  }

  protected setFiltre<T>(setter: (v: T) => void, value: T) {
    setter(value);
    this.page.set(1);
  }

  protected reinitialiser() {
    this.recherche.set('');
    this.categorie.set('');
    this.statut.set('tous');
    this.page.set(1);
  }

  protected confirmerSuppression() {
    const p = this.aSupprimer();
    if (!p) return;
    this.suppressionEnCours.set(true);
    this.api.delete(p.id).subscribe({
      next: () => {
        this.produits.update((list) => list.filter((x) => x.id !== p.id));
        this.toast.success(`« ${p.nom} » a été supprimé.`);
        this.aSupprimer.set(null);
        this.suppressionEnCours.set(false);
      },
      error: (e: ApiError) => {
        this.toast.error(e.message);
        this.suppressionEnCours.set(false);
      },
    });
  }

  protected readonly setRecherche = (v: string) => this.recherche.set(v);
  protected readonly setCategorie = (v: string) => this.categorie.set(v);
  protected readonly setStatut = (v: StatutFiltre) => this.statut.set(v);
}
