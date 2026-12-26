import { ChangeDetectionStrategy, Component, computed, inject, input, signal, OnInit } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ProduitService } from '../../../core/services/produit.service';
import { ToastService } from '../../../core/services/toast.service';
import { ApiError, ProduitRequest } from '../../../core/models/produit.model';
import { Icon } from '../../../shared/icon/icon';

@Component({
  selector: 'app-produit-form',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './produit-form.html',
  styleUrl: './produit-form.scss',
})
export class ProduitForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ProduitService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Paramètre de route `:id` (absent en création). */
  readonly id = input<string>();

  protected readonly modeEdition = computed(() => !!this.id());
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly erreurGlobale = signal<string | null>(null);
  protected readonly categoriesConnues = signal<string[]>([]);

  // Règles identiques à ProduitRequestDTO côté backend
  protected readonly form = this.fb.group({
    nom: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(500)]],
    prix: [null as number | null, [Validators.required, Validators.min(0.01)]],
    stock: [0 as number | null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    categorie: ['', [Validators.maxLength(100)]],
    actif: [true],
  });

  ngOnInit() {
    this.api.getAll().subscribe({
      next: (list) =>
        this.categoriesConnues.set(
          [...new Set(list.map((p) => p.categorie).filter((c): c is string => !!c))].sort(),
        ),
      error: () => {},
    });

    const id = this.id();
    if (!id) return;
    this.loading.set(true);
    this.api.getById(+id).subscribe({
      next: (p) => {
        this.form.patchValue({
          nom: p.nom,
          description: p.description ?? '',
          prix: p.prix,
          stock: p.stock,
          categorie: p.categorie ?? '',
          actif: p.actif,
        });
        this.loading.set(false);
      },
      error: (e: ApiError) => {
        this.toast.error(e.message);
        this.router.navigate(['/produits']);
      },
    });
  }

  protected erreur(champ: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[champ];
    if (!c.touched || !c.errors) return null;
    const e = c.errors;
    if (e['server']) return e['server'];
    if (e['required']) return 'Ce champ est obligatoire.';
    if (e['minlength']) return `Au moins ${e['minlength'].requiredLength} caractères.`;
    if (e['maxlength']) return `Au plus ${e['maxlength'].requiredLength} caractères.`;
    if (e['min']) return champ === 'prix' ? 'Le prix doit être strictement positif.' : 'La valeur ne peut pas être négative.';
    if (e['pattern']) return 'Veuillez saisir un nombre entier.';
    return 'Valeur invalide.';
  }

  protected enregistrer() {
    this.erreurGlobale.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: ProduitRequest = {
      nom: v.nom.trim(),
      description: v.description.trim() || null,
      prix: Number(v.prix),
      stock: Number(v.stock),
      categorie: v.categorie.trim() || null,
      actif: v.actif,
    };

    this.saving.set(true);
    const id = this.id();
    const req$ = id ? this.api.update(+id, body) : this.api.create(body);
    req$.subscribe({
      next: (p) => {
        this.toast.success(id ? `« ${p.nom} » a été mis à jour.` : `« ${p.nom} » a été créé.`);
        this.router.navigate(['/produits', p.id]);
      },
      error: (e: ApiError) => {
        this.saving.set(false);
        // Erreurs de validation renvoyées par GlobalExceptionHandler → affichées sous chaque champ
        if (e.status === 400 && e.details) {
          for (const [champ, msg] of Object.entries(e.details)) {
            const ctrl = this.form.get(champ);
            ctrl?.setErrors({ server: msg });
            ctrl?.markAsTouched();
          }
        }
        this.erreurGlobale.set(e.message);
      },
    });
  }
}
