import { tel } from './helpers.js';

// This page describes what the code in this repository does. If you change what is collected,
// stored or sent to another company, change this page in the same commit.
export function Privacy({ info, features }) {
  return (
    <article className="wrap textPage" id="results">
      <div className="kicker">Your information</div>
      <h1>Privacy</h1>
      <p className="lead">What this website collects, why, and how to ask us to change or delete it.</p>
      <div className="prose">
        <h2>When you send an enquiry</h2>
        <p>
          We store what you type into the form: your name, phone number, destination, dates, number of travellers,
          type of trip and notes, plus your email address if you give one. We use it to reply to you and plan your
          trip. Please don’t put passport numbers, card details or medical records in the form.
        </p>
        <h2>Who can see it</h2>
        <p>
          The owner of Impresario Tours & Travels can read enquiries in a password-protected area of this site.
          {features.email && ' We use an email service to alert us about your enquiry and, if you gave an email address, to send you a confirmation. That service handles the contents of those emails.'}
          {' '}The company that hosts this website stores the data for us. If you go ahead with a trip, we share the details
          needed to book it with the airlines, hotels, guides and visa services involved.
        </p>
        {features.planner && (
          <>
            <h2>When you use the AI trip planner</h2>
            <p>
              Your answers go to Anthropic, the company that provides the AI, to write a draft. Anthropic may keep them for
              a limited time under its own policies. We don’t store your answers or the draft unless you send them to us
              as an enquiry. Please don’t type names, phone numbers or anything private into the planner.
            </p>
          </>
        )}
        <h2>Quotes and trip pages</h2>
        <p>
          If you ask for a quote or book with us, we may send you a private link. The page can hold your name, itinerary,
          prices, contacts and travel documents. Anyone who has the link can open it, so share it with care. If you
          approve a quote, we store the name you type and the time. Trip links stop working on a set date, and you can ask
          us to turn any link off or delete its documents sooner.
        </p>
        <h2>How long we keep it</h2>
        <p>
          Enquiries, quotes and trip pages stay in our system until we delete them. You can ask us to delete yours at any time, and we’ll do so
          unless we need to keep a record for a booking, tax or legal reason.
        </p>
        <h2>Stopping spam and misuse</h2>
        <p>
          When you send a form, we use a scrambled version of your internet address and, for enquiries, your phone number
          to count recent requests. The counts are short-lived and are cleared as new requests come in. We don’t use
          them to identify you.
        </p>
        <h2>On your device</h2>
        <p>
          Trips you mark with a heart are saved only in your browser. We don’t receive that list. This site has no
          advertising or analytics cookies. A sign-in cookie is used only when the owner logs in.
        </p>
        <h2>Links to other services</h2>
        <p>
          WhatsApp, Google Maps, Google reviews, Facebook and Instagram open only when you choose their links. Once you
          leave this site, their own privacy policies apply. If you message us on WhatsApp, we keep that chat in
          WhatsApp like any other conversation.
        </p>
        <h2>Ask us</h2>
        <p>
          To see, correct or delete your information, email <a href={'mailto:' + info.email}>{info.email}</a>, call{' '}
          <a href={tel(info.phone)}>{info.phone}</a> or write to us at {info.address}.
        </p>
      </div>
    </article>
  );
}
