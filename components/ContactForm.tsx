"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { buildInquiryMessage } from "@/lib/inquiry";
import { whatsappUrl } from "@/lib/urls";
import { inquirySchema, type InquiryInput } from "@/lib/validation";

type Errors = Partial<Record<keyof InquiryInput, string>>;

const emptyValues: InquiryInput = { name: "", contact: "", service: "", message: "" };

export function ContactForm({ services, whatsapp }: { services: string[]; whatsapp: string }) {
  const [values, setValues] = useState<InquiryInput>(emptyValues);
  const [errors, setErrors] = useState<Errors>({});
  const [preview, setPreview] = useState<string | null>(null);

  const link = preview ? whatsappUrl(whatsapp, preview) : null;
  const configured = Boolean(whatsappUrl(whatsapp));

  function handleChange(field: keyof InquiryInput) {
    return (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setValues((v) => ({ ...v, [field]: e.target.value }));
      setPreview(null);
    };
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = inquirySchema.safeParse(values);
    if (!result.success) {
      const next: Errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof InquiryInput;
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      setPreview(null);
      return;
    }
    setErrors({});
    setPreview(buildInquiryMessage(result.data));
  }

  if (preview) {
    return (
      <div className="form-stack" aria-live="polite">
        <label>
          Pratinjau pesan
          <textarea readOnly rows={10} value={preview} />
        </label>
        <p className="muted">Periksa pesan di atas. Pesan dikirim manual lewat WhatsApp.</p>
        <div className="cta-row">
          {link ? (
            <a className="btn btn-primary" href={link} target="_blank" rel="noopener noreferrer">
              Buka WhatsApp
            </a>
          ) : null}
          <button type="button" className="btn btn-ghost" onClick={() => setPreview(null)}>
            Ubah pesan
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="form-stack" onSubmit={handleSubmit} noValidate>
      <Field id="name" label="Nama" error={errors.name}>
        <input
          id="name"
          name="name"
          autoComplete="name"
          value={values.name}
          onChange={handleChange("name")}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "name-error" : undefined}
          maxLength={80}
        />
      </Field>

      <Field id="contact" label="Email atau nomor telepon" error={errors.contact}>
        <input
          id="contact"
          name="contact"
          autoComplete="email"
          value={values.contact}
          onChange={handleChange("contact")}
          aria-invalid={Boolean(errors.contact)}
          aria-describedby={errors.contact ? "contact-error" : undefined}
          maxLength={120}
        />
      </Field>

      {services.length > 0 && (
        <Field id="service" label="Layanan (opsional)" error={errors.service}>
          <select id="service" name="service" value={values.service} onChange={handleChange("service")}>
            <option value="">Pilih layanan</option>
            {services.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field id="message" label="Pesan" error={errors.message}>
        <textarea
          id="message"
          name="message"
          rows={6}
          value={values.message}
          onChange={handleChange("message")}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "message-error" : undefined}
          maxLength={2000}
        />
      </Field>

      {!configured && <p className="form-error">Nomor WhatsApp belum diatur. Formulir belum bisa dikirim.</p>}

      <button type="submit" className="btn btn-primary" disabled={!configured}>
        Buat Pesan WhatsApp
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <span id={`${id}-error`} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
