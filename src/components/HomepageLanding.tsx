import { ArrowDown, ArrowUpRight, Fingerprint, Globe2, Layers3, Link2, Wallet } from 'lucide-react';
import artwork from '@/assets/vanity-softfocus.jpg.asset.json';

const features = [
  { icon: Fingerprint, title: 'A name that’s yours.', text: 'Turn a wallet address into a readable identity. Make your primary .vanity name the face of your profile.' },
  { icon: Layers3, title: 'Your world, together.', text: 'Explore social links, tokens, NFTs and wallet activity in one connected blockchain profile.' },
  { icon: Link2, title: 'More than a profile.', text: 'Link your wallets, personalise your profile colour, and use your .vanity name for Bluesky or a custom destination.' },
];

export function HomepageLanding({ onExplore }: { onExplore: () => void }) {
  return (
    <div className="vanity-landing" data-testid="vanity-homepage">
      <section className="vanity-opening" aria-labelledby="vanity-opening-title">
        <img className="vanity-opening-image" src={artwork.url} alt="" width={1792} height={1008} fetchPriority="high" />
        <div className="vanity-opening-wash" />
        <div className="vanity-opening-content">
          <p className="vanity-eyebrow"><span /> Your identity. Beyond the address.</p>
          <h1 id="vanity-opening-title">One name.<br /><span>Every side of you.</span></h1>
          <p className="vanity-opening-description">Your wallets, your socials, your digital world.<br className="hidden sm:block" /> Bring them together with Vanity.</p>
          <button type="button" className="vanity-landing-cta" onClick={onExplore}><span><ArrowUpRight size={20} /></span> Explore an identity</button>
        </div>
        <div className="vanity-floating-card" aria-label="Connected identity preview">
          <div className="vanity-card-top"><span className="vanity-card-badge"><Fingerprint size={12} /> Digital identity</span><ArrowUpRight size={17} /></div>
          <div className="vanity-card-avatar"><Fingerprint size={32} /></div>
          <p className="vanity-card-name">YourName.Vanity</p>
          <p className="vanity-card-caption">One identity. Connected worlds.</p>
          <div className="vanity-card-bottom"><span><Wallet size={13} /> Wallets</span><span><Globe2 size={13} /> Socials</span></div>
        </div>
        <div className="vanity-wordmark" aria-hidden="true">.vanity</div>
        <div className="vanity-opening-bottom"><span>Wallet IDs & blockchain profiles</span><a href="#vanity-connected" aria-label="Discover Vanity"><ArrowDown size={18} /></a><span>Made for your digital world</span></div>
      </section>
      <section className="vanity-connected" id="vanity-connected" aria-labelledby="vanity-connected-title">
        <div className="vanity-section-label"><span>01 / Connected identity</span><span>Less scattered. More you.</span></div>
        <h2 id="vanity-connected-title">You’re more than<br />a <span>wallet address.</span></h2>
        <p className="vanity-section-intro">Give your onchain life a place to come together. A name people can remember. A profile that feels like you.</p>
        <div className="vanity-feature-grid">{features.map(({ icon: Icon, title, text }) => <article key={title}><Icon size={24} strokeWidth={1.4} /><h3>{title}</h3><p>{text}</p></article>)}</div>
      </section>
      <section className="vanity-last-section" aria-labelledby="vanity-last-title"><p className="vanity-eyebrow">Your next chapter starts with a name.</p><h2 id="vanity-last-title">Make it <span>yours.</span></h2><p>Discover a Web3 identity, look up a wallet, or find your .vanity name.</p><button type="button" className="vanity-landing-cta" onClick={onExplore}><span><ArrowUpRight size={20} /></span> Explore Vanity</button></section>
    </div>
  );
}
