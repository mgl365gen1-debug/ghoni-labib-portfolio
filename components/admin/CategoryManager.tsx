"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  createCategory,
  createSubcategory,
  deleteCategory,
  deleteSubcategory,
  renameCategory,
  renameSubcategory,
  reorderCategories,
  reorderSubcategories,
} from "@/lib/actions/categories";
import { SortableList } from "./SortableList";

export interface CategoryNode {
  id: string;
  name: string;
  projectCount: number;
  subcategories: { id: string; name: string; projectCount: number }[];
}

export function CategoryManager({ categories }: { categories: CategoryNode[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<{ ok: boolean; error?: string }>, onDone?: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await task();
      if (!res.ok) setError(res.error ?? "Aksi gagal.");
      else onDone?.();
      router.refresh();
    });
  }

  return (
    <div className="category-layout">
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      <section className="admin-panel" aria-labelledby="new-cat-title">
        <h2 id="new-cat-title">Tambah kategori</h2>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const name = newCategory;
            run(() => createCategory(name), () => setNewCategory(""));
          }}
        >
          <label htmlFor="new-cat" className="sr-only">
            Nama kategori
          </label>
          <input id="new-cat" value={newCategory} maxLength={80} onChange={(e) => setNewCategory(e.target.value)} placeholder="Contoh: Branding & Logo" />
          <button type="submit" className="btn btn-primary" disabled={pending || newCategory.trim() === ""}>
            Tambah
          </button>
        </form>
      </section>

      <section className="admin-panel" aria-labelledby="cat-list-title">
        <h2 id="cat-list-title">Kategori dan subkategori</h2>
        <p className="muted">Urutan kategori menentukan urutan tombol filter di halaman Portfolio.</p>
        {categories.length === 0 ? (
          <p className="muted">Belum ada kategori.</p>
        ) : (
          <SortableList
            items={categories}
            label="kategori"
            onReorder={(ids) => reorderCategories(ids)}
            render={(cat) => (
              <CategoryRow
                cat={cat}
                disabled={pending}
                onRename={(name) => run(() => renameCategory(cat.id, name))}
                onDelete={() => {
                  const msg = cat.projectCount > 0
                    ? `Hapus kategori "${cat.name}"? ${cat.projectCount} proyek di dalamnya tidak lagi memiliki kategori.`
                    : `Hapus kategori "${cat.name}"?`;
                  if (window.confirm(msg)) run(() => deleteCategory(cat.id));
                }}
                onAddSub={(name, done) => run(() => createSubcategory(cat.id, name), done)}
                onRenameSub={(id, name) => run(() => renameSubcategory(id, name))}
                onDeleteSub={(id, name) => {
                  if (window.confirm(`Hapus subkategori "${name}"?`)) run(() => deleteSubcategory(id));
                }}
                onReorderSub={(ids) => reorderSubcategories(cat.id, ids)}
              />
            )}
          />
        )}
      </section>
    </div>
  );
}

function CategoryRow({
  cat,
  disabled,
  onRename,
  onDelete,
  onAddSub,
  onRenameSub,
  onDeleteSub,
  onReorderSub,
}: {
  cat: CategoryNode;
  disabled: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
  onAddSub: (name: string, done: () => void) => void;
  onRenameSub: (id: string, name: string) => void;
  onDeleteSub: (id: string, name: string) => void;
  onReorderSub: (ids: string[]) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [name, setName] = useState(cat.name);
  const [subName, setSubName] = useState("");

  return (
    <div className="cat-row">
      <div className="cat-row-head">
        <input
          aria-label="Nama kategori"
          value={name}
          maxLength={80}
          disabled={disabled}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            const next = name.trim();
            if (next && next !== cat.name) onRename(next);
            else setName(cat.name);
          }}
        />
        <span className="muted">{cat.projectCount} proyek</span>
        <button type="button" className="link-danger" disabled={disabled} onClick={onDelete}>
          Hapus
        </button>
      </div>

      {cat.subcategories.length > 0 && (
        <div className="subcat-list">
          <SortableList
            items={cat.subcategories}
            label="subkategori"
            onReorder={onReorderSub}
            render={(sub) => (
              <SubRow sub={sub} disabled={disabled} onRename={(n) => onRenameSub(sub.id, n)} onDelete={() => onDeleteSub(sub.id, sub.name)} />
            )}
          />
        </div>
      )}

      <form
        className="inline-form subcat-form"
        onSubmit={(e) => {
          e.preventDefault();
          const value = subName.trim();
          if (value) onAddSub(value, () => setSubName(""));
        }}
      >
        <label htmlFor={`sub-${cat.id}`} className="sr-only">
          Nama subkategori untuk {cat.name}
        </label>
        <input
          id={`sub-${cat.id}`}
          value={subName}
          maxLength={80}
          placeholder="Tambah subkategori"
          onChange={(e) => setSubName(e.target.value)}
        />
        <button type="submit" className="btn btn-ghost" disabled={disabled || subName.trim() === ""}>
          Tambah
        </button>
      </form>
    </div>
  );
}

function SubRow({
  sub,
  disabled,
  onRename,
  onDelete,
}: {
  sub: { id: string; name: string; projectCount: number };
  disabled: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(sub.name);
  return (
    <div className="sub-row">
      <input
        aria-label="Nama subkategori"
        value={name}
        maxLength={80}
        disabled={disabled}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          const next = name.trim();
          if (next && next !== sub.name) onRename(next);
          else setName(sub.name);
        }}
      />
      <span className="muted">{sub.projectCount} proyek</span>
      <button type="button" className="link-danger" disabled={disabled} onClick={onDelete}>
        Hapus
      </button>
    </div>
  );
}
