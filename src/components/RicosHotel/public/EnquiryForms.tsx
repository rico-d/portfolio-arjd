import { useState, type FormEvent } from 'react'

export default function EnquiryForms({ mode }: { mode: 'contact' | 'event' }) {
  const [sent, setSent] = useState(false)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (form.get('website')) return
    setSent(true)
  }

  return (
    <form className="hotel-form" onSubmit={submit}>
      <h2>{mode === 'event' ? 'Plan an event' : 'Send an enquiry'}</h2>
      {sent ? (
        <div className="hotel-form__success" role="status">
          <strong>Demo enquiry received.</strong>
          <span>No real message was sent.</span>
        </div>
      ) : (
        <>
          <label>
            Name
            <input name="name" required autoComplete="name" />
          </label>
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
          {mode === 'event' && (
            <label>
              Estimated guests
              <input name="guests" type="number" min="1" max="180" />
            </label>
          )}
          <label>
            Message
            <textarea name="message" rows={5} required />
          </label>
          <label className="hotel-form__honeypot" aria-hidden="true">
            Website
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
          <button className="hotel-button" type="submit">Send demo enquiry</button>
        </>
      )}
    </form>
  )
}
