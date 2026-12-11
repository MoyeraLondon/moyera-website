import { ContactEnquiryForm } from "./ContactEnquiryForm";
import "../app/contact-redesign.css";

export function ContactContent() {
  return (
    <>
    <section className="section contact-redesign-section" id="book">
      <div className="wrap contact-redesign-grid">
        <aside className="contact-conversation" aria-labelledby="contact-conversation-title">
          <p className="contact-panel-label">CONTACT</p>
          <h2 id="contact-conversation-title">
            Start with <em>a conversation.</em>
          </h2>
          <p className="contact-panel-intro">
            Tell us about your challenge and we&apos;ll show you where to start
            and how we can help.
          </p>
          <dl className="contact-panel-details">
            <div>
              <dt>EMAIL</dt>
              <dd>
                <a href="mailto:info@moyera.com">info@moyera.com</a>
              </dd>
            </div>
            <div>
              <dt>PHONE</dt>
              <dd>
                <a href="tel:+447535033066">+44 7535 033066</a>
              </dd>
            </div>
            <div>
              <dt>LOCATION</dt>
              <dd>London, United Kingdom</dd>
            </div>
          </dl>
          <a
            className="contact-whatsapp"
            href="https://wa.me/447535033066"
            target="_blank"
            rel="noopener noreferrer"
          >
            Message us on WhatsApp
          </a>
          <p className="contact-panel-motto"><em>A New Era of Understanding.</em></p>
        </aside>
        <ContactEnquiryForm />
      </div>
    </section>
    <section className="section contact-support" aria-labelledby="contact-support-title">
      <div className="wrap">
        <p className="section-label">
          <span>02</span>
          <span>ALREADY WORKING WITH US?</span>
        </p>
        <div className="contact-support-card">
          <div>
            <h2 id="contact-support-title">Customer support</h2>
            <p>
              For support with a current programme or project, email{" "}
              <a href="mailto:support@moyera.com">support@moyera.com</a> with
              your organisation name and a short description. We reply within
              one working day.
            </p>
          </div>
          <a className="contact-support-button" href="mailto:support@moyera.com">
            Email support
          </a>
        </div>
      </div>
    </section>
    </>
  );
}
