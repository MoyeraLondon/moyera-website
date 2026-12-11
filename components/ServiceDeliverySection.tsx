import { SiteImage } from "./SiteImage";
export function ServiceDeliverySection() {
  return (
    <section id="delivery" className="delivery-redesign" aria-labelledby="delivery-heading">
      <div className="wrap">
        <div className="delivery-grid">
          <div className="delivery-photo">
            <SiteImage
              src="/manus-storage/moyera-delivery-conversation-bw_f5c0e07a.webp"
              alt="Two colleagues discussing delivery together"
              width={1432}
              height={2048}
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="delivery-content">
            <h2 id="delivery-heading">How delivery <em>works.</em></h2>
            <p className="delivery-opener">
              You always know who is doing the work, and who is accountable for it.
            </p>
            <div className="delivery-role-grid">
              <div className="delivery-role delivery-lead">
                <h3>WE LEAD</h3>
                <ul className="square-list">
                  <li>Strategy and governance</li>
                  <li>Programme delivery</li>
                  <li>Change and adoption</li>
                  <li>Training</li>
                </ul>
              </div>
              <div className="delivery-role delivery-partners">
                <h3>SPECIALIST PARTNERS</h3>
                <ul className="square-list">
                  <li>Software build</li>
                  <li>Systems integration</li>
                  <li>Data platforms</li>
                </ul>
              </div>
            </div>
            <p className="delivery-accountability">
              We stay accountable for governance, quality and adoption throughout.
              <br />
              Every proposal shows exactly who does what.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
