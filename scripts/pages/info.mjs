// About, disclosure, privacy and terms pages.
import { cfg } from '../lib/data.mjs';
import { esc } from '../../assets/js/shared.js';

const contact = cfg.contactEmail ? `<a href="mailto:${esc(cfg.contactEmail)}">${esc(cfg.contactEmail)}</a>` : 'the contact details on our About page';
export const infoPages = {
  '/about/': ['About', `<h1>About ${esc(cfg.siteName)}</h1>
<p>${esc(cfg.siteName)} is an independent fare comparison site for people travelling between Australia and South Asia. We show fares found in recent searches and link to booking partners where you can see the live price and book.</p>
<p>We are not a travel agent and do not sell tickets or take payments. Your booking and any changes, refunds or complaints are handled by the airline or agency you book with.</p>
${cfg.operatorName ? `<p>Operated by ${esc(cfg.operatorName)}${cfg.abn ? ', ABN ' + esc(cfg.abn) : ''}.</p>` : ''}
${cfg.contactEmail ? `<p>Contact: ${contact}</p>` : ''}`],
  '/disclosure/': ['Affiliate disclosure', `<h1>How we earn</h1>
<p>${esc(cfg.siteName)} is free to use. Some links on this site are affiliate links. If you follow one and make a booking, the booking partner may pay us a commission. This does not change the price you pay.</p>
<p>Commission does not decide which fares we show. Fares are listed by price from the data available to us, which does not cover every airline or agency.</p>`],
  '/privacy/': ['Privacy', `<h1>Privacy</h1>
<p>We collect as little personal information as we can.</p>
<ul>
<li><strong>Browsing.</strong> ${cfg.analyticsSnippet ? 'We use an analytics service to count visits and see which pages are used.' : cfg.driveSnippet ? 'We do not run a separate analytics service on this site.' : 'We do not run analytics or advertising trackers on this site.'}</li>
${cfg.driveSnippet ? '<li><strong>Affiliate script.</strong> Every page loads a script from our affiliate network, Travelpayouts. It can turn links to travel sites into affiliate links and add travel offers. Loading it sends Travelpayouts your IP address and browser details, and it may use cookies or similar technology. The <a href="https://support.travelpayouts.com/hc/en-us/articles/360004121052-Privacy-Policy" rel="noopener" target="_blank">Travelpayouts privacy policy</a> applies to what it collects.</li>' : ''}
<li><strong>Fare alerts.</strong> If you sign up for alerts we store your email address and the route you chose, and use them only to send those alerts. Every email has an unsubscribe link.</li>
<li><strong>Booking partners.</strong> When you follow a link to a booking partner, that partner's own privacy policy applies. Partners use a tracking code in the link to record that you came from us.</li>
</ul>
<p>We do not sell personal information. To access or delete information we hold about you, use ${contact}.</p>`],
  '/terms/': ['Terms', `<h1>Terms of use</h1>
<p>Fares on this site are indicative. They were found in recent searches by other travellers and may no longer be available. The price, fare rules, baggage allowance and conditions shown by the seller at checkout are the ones that apply.</p>
<p>${esc(cfg.siteName)} does not sell travel and is not a party to any booking you make. Check passport, visa, transit and health requirements for your trip with official sources before you book.</p>
<p>We work to keep the site accurate but provide it as general information only.</p>`],
};
