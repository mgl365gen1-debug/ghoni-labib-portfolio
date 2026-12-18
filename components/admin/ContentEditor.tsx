"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { discardSettingDraft, publishSetting, saveSettingDraft } from "@/lib/actions/content";
import { CTA_LABEL, CTA_TARGETS, type CtaTarget } from "@/lib/cta";
import type { AboutContent, CollageSlot, ContactContent, HomeContent, SeoContent, Service, SocialLinks } from "@/lib/types";
import { useAutosave } from "./hooks/useAutosave";
import { SaveStatus } from "./SaveStatus";
import { SortableList } from "./SortableList";

type SettingKey = "home" | "about" | "contact" | "socials" | "seo" | "services";
type Value = HomeContent | AboutContent | ContactContent | SocialLinks | SeoContent | Service[];

export const CONTENT_TITLES: Record<SettingKey, string> = {
  home: "Homepage",
  about: "About Me",
  contact: "Contact",
  socials: "Media Sosial",
  seo: "SEO",
  services: "Services",
};

export interface ProjectOption {
  id: string;
  title: string;
}

interface Props {
  settingKey: SettingKey;
  published: Value;
  initialDraft: Value | null;
  projectOptions: ProjectOption[];
}

export function ContentEditor({ settingKey, published, initialDraft, projectOptions }: Props) {
  const router = useRouter();
  const [value, setValue] = useState<Value>(initialDraft ?? published);
  const [hasDraft, setHasDraft] = useState(initialDraft !== null);
  const [formKey, setFormKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<"ok" | "error">("ok");
  const [discarding, startDiscard] = useTransition();
  const dirty = useRef(false);

  const autosave = useAutosave<Value>(async (next) => {
    const res = await saveSettingDraft(settingKey, next);
    if (res.ok) setHasDraft(true);
    return res;
  });

  useEffect(() => {
    if (!dirty.current) return;
    dirty.current = false;
    autosave.schedule(value);
    // Penjadwalan hanya dipicu oleh perubahan nilai form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function update(next: Value) {
    dirty.current = true;
    setNotice(null);
    setValue(next);
  }

  function publish() {
    autosave.cancel();
    const payload = value;
    setNotice(null);
    autosave.enqueue(async () => {
      const res = await publishSetting(settingKey, payload);
      if (res.ok) {
        setHasDraft(false);
        setNoticeTone("ok");
        setNotice("Dipublikasikan. Perubahan sudah tampil di situs.");
        router.refresh();
      } else {
        setNoticeTone("error");
        setNotice(res.error);
      }
      return res;
    });
  }

  function discard() {
    if (!window.confirm("Buang draft dan kembali ke versi yang sudah dipublikasikan?")) return;
    autosave.cancel();
    setNotice(null);
    startDiscard(async () => {
      const res = await discardSettingDraft(settingKey);
      if (!res.ok) {
        setNoticeTone("error");
        setNotice(res.error);
        return;
      }
      dirty.current = false;
      setValue(published);
      setHasDraft(false);
      setFormKey((k) => k + 1);
      router.refresh();
    });
  }

  return (
    <div className="editor">
      <header className="editor-head">
        <div>
          <Link href="/admin/content" className="back-link">
            ← Semua konten
          </Link>
          <h1>{CONTENT_TITLES[settingKey]}</h1>
          <div className="editor-meta">
            {hasDraft ? (
              <span className="badge badge-pending">Ada perubahan belum dipublikasikan</span>
            ) : (
              <span className="badge badge-published">Sudah dipublikasikan</span>
            )}
          </div>
        </div>
        <div className="editor-actions">
          <SaveStatus state={autosave.state} savedAt={autosave.savedAt} error={autosave.error} />
          {hasDraft && (
            <button type="button" className="btn btn-ghost" onClick={discard} disabled={discarding}>
              Buang draft
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={publish}>
            Publikasikan
          </button>
        </div>
      </header>

      {notice && (
        <p className={`notice notice-${noticeTone === "ok" ? "ok" : "error"}`} role={noticeTone === "ok" ? "status" : "alert"}>
          {notice}
        </p>
      )}

      <div key={formKey}>
        {settingKey === "home" && (
          <HomeFields value={value as HomeContent} onChange={update} projectOptions={projectOptions} />
        )}
        {settingKey === "about" && <AboutFields value={value as AboutContent} onChange={update} />}
        {settingKey === "contact" && <ContactFields value={value as ContactContent} onChange={update} />}
        {settingKey === "socials" && <SocialFields value={value as SocialLinks} onChange={update} />}
        {settingKey === "seo" && <SeoFields value={value as SeoContent} onChange={update} />}
        {settingKey === "services" && <ServiceFields value={value as Service[]} onChange={update} />}
      </div>
    </div>
  );
}

type Setter<T> = (next: T) => void;

function Field({
  id, label, value, onChange, max, multiline = false, hint, rows = 4,
}: {
  id: string; label: string; value: string; onChange: (v: string) => void; max: number; multiline?: boolean; hint?: string; rows?: number;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea id={id} rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="admin-panel">
      <h2>{title}</h2>
      {description && <p className="muted">{description}</p>}
      <div className="form-stack">{children}</div>
    </section>
  );
}

function CtaTargetSelect({ id, label, value, onChange }: { id: string; label: string; value: CtaTarget; onChange: (v: CtaTarget) => void }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as CtaTarget)}>
        {CTA_TARGETS.map((t) => (
          <option key={t} value={t}>
            {CTA_LABEL[t]}
          </option>
        ))}
      </select>
    </div>
  );
}

function HomeFields({ value, onChange, projectOptions }: { value: HomeContent; onChange: Setter<HomeContent>; projectOptions: ProjectOption[] }) {
  const set = <K extends keyof HomeContent>(key: K, v: HomeContent[K]) => onChange({ ...value, [key]: v });
  const titleOf = (id: string) => projectOptions.find((p) => p.id === id)?.title ?? "Proyek tidak lagi dipublikasikan";

  return (
    <div className="home-fields">
      <Section title="Hero" description="Teks pertama yang dilihat pengunjung.">
        <Field id="eyebrow" label="Label kecil di atas judul" value={value.eyebrow} max={60} onChange={(v) => set("eyebrow", v)} />
        <Field id="headline" label="Judul utama" value={value.headline} max={120} onChange={(v) => set("headline", v)} />
        <Field id="intro" label="Teks pembuka" value={value.intro} max={400} multiline rows={3} onChange={(v) => set("intro", v)} />
        <div className="grid-2-admin">
          <Field id="pcLabel" label="Tombol utama: label" value={value.primaryCtaLabel} max={40} onChange={(v) => set("primaryCtaLabel", v)} />
          <CtaTargetSelect id="pcTarget" label="Tombol utama: tujuan" value={value.primaryCtaTarget} onChange={(v) => set("primaryCtaTarget", v)} />
          <Field id="scLabel" label="Tombol kedua: label" value={value.secondaryCtaLabel} max={40} onChange={(v) => set("secondaryCtaLabel", v)} />
          <CtaTargetSelect id="scTarget" label="Tombol kedua: tujuan" value={value.secondaryCtaTarget} onChange={(v) => set("secondaryCtaTarget", v)} />
        </div>
      </Section>

      <CollageSection
        slots={value.collage}
        projectOptions={projectOptions}
        titleOf={titleOf}
        onChange={(collage) => set("collage", collage)}
      />

      <Section title="Featured Projects" description="Daftar proyek featured dikelola di menu Featured. Di sini Anda mengatur judul bagian dan tautannya.">
        <Field id="featuredTitle" label="Judul bagian" value={value.featuredTitle} max={60} onChange={(v) => set("featuredTitle", v)} />
        <Field id="featuredLinkLabel" label="Label tautan" value={value.featuredLinkLabel} max={40} onChange={(v) => set("featuredLinkLabel", v)} />
      </Section>

      <Section title="About Preview" description="Kosongkan teks untuk memakai ringkasan dari halaman About Me.">
        <Field id="aboutTitle" label="Judul" value={value.aboutTitle} max={60} onChange={(v) => set("aboutTitle", v)} />
        <Field id="aboutText" label="Teks" value={value.aboutText} max={600} multiline rows={4} onChange={(v) => set("aboutText", v)} />
        <Field id="aboutLinkLabel" label="Label tautan" value={value.aboutLinkLabel} max={40} onChange={(v) => set("aboutLinkLabel", v)} />
      </Section>

      <Section title="Expertise / Services" description="Daftar layanan dikelola di menu Konten > Services.">
        <Field id="servicesTitle" label="Judul bagian" value={value.servicesTitle} max={60} onChange={(v) => set("servicesTitle", v)} />
        <Field id="servicesIntro" label="Teks pengantar (opsional)" value={value.servicesIntro} max={300} multiline rows={2} onChange={(v) => set("servicesIntro", v)} />
      </Section>

      <Section title="Contact CTA" description="Ajakan di bagian bawah beranda.">
        <Field id="contactTitle" label="Judul" value={value.contactTitle} max={80} onChange={(v) => set("contactTitle", v)} />
        <Field id="contactText" label="Teks (opsional)" value={value.contactText} max={300} multiline rows={2} onChange={(v) => set("contactText", v)} />
        <Field id="contactButtonLabel" label="Label tombol" value={value.contactButtonLabel} max={40} onChange={(v) => set("contactButtonLabel", v)} />
      </Section>
    </div>
  );
}

function CollageSection({
  slots, projectOptions, titleOf, onChange,
}: {
  slots: CollageSlot[];
  projectOptions: ProjectOption[];
  titleOf: (id: string) => string;
  onChange: Setter<CollageSlot[]>;
}) {
  const used = new Set(slots.map((s) => s.project_id));
  const available = projectOptions.filter((p) => !used.has(p.id));

  return (
    <section className="admin-panel">
      <h2>Artwork Collage</h2>
      <p className="muted">Pilih hingga 4 proyek published untuk collage hero. Urutan di sini adalah urutan tampil. Jika kosong, beranda memakai proyek featured.</p>
      {slots.length === 0 ? (
        <p className="muted">Belum ada karya yang dipilih.</p>
      ) : (
        <SortableList
          items={slots}
          label="karya collage"
          onReorder={(ids) => {
            // Urutan diubah di state editor; disimpan melalui auto-save.
            onChange(ids.map((id) => slots.find((s) => s.id === id)).filter((s): s is CollageSlot => Boolean(s)));
            return Promise.resolve({ ok: true });
          }}
          render={(slot, index) => (
            <div className="collage-row">
              <span className="collage-index">{index + 1}</span>
              <span className="collage-title">{titleOf(slot.project_id)}</span>
              <button type="button" className="link-danger" onClick={() => onChange(slots.filter((s) => s.id !== slot.id))}>
                Hapus
              </button>
            </div>
          )}
        />
      )}
      <div className="inline-form">
        <label htmlFor="collage-add" className="sr-only">Tambah karya ke collage</label>
        <select id="collage-add" defaultValue="" disabled={slots.length >= 4 || available.length === 0}
          onChange={(e) => {
            const id = e.target.value;
            if (!id) return;
            onChange([...slots, { id: crypto.randomUUID(), project_id: id }]);
            e.target.value = "";
          }}
        >
          <option value="">{available.length === 0 ? "Tidak ada proyek published tersisa" : "Pilih proyek…"}</option>
          {available.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
        <span className="field-hint">{slots.length}/4 karya</span>
      </div>
    </section>
  );
}

function SeoFields({ value, onChange }: { value: SeoContent; onChange: Setter<SeoContent> }) {
  return (
    <Section title="SEO">
      <Field id="siteTitle" label="Judul situs (title)" value={value.siteTitle} max={70} onChange={(v) => onChange({ ...value, siteTitle: v })} />
      <Field id="description" label="Deskripsi (meta description)" value={value.description} max={160} multiline rows={3} onChange={(v) => onChange({ ...value, description: v })} hint="Sekitar 150–160 karakter agar tampil utuh di hasil pencarian." />
    </Section>
  );
}

function ContactFields({ value, onChange }: { value: ContactContent; onChange: Setter<ContactContent> }) {
  return (
    <Section title="Kontak">
      <Field id="email" label="Email" value={value.email} max={254} onChange={(v) => onChange({ ...value, email: v })} />
      <Field id="location" label="Lokasi" value={value.location} max={120} onChange={(v) => onChange({ ...value, location: v })} />
      <Field id="whatsapp" label="Nomor WhatsApp" value={value.whatsapp} max={15} onChange={(v) => onChange({ ...value, whatsapp: v.replace(/\D/g, "") })} hint="Angka saja dengan kode negara, contoh 6281234567890. Dipakai untuk tombol kirim pesan." />
    </Section>
  );
}

function SocialFields({ value, onChange }: { value: SocialLinks; onChange: Setter<SocialLinks> }) {
  return (
    <Section title="Media Sosial">
      <Field id="instagram" label="Instagram (URL)" value={value.instagram} max={300} onChange={(v) => onChange({ ...value, instagram: v })} />
      <Field id="behance" label="Behance (URL)" value={value.behance} max={300} onChange={(v) => onChange({ ...value, behance: v })} />
      <Field id="linkedin" label="LinkedIn (URL)" value={value.linkedin} max={300} onChange={(v) => onChange({ ...value, linkedin: v })} />
      <Field id="ws" label="WhatsApp (nomor)" value={value.whatsapp} max={15} onChange={(v) => onChange({ ...value, whatsapp: v.replace(/\D/g, "") })} />
    </Section>
  );
}

function AboutFields({ value, onChange }: { value: AboutContent; onChange: Setter<AboutContent> }) {
  // Kunci stabil per paragraf agar pengurutan dan penghapusan tidak salah sasaran.
  const [keys, setKeys] = useState<string[]>(() => value.paragraphs.map(() => crypto.randomUUID()));
  const items = value.paragraphs.map((text, i) => ({ id: keys[i] ?? `k-${i}`, text }));

  return (
    <Section title="Profil About Me">
      <Field id="about-intro" label="Ringkasan profil" value={value.intro} max={1000} multiline rows={4} onChange={(v) => onChange({ ...value, intro: v })} />
      <div className="field">
        <span className="field-label">Paragraf profil</span>
        <span className="field-hint">Urutkan dengan seret atau tombol panah.</span>
        <SortableList
          items={items}
          label="paragraf"
          onReorder={(ids) => {
            const nextParagraphs = ids.map((id) => items.find((it) => it.id === id)?.text ?? "");
            setKeys(ids);
            onChange({ ...value, paragraphs: nextParagraphs });
            return Promise.resolve({ ok: true });
          }}
          render={(item, index) => (
            <div className="paragraph-row">
              <textarea
                aria-label={`Paragraf ${index + 1}`}
                rows={3}
                maxLength={2000}
                value={item.text}
                onChange={(e) => {
                  const next = [...value.paragraphs];
                  next[index] = e.target.value;
                  onChange({ ...value, paragraphs: next });
                }}
              />
              <button
                type="button"
                className="link-danger"
                onClick={() => {
                  setKeys((k) => k.filter((_, i) => i !== index));
                  onChange({ ...value, paragraphs: value.paragraphs.filter((_, i) => i !== index) });
                }}
              >
                Hapus
              </button>
            </div>
          )}
        />
        <button
          type="button"
          className="btn btn-ghost"
          disabled={value.paragraphs.length >= 20}
          onClick={() => {
            setKeys((k) => [...k, crypto.randomUUID()]);
            onChange({ ...value, paragraphs: [...value.paragraphs, ""] });
          }}
        >
          Tambah paragraf
        </button>
      </div>
    </Section>
  );
}

function ServiceFields({ value, onChange }: { value: Service[]; onChange: Setter<Service[]> }) {
  return (
    <Section title="Layanan" description="Setiap layanan tampil sebagai kartu di beranda dan urutannya mengikuti daftar ini.">
      {value.length === 0 && <p className="muted">Belum ada layanan.</p>}
      {value.length > 0 && (
        <SortableList
          items={value}
          label="layanan"
          onReorder={(ids) => {
            onChange(ids.map((id) => value.find((s) => s.id === id)).filter((s): s is Service => Boolean(s)));
            return Promise.resolve({ ok: true });
          }}
          render={(svc, index) => (
            <div className="service-row">
              <input
                aria-label={`Judul layanan ${index + 1}`}
                maxLength={80}
                value={svc.title}
                placeholder="Judul layanan"
                onChange={(e) => onChange(value.map((s) => (s.id === svc.id ? { ...s, title: e.target.value } : s)))}
              />
              <textarea
                aria-label={`Deskripsi layanan ${index + 1}`}
                rows={2}
                maxLength={300}
                value={svc.description}
                placeholder="Deskripsi singkat"
                onChange={(e) => onChange(value.map((s) => (s.id === svc.id ? { ...s, description: e.target.value } : s)))}
              />
              <button type="button" className="link-danger" onClick={() => onChange(value.filter((s) => s.id !== svc.id))}>
                Hapus
              </button>
            </div>
          )}
        />
      )}
      <button
        type="button"
        className="btn btn-ghost"
        disabled={value.length >= 12}
        onClick={() => onChange([...value, { id: crypto.randomUUID(), title: "", description: "", sort_order: value.length }])}
      >
        Tambah layanan
      </button>
    </Section>
  );
}
