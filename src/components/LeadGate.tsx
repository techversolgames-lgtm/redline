import { FormEvent, useState } from "react";
import { useStudio } from "../features/studio/store";

function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function LeadGate() {
  const submitLead = useStudio((state) => state.submitLead);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    if (trimmedName.length < 2) {
      setError("Add your name so the quote has someone to address.");
      return;
    }
    if (!validEmail(trimmedEmail)) {
      setError("Use a real email. That is where the quote is sent.");
      return;
    }
    if (trimmedPhone && !validPhone(trimmedPhone)) {
      setError("Phone is optional. If you add one, include the full number.");
      return;
    }
    submitLead({ name: trimmedName, email: trimmedEmail, phone: trimmedPhone });
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#14120f]/80 px-4 backdrop-blur-md">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-3xl bg-[#f7f4ef] p-7 text-[#14120f] shadow-2xl">
        <p className="text-xs tracking-[0.28em] uppercase"><span className="text-[#cc1a1a]">Redline</span>Goods</p>
        <h1 className="mt-3 font-serif text-4xl leading-none">Who is this boot for?</h1>
        <p className="mt-3 text-sm text-stone-600">
          Name and email open the studio. Phone is optional, and the prices you see are sample figures.
        </p>

        <label className="mt-6 block text-xs font-semibold tracking-wide text-stone-500 uppercase">
          Name
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            className="mt-2 w-full rounded-xl border border-stone-300 bg-white px-3 py-3 text-base font-normal tracking-normal text-stone-900 normal-case"
          />
        </label>
        <label className="mt-4 block text-xs font-semibold tracking-wide text-stone-500 uppercase">
          Email
          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            className="mt-2 w-full rounded-xl border border-stone-300 bg-white px-3 py-3 text-base font-normal tracking-normal text-stone-900 normal-case"
          />
        </label>
        <label className="mt-4 block text-xs font-semibold tracking-wide text-stone-500 uppercase">
          Phone <span className="font-normal tracking-normal normal-case text-stone-400">optional</span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            autoComplete="tel"
            inputMode="tel"
            className="mt-2 w-full rounded-xl border border-stone-300 bg-white px-3 py-3 text-base font-normal tracking-normal text-stone-900 normal-case"
          />
        </label>

        {error && <p className="mt-4 text-sm text-red-700">{error}</p>}

        <button type="submit" className="mt-6 w-full rounded-full bg-[#14120f] px-4 py-3 text-sm font-medium text-[#f4efe4]">
          Enter the studio
        </button>
      </form>
    </div>
  );
}
