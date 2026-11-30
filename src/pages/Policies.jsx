import { useEffect } from 'react'
import { site } from '../data/content'
import { Container, Eyebrow, Icon, Section } from '../components/ui'

const DOCS = {
  privacy: {
    eyebrow: 'Privacy',
    title: 'How we handle your information',
    lead: 'This page explains what we collect when you give, write to us or subscribe, and the choices you have. It is written in plain language on purpose.',
    sections: [
      {
        heading: 'What we collect',
        body: [
          'When you give: your name, email address, an optional phone number, the amount, how often you chose to give, and whether you agreed to appear on the thank-you wall. We also keep the gateway reference so we can match a payment to you.',
          'When you write to us: your name, email, optional phone, the subject you picked and your message.',
          'When you subscribe: your email address and where on the site you signed up.',
          'We never receive or store your card number, UPI PIN or bank credentials. Those stay with Razorpay, our payment processor.',
        ],
      },
      {
        heading: 'Why we keep it',
        body: [
          'To send a receipt, to answer you, to keep the accounts an organisation is expected to keep, and to show a public thank-you wall where a donor has explicitly asked us to.',
          'We do not sell your information, and we do not add you to a mailing list because you gave once. The newsletter is a separate, optional sign-up.',
        ],
      },
      {
        heading: 'Your name on the thank-you wall',
        body: [
          'A gift is private by default. Your name and amount appear on the wall only if you tick the consent box during checkout, and you can ask us to show you as “A kind donor” instead of your name.',
          'You can withdraw that consent at any time by writing to us. We will hide the entry, usually within two working days, without affecting your gift or any future receipt.',
        ],
      },
      {
        heading: 'Who else sees it',
        body: [
          'Razorpay processes payments, Supabase hosts the database, Resend delivers email, and Vercel serves the site. Each of them sees only what it needs to do that job.',
          'We may disclose information if a law or a lawful order requires it. We will tell you when we are allowed to.',
        ],
      },
      {
        heading: 'How long we keep it',
        body: [
          'Donation records are kept for eight years, which is the usual expectation for accounting and audit in India. Contact messages are kept for up to twenty-four months. Newsletter addresses stay until you unsubscribe.',
          'Payment gateway payloads are kept for reconciliation and dispute handling, then deleted.',
        ],
      },
      {
        heading: 'Your choices',
        body: [
          'You can ask us for a copy of what we hold about you, ask us to correct it, ask us to delete it where we are not required to keep it, or withdraw consent for the wall.',
          `Write to ${site.email} with the subject “Privacy request” and the reference from your receipt if you have one. We will confirm within thirty days.`,
        ],
      },
      {
        heading: 'Cookies',
        body: [
          'The public site sets no advertising or analytics cookies. The staff area sets one session cookie, which is required to keep an administrator signed in and is not used for tracking.',
        ],
      },
    ],
  },
  terms: {
    eyebrow: 'Terms',
    title: 'The terms of giving here',
    lead: 'Short version: your gift is voluntary, it is used for the programs described on this site, and we tell you what we can and cannot promise.',
    sections: [
      {
        heading: 'Who we are',
        body: [
          `Jivan Aahar Foundation is a not-for-profit organisation based in Nagpur, India. You can reach us at ${site.email} or ${site.phone}.`,
        ],
      },
      {
        heading: 'Your gift',
        body: [
          'A donation is a voluntary gift, not a purchase. It does not buy a product or a service, and it is not refundable except as described in our refund policy.',
          'We allocate gifts where they are needed most across our meal, ration and care programs. Where a page names a specific program, we try to honour it, but we may move funds between programs so that a gift is not wasted.',
        ],
      },
      {
        heading: 'Tax receipts',
        body: [
          'We are not yet in a position to issue 80G receipts. Nothing on this site should be read as a promise of a tax benefit. If that changes, we will say so clearly on this page before accepting gifts on that basis.',
        ],
      },
      {
        heading: 'Monthly gifts',
        body: [
          'A monthly gift repeats until you cancel it. Write to us and we will stop future charges; we will confirm when it is done. Cancelling does not refund months already charged.',
        ],
      },
      {
        heading: 'Payments in test mode',
        body: [
          'During this build the site runs in Razorpay test mode. No real money moves and no real receipt is issued. Test-mode entries on the thank-you wall are marked as demonstration data.',
        ],
      },
      {
        heading: 'Using this site',
        body: [
          'Please do not attempt to break, scrape at scale, or misuse the site or the payment flow. We may suspend access where we see abuse.',
          'The site is provided as it is. We work to keep it accurate and available, but we cannot promise it will never be down or that every figure will be current.',
        ],
      },
      {
        heading: 'Law and contact',
        body: [
          'These terms are governed by the laws of India, and disputes are subject to the courts at Nagpur, Maharashtra. Questions about these terms can go to the contact details above.',
        ],
      },
    ],
  },
  refund: {
    eyebrow: 'Refunds',
    title: 'If something goes wrong with a payment',
    lead: 'We would rather fix a payment problem than keep money we should not have. Here is how refunds work.',
    sections: [
      {
        heading: 'Test mode, for now',
        body: [
          'The site currently runs in Razorpay test mode, so no real money is collected and no real refund is needed. The policy below is what will apply once live payments are switched on.',
        ],
      },
      {
        heading: 'Duplicate or wrong amount',
        body: [
          'If you were charged twice, or charged an amount you did not intend, write to us within seven days with your receipt reference and the gateway payment id. We will refund the extra amount to the original payment method.',
          'Approved refunds usually reach you in five to seven working days, depending on your bank. The gateway may take a little longer to show it.',
        ],
      },
      {
        heading: 'Changed your mind',
        body: [
          'If you gave by mistake and tell us within forty-eight hours, and the money has not already been spent on a distribution, we will refund it. Gifts already used for a drive cannot be reversed.',
        ],
      },
      {
        heading: 'Failed payments',
        body: [
          'When a payment fails, the amount is normally released back by your bank automatically within five to seven working days. If it does not appear, send us the reference and we will chase the gateway with you.',
        ],
      },
      {
        heading: 'How to ask',
        body: [
          `Email ${site.email} with the subject “Refund request”, your receipt reference, the date and the amount. We reply within two working days.`,
        ],
      },
    ],
  },
}

export default function Policies({ kind = 'privacy' }) {
  const doc = DOCS[kind] || DOCS.privacy

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [kind])

  return (
    <Section tone="paper" className="pt-32 sm:pt-40">
      <Container className="max-w-3xl">
        <Eyebrow>{doc.eyebrow}</Eyebrow>
        <h1 className="font-display mt-5 text-h1 font-semibold text-ink">{doc.title}</h1>
        <p className="text-lead mt-5 text-ink-soft">{doc.lead}</p>
        <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-ink-mute uppercase">
          Version 1
        </p>

        <div className="mt-12 space-y-10">
          {doc.sections.map((section) => (
            <div key={section.heading}>
              <h2 className="font-display text-h3 font-semibold text-ink">{section.heading}</h2>
              <div className="mt-3 space-y-3">
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="leading-relaxed text-ink-soft">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-4 rounded-3xl border border-ink/10 bg-paper-2/50 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-soft">
            Something here unclear? A real person will answer.
          </p>
          <a
            href={`mailto:${site.email}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-forest-700 hover:text-forest-900"
          >
            <Icon name="mail" className="h-4 w-4" />
            {site.email}
          </a>
        </div>
      </Container>
    </Section>
  )
}
