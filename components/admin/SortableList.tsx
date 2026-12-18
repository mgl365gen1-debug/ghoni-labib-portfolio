"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { moveItem } from "@/lib/admin/reorder";

// Daftar yang bisa diurutkan: drag-and-drop (pegang ikon ⠿) dan tombol naik/turun untuk keyboard.
export function SortableList<T extends { id: string }>({
  items,
  label,
  onReorder,
  render,
  disabled = false,
}: {
  items: T[];
  label: string;
  disabled?: boolean;
  onReorder: (orderedIds: string[]) => Promise<{ ok: boolean; error?: string }>;
  render: (item: T, index: number) => ReactNode;
}) {
  // Urutan sementara hanya dipakai selama reorder berlangsung. Konten item selalu dibaca dari
  // props `items`, sehingga input di dalam item tidak tertinggal satu render saat diketik.
  const [pendingOrder, setPendingOrder] = useState<T[] | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dragFrom = useRef<number | null>(null);
  const order = pendingOrder ?? items;

  useEffect(() => {
    setPendingOrder(null);
  }, [items]);

  function commit(next: T[]) {
    setPendingOrder(next);
    setMessage(null);
    startTransition(async () => {
      const res = await onReorder(next.map((i) => i.id));
      if (!res.ok) {
        setPendingOrder(null);
        setMessage(res.error ?? "Gagal menyimpan urutan.");
      }
    });
  }

  const locked = disabled || pending;

  return (
    <div>
      <ol className="sortable" aria-label={label}>
        {order.map((item, index) => (
          <li
            key={item.id}
            className={`sortable-item${dragging === index ? " is-dragging" : ""}`}
            onDragOver={(e) => {
              if (dragFrom.current !== null) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const from = dragFrom.current;
              dragFrom.current = null;
              setDragging(null);
              if (from !== null && from !== index) commit(moveItem(order, from, index));
            }}
          >
            <span
              className="drag-handle"
              draggable={!locked}
              aria-hidden="true"
              title="Seret untuk mengurutkan"
              onDragStart={(e) => {
                dragFrom.current = index;
                setDragging(index);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", item.id);
              }}
              onDragEnd={() => {
                dragFrom.current = null;
                setDragging(null);
              }}
            >
              ⠿
            </span>
            <div className="sortable-body">{render(item, index)}</div>
            <div className="sortable-actions">
              <button
                type="button"
                className="icon-btn"
                disabled={locked || index === 0}
                onClick={() => commit(moveItem(order, index, index - 1))}
                aria-label={`Pindahkan ${label} ${index + 1} ke atas`}
              >
                ↑
              </button>
              <button
                type="button"
                className="icon-btn"
                disabled={locked || index === order.length - 1}
                onClick={() => commit(moveItem(order, index, index + 1))}
                aria-label={`Pindahkan ${label} ${index + 1} ke bawah`}
              >
                ↓
              </button>
            </div>
          </li>
        ))}
      </ol>
      {message && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
